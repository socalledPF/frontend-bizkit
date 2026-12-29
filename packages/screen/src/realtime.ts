import { getCurrentScope, onScopeDispose, reactive, shallowRef, watch } from 'vue'
import type { MaybePromise } from '@hotshoe/shared'

/** `paused` means disconnected on purpose while the page is hidden. */
export type RealtimeStatus = 'connecting' | 'open' | 'reconnecting' | 'paused' | 'closed'

/** The parts of the WebSocket API used here, so wrappers and tests can supply their own. */
export interface WebSocketLike {
  onopen: ((event: unknown) => void) | null
  onmessage: ((event: { data: unknown }) => void) | null
  onerror: ((event: unknown) => void) | null
  onclose: ((event: unknown) => void) | null
  send(data: string): void
  close(): void
}

/** The parts of the EventSource API used here. */
export interface EventSourceLike {
  /** 2 means closed for good; the browser retries by itself before that. */
  readonly readyState: number
  onopen: ((event: unknown) => void) | null
  onerror: ((event: unknown) => void) | null
  addEventListener(type: string, listener: (event: { data: string }) => void): void
  close(): void
}

export interface PollSource<T> {
  type: 'poll'
  request: (context: { signal?: AbortSignal }) => MaybePromise<T>
  /** Milliseconds between the end of one request and the start of the next. */
  interval: number
}

export interface WebSocketSource<T> {
  type: 'websocket'
  /** A function is called on every connect, e.g. to add a fresh token. */
  url: string | (() => string)
  protocols?: string | string[]
  /** Defaults to JSON for text frames, falling back to the raw data. */
  parse?: (data: unknown) => T
  /** Sends `message` (default `ping`) every `interval` ms while open. */
  heartbeat?: { interval: number; message?: string }
  factory?: (url: string, protocols?: string | string[]) => WebSocketLike
}

export interface EventSourceSource<T> {
  type: 'sse'
  url: string | (() => string)
  /** Named event to listen to; default `message`. */
  event?: string
  /** Defaults to JSON, falling back to the raw text. */
  parse?: (data: string) => T
  withCredentials?: boolean
  factory?: (url: string, init: EventSourceInit) => EventSourceLike
}

export type RealtimeSource<T> = PollSource<T> | WebSocketSource<T> | EventSourceSource<T>

/** Delay before the n-th reconnect: `initial * factor^n`, capped at `max` (milliseconds). */
export interface Backoff {
  initial?: number
  max?: number
  factor?: number
}

interface Handlers<T> {
  message(data: T): void
  status(status: RealtimeStatus): void
  error(error: unknown): void
}

const json = (data: unknown) => {
  if (typeof data !== 'string') return data
  try {
    return JSON.parse(data) as unknown
  } catch {
    return data
  }
}
const urlOf = (url: string | (() => string)) => (typeof url === 'function' ? url() : url)

/** Keeps one source connected until closed: reconnects with backoff and never throws. */
function connect<T>(source: RealtimeSource<T>, handlers: Handlers<T>, backoff: Backoff) {
  const { initial = 1000, max = 30_000, factor = 2 } = backoff
  let closed = false
  let attempt = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let teardown: (() => void) | undefined

  const opened = () => {
    attempt = 0
    handlers.status('open')
  }
  const receive = (raw: unknown, parse: (data: any) => unknown) => {
    let data: T
    try {
      data = parse(raw) as T
    } catch (caught) {
      handlers.error(caught)
      return
    }
    handlers.message(data)
  }

  function retry() {
    teardown?.()
    teardown = undefined
    if (closed) return
    handlers.status('reconnecting')
    timer = setTimeout(start, Math.min(max, initial * factor ** attempt++))
  }

  function poll(poller: PollSource<T>) {
    let controller: AbortController | undefined
    let next: ReturnType<typeof setTimeout> | undefined
    const run = async () => {
      controller = new AbortController()
      const { signal } = controller
      try {
        const data = await poller.request({ signal })
        if (signal.aborted) return
        opened()
        handlers.message(data)
        next = setTimeout(run, poller.interval)
      } catch (caught) {
        if (signal.aborted) return
        handlers.error(caught)
        retry()
      }
    }
    void run()
    return () => {
      controller?.abort()
      clearTimeout(next)
    }
  }

  function socket(config: WebSocketSource<T>) {
    const create =
      config.factory ??
      ((url: string, protocols?: string | string[]) =>
        new WebSocket(url, protocols) as unknown as WebSocketLike)
    const ws: WebSocketLike = create(urlOf(config.url), config.protocols)
    let beat: ReturnType<typeof setInterval> | undefined
    ws.onopen = () => {
      opened()
      if (config.heartbeat) {
        const { interval, message = 'ping' } = config.heartbeat
        beat = setInterval(() => ws.send(message), interval)
      }
    }
    ws.onmessage = (event) => receive(event.data, config.parse ?? json)
    ws.onerror = (event) => handlers.error(event)
    ws.onclose = () => retry()
    return () => {
      clearInterval(beat)
      ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null
      ws.close()
    }
  }

  function events(config: EventSourceSource<T>) {
    const create =
      config.factory ??
      ((url: string, init: EventSourceInit) =>
        new EventSource(url, init) as unknown as EventSourceLike)
    const es: EventSourceLike = create(urlOf(config.url), {
      withCredentials: config.withCredentials ?? false
    })
    es.onopen = () => opened()
    es.addEventListener(config.event ?? 'message', (event) =>
      receive(event.data, config.parse ?? json)
    )
    es.onerror = (event) => {
      handlers.error(event)
      // The browser retries on its own until it gives up and closes the stream.
      if (es.readyState === 2) retry()
      else handlers.status('reconnecting')
    }
    return () => {
      es.onopen = es.onerror = null
      es.close()
    }
  }

  function start() {
    if (closed) return
    if (!attempt) handlers.status('connecting')
    try {
      teardown =
        source.type === 'poll'
          ? poll(source)
          : source.type === 'websocket'
            ? socket(source)
            : events(source)
    } catch (caught) {
      // `url()` or the constructor failed, e.g. without a token while the session is renewed.
      handlers.error(caught)
      retry()
    }
  }

  start()
  return {
    close() {
      closed = true
      clearTimeout(timer)
      teardown?.()
      teardown = undefined
    }
  }
}

export interface RealtimeHubOptions<M> {
  /** Splits a message into topic and payload; default `message.topic` and `message.data`. */
  route?: (message: M) => readonly [topic: string, data: unknown] | undefined
  backoff?: Backoff
  /** Disconnect while the page is hidden and reconnect when it returns; default true. */
  pauseWhenHidden?: boolean
}

export interface RealtimeTopic<T> {
  readonly data: T | undefined
  /** `Date.now()` of the last message on this topic. */
  readonly updatedAt: number | undefined
  /** No message arrived within `staleAfter` while connected. */
  readonly stale: boolean
  readonly status: RealtimeStatus
  readonly error: unknown
  /** Reconnects now, skipping any backoff delay. */
  reconnect(): void
}

export interface RealtimeHub {
  readonly status: RealtimeStatus
  readonly error: unknown
  /**
   * Follows one topic in a component. The connection opens with the first subscriber and closes
   * after the last one leaves; a late subscriber starts from the topic's latest message.
   */
  useTopic<T>(topic: string, options?: { staleAfter?: number }): RealtimeTopic<T>
  reconnect(): void
  /** Disconnects now; a later subscriber connects again. */
  close(): void
}

const defaultRoute = (message: unknown) =>
  message && typeof message === 'object' && 'topic' in message
    ? ([
        String((message as { topic: unknown }).topic),
        (message as { data?: unknown }).data
      ] as const)
    : undefined

/** One connection shared by many widgets, e.g. a screen fed by a single WebSocket. */
export function createRealtimeHub<M = unknown>(
  source: RealtimeSource<M>,
  options: RealtimeHubOptions<M> = {}
): RealtimeHub {
  const { route = defaultRoute, pauseWhenHidden = true } = options
  const status = shallowRef<RealtimeStatus>('closed')
  const error = shallowRef<unknown>()
  const listeners = new Map<string, Set<(data: unknown) => void>>()
  const latest = new Map<string, { data: unknown; at: number }>()
  let connection: { close(): void } | undefined
  let subscribers = 0
  // After close(), nothing reconnects on its own until a subscriber arrives or reconnect().
  let stopped = false

  const hidden = () =>
    pauseWhenHidden && typeof document !== 'undefined' && document.visibilityState === 'hidden'

  function deliver(message: M) {
    const routed = route(message)
    if (!routed) return
    const [topic, data] = routed
    latest.set(topic, { data, at: Date.now() })
    listeners.get(topic)?.forEach((listener) => listener(data))
  }

  function open() {
    if (connection || hidden()) {
      if (!connection) status.value = 'paused'
      return
    }
    error.value = undefined
    connection = connect(
      source,
      {
        message: deliver,
        status: (next) => (status.value = next),
        error: (caught) => (error.value = caught)
      },
      options.backoff ?? {}
    )
  }

  function shut(next: RealtimeStatus) {
    connection?.close()
    connection = undefined
    status.value = next
  }

  function onVisibilityChange() {
    if (stopped) return
    if (hidden()) shut('paused')
    else open()
  }

  function subscribe(topic: string, listener: (data: unknown) => void) {
    const set = listeners.get(topic) ?? new Set()
    listeners.set(topic, set.add(listener))
    if (++subscribers === 1 && typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange)
    }
    if (subscribers === 1 || stopped) {
      stopped = false
      open()
    }
    return () => {
      set.delete(listener)
      if (--subscribers > 0) return
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange)
      }
      stopped = false
      shut('closed')
    }
  }

  function close() {
    stopped = true
    shut('closed')
  }

  function reconnect() {
    if (!subscribers) return
    stopped = false
    shut('connecting')
    open()
  }

  function useTopic<T>(topic: string, topicOptions: { staleAfter?: number } = {}) {
    const last = latest.get(topic)
    const data = shallowRef(last?.data as T | undefined)
    const updatedAt = shallowRef(last?.at)
    const stale = shallowRef(false)
    let timer: ReturnType<typeof setTimeout> | undefined

    // Staleness is judged only while connected: a paused or reconnecting screen says so itself.
    const arm = () => {
      clearTimeout(timer)
      stale.value = false
      if (topicOptions.staleAfter && status.value === 'open') {
        timer = setTimeout(() => (stale.value = true), topicOptions.staleAfter)
      }
    }
    const unsubscribe = subscribe(topic, (value) => {
      data.value = value as T
      updatedAt.value = Date.now()
      arm()
    })
    const stopWatch = watch(status, arm, { immediate: true })

    if (getCurrentScope()) {
      onScopeDispose(() => {
        clearTimeout(timer)
        stopWatch()
        unsubscribe()
      })
    }
    return reactive({ data, updatedAt, stale, status, error, reconnect }) as RealtimeTopic<T>
  }

  return reactive({
    status,
    error,
    useTopic,
    reconnect,
    close
  }) as RealtimeHub
}

export interface UseRealtimeOptions {
  /** Flag the data as stale after this long without a message; polls default to 3 intervals. */
  staleAfter?: number
  backoff?: Backoff
  pauseWhenHidden?: boolean
}

/** Live data from one source for one component; the connection closes with the component. */
export function useRealtime<T>(
  source: RealtimeSource<T>,
  options: UseRealtimeOptions = {}
): RealtimeTopic<T> {
  const hub = createRealtimeHub(source, {
    backoff: options.backoff,
    pauseWhenHidden: options.pauseWhenHidden,
    route: (message) => ['', message]
  })
  const staleAfter =
    options.staleAfter ?? (source.type === 'poll' ? source.interval * 3 : undefined)
  return hub.useTopic<T>('', { staleAfter })
}
