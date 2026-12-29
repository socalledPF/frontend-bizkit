import { effectScope } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createRealtimeHub,
  useRealtime,
  type EventSourceLike,
  type RealtimeSource,
  type WebSocketLike
} from '../index'

class FakeSocket implements WebSocketLike {
  static all: FakeSocket[] = []
  onopen: WebSocketLike['onopen'] = null
  onmessage: WebSocketLike['onmessage'] = null
  onerror: WebSocketLike['onerror'] = null
  onclose: WebSocketLike['onclose'] = null
  sent: string[] = []
  closed = false
  constructor(
    readonly url: string,
    readonly protocols?: string | string[]
  ) {
    FakeSocket.all.push(this)
  }
  send(data: string) {
    this.sent.push(data)
  }
  close() {
    this.closed = true
  }
  open() {
    this.onopen?.({})
  }
  message(data: unknown) {
    this.onmessage?.({ data })
  }
  drop() {
    this.onclose?.({})
  }
}

class FakeEvents implements EventSourceLike {
  static all: FakeEvents[] = []
  readyState = 0
  onopen: EventSourceLike['onopen'] = null
  onerror: EventSourceLike['onerror'] = null
  listeners = new Map<string, (event: { data: string }) => void>()
  closed = false
  constructor(
    readonly url: string,
    readonly init: EventSourceInit
  ) {
    FakeEvents.all.push(this)
  }
  addEventListener(type: string, listener: (event: { data: string }) => void) {
    this.listeners.set(type, listener)
  }
  close() {
    this.closed = true
  }
}

const socket = (overrides: Partial<Extract<RealtimeSource<any>, { type: 'websocket' }>> = {}) => ({
  type: 'websocket' as const,
  url: 'wss://screen/live',
  factory: (url: string, protocols?: string | string[]) => new FakeSocket(url, protocols),
  ...overrides
})

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: state })
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => {
  vi.useFakeTimers()
  FakeSocket.all = []
  FakeEvents.all = []
})

afterEach(() => {
  vi.useRealTimers()
  setVisibility('visible')
})

describe('useRealtime over a WebSocket', () => {
  it('parses messages, keeps a heartbeat and reconnects with growing delays', async () => {
    let token = 0
    const scope = effectScope()
    const live = scope.run(() =>
      useRealtime<any>(
        socket({
          url: () => `wss://screen/live?t=${++token}`,
          protocols: 'v1',
          heartbeat: { interval: 5000 }
        }),
        { backoff: { initial: 1000, max: 3000 } }
      )
    )!
    const [first] = FakeSocket.all

    expect(live.status).toBe('connecting')
    expect(first.url).toBe('wss://screen/live?t=1')
    expect(first.protocols).toBe('v1')
    first.open()
    expect(live.status).toBe('open')
    first.message('{"visitors":12}')
    expect(live.data).toEqual({ visitors: 12 })
    expect(live.updatedAt).toBeTypeOf('number')
    first.message('not json')
    expect(live.data).toBe('not json')
    await vi.advanceTimersByTimeAsync(10_000)
    expect(first.sent).toEqual(['ping', 'ping'])

    first.drop()
    expect(live.status).toBe('reconnecting')
    await vi.advanceTimersByTimeAsync(999)
    expect(FakeSocket.all).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(FakeSocket.all[1].url).toBe('wss://screen/live?t=2')
    FakeSocket.all[1].drop()
    await vi.advanceTimersByTimeAsync(1999)
    expect(FakeSocket.all).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(1)
    FakeSocket.all[2].drop()
    await vi.advanceTimersByTimeAsync(3000)
    expect(FakeSocket.all).toHaveLength(4)
    FakeSocket.all[3].open()
    FakeSocket.all[3].drop()
    await vi.advanceTimersByTimeAsync(1000)
    expect(FakeSocket.all).toHaveLength(5)

    scope.stop()
    expect(FakeSocket.all[4].closed).toBe(true)
    expect(live.status).toBe('closed')
  })

  it('reports parse failures without dropping the connection and can reconnect at once', () => {
    const scope = effectScope()
    const live = scope.run(() =>
      useRealtime(
        socket({
          parse: () => {
            throw new Error('bad frame')
          }
        })
      )
    )!
    FakeSocket.all[0].open()
    FakeSocket.all[0].message('x')
    expect((live.error as Error).message).toBe('bad frame')
    expect(live.status).toBe('open')

    live.reconnect()
    expect(FakeSocket.all[0].closed).toBe(true)
    expect(FakeSocket.all).toHaveLength(2)
    scope.stop()
  })
})

describe('useRealtime polling', () => {
  it('polls, backs off on failure and flags data that stops arriving', async () => {
    let fail = false
    let hang = false
    const request = vi.fn(async () => {
      if (hang) return new Promise<number>(() => {})
      if (fail) throw new Error('503')
      return request.mock.calls.length
    })
    const scope = effectScope()
    const live = scope.run(() => useRealtime({ type: 'poll', request, interval: 1000 }))!

    await vi.advanceTimersByTimeAsync(0)
    expect(live).toMatchObject({ status: 'open', data: 1, stale: false })
    await vi.advanceTimersByTimeAsync(1000)
    expect(live.data).toBe(2)

    fail = true
    await vi.advanceTimersByTimeAsync(1000)
    expect(live.status).toBe('reconnecting')
    expect((live.error as Error).message).toBe('503')
    fail = false
    await vi.advanceTimersByTimeAsync(1000)
    expect(live).toMatchObject({ status: 'open', data: 4 })

    hang = true
    await vi.advanceTimersByTimeAsync(1000)
    expect(live.stale).toBe(false)
    await vi.advanceTimersByTimeAsync(2000)
    expect(live.stale).toBe(true)

    scope.stop()
    const calls = request.mock.calls.length
    await vi.advanceTimersByTimeAsync(5000)
    expect(request).toHaveBeenCalledTimes(calls)
  })
})

describe('useRealtime over server-sent events', () => {
  it('lets the browser retry, and reconnects itself once the stream is closed', async () => {
    const scope = effectScope()
    const live = scope.run(() =>
      useRealtime<any>({
        type: 'sse',
        url: '/screen/stream',
        event: 'metrics',
        withCredentials: true,
        factory: (url, init) => new FakeEvents(url, init)
      })
    )!
    const [stream] = FakeEvents.all

    expect(stream.init).toEqual({ withCredentials: true })
    stream.onopen?.({})
    stream.listeners.get('metrics')!({ data: '{"orders":3}' })
    expect(live).toMatchObject({ status: 'open', data: { orders: 3 } })

    stream.onerror?.({})
    expect(live.status).toBe('reconnecting')
    await vi.advanceTimersByTimeAsync(5000)
    expect(FakeEvents.all).toHaveLength(1)

    stream.readyState = 2
    stream.onerror?.({})
    await vi.advanceTimersByTimeAsync(1000)
    expect(stream.closed).toBe(true)
    expect(FakeEvents.all).toHaveLength(2)
    scope.stop()
  })
})

describe('createRealtimeHub', () => {
  it('shares one connection, routes by topic and replays the latest message', () => {
    const hub = createRealtimeHub(socket())
    expect(hub.status).toBe('closed')

    const first = effectScope()
    const orders = first.run(() => hub.useTopic<number>('orders', { staleAfter: 5000 }))!
    const second = effectScope()
    const visitors = second.run(() => hub.useTopic<number>('visitors'))!
    expect(FakeSocket.all).toHaveLength(1)
    const [connection] = FakeSocket.all

    connection.open()
    connection.message({ topic: 'orders', data: 7 })
    connection.message({ topic: 'visitors', data: 120 })
    connection.message({ untagged: true })
    expect(orders.data).toBe(7)
    expect(visitors.data).toBe(120)

    vi.advanceTimersByTime(5000)
    expect(orders.stale).toBe(true)
    expect(visitors.stale).toBe(false)
    connection.message({ topic: 'orders', data: 8 })
    expect(orders.stale).toBe(false)

    const late = effectScope()
    expect(late.run(() => hub.useTopic<number>('orders'))!.data).toBe(8)
    late.stop()
    first.stop()
    expect(connection.closed).toBe(false)
    second.stop()
    expect(connection.closed).toBe(true)
    expect(hub.status).toBe('closed')
  })

  it('uses a custom route, pauses while hidden and can be closed and reopened', () => {
    const hub = createRealtimeHub<{ kind: string; payload: number }>(socket(), {
      route: (message) => [message.kind, message.payload]
    })
    const scope = effectScope()
    const alarms = scope.run(() => hub.useTopic<number>('alarm'))!
    FakeSocket.all[0].open()
    FakeSocket.all[0].message({ kind: 'alarm', payload: 3 })
    expect(alarms.data).toBe(3)

    setVisibility('hidden')
    expect(FakeSocket.all[0].closed).toBe(true)
    expect(hub.status).toBe('paused')
    setVisibility('visible')
    expect(FakeSocket.all).toHaveLength(2)

    hub.close()
    expect(hub.status).toBe('closed')
    hub.reconnect()
    expect(FakeSocket.all).toHaveLength(3)
    scope.stop()
    hub.reconnect()
    expect(FakeSocket.all).toHaveLength(3)
  })

  it('stays closed through visibility changes until a widget subscribes again', () => {
    const hub = createRealtimeHub(socket())
    const scope = effectScope()
    scope.run(() => hub.useTopic('orders'))
    FakeSocket.all[0].open()

    hub.close()
    setVisibility('hidden')
    setVisibility('visible')
    expect(FakeSocket.all).toHaveLength(1)
    expect(hub.status).toBe('closed')

    // Another widget is still subscribed: the newcomer connects the hub again.
    const later = effectScope()
    later.run(() => hub.useTopic('visitors'))
    expect(FakeSocket.all).toHaveLength(2)
    expect(hub.status).toBe('connecting')
    scope.stop()
    later.stop()
    expect(FakeSocket.all[1].closed).toBe(true)
  })

  it('keeps retrying when the url cannot be built', async () => {
    let token: string | undefined
    const url = vi.fn(() => {
      if (!token) throw new Error('no token')
      return `wss://screen/live?token=${token}`
    })
    const hub = createRealtimeHub(socket({ url }), { backoff: { initial: 100, factor: 1 } })
    const scope = effectScope()
    // Not thrown into the setup of the component that subscribes.
    scope.run(() => hub.useTopic('orders'))
    expect(hub.status).toBe('reconnecting')
    expect(hub.error).toEqual(new Error('no token'))

    await vi.advanceTimersByTimeAsync(100)
    expect(url).toHaveBeenCalledTimes(2)
    token = 'a'
    await vi.advanceTimersByTimeAsync(100)
    expect(FakeSocket.all.map((ws) => ws.url)).toEqual(['wss://screen/live?token=a'])
    FakeSocket.all[0].open()

    // The same after a drop, from the retry timer.
    token = undefined
    FakeSocket.all[0].drop()
    await vi.advanceTimersByTimeAsync(100)
    token = 'b'
    await vi.advanceTimersByTimeAsync(100)
    expect(FakeSocket.all.at(-1)!.url).toBe('wss://screen/live?token=b')
    scope.stop()
  })

  it('starts paused on a hidden page unless told to keep running', () => {
    setVisibility('hidden')
    const scope = effectScope()
    const paused = scope.run(() => useRealtime(socket()))!
    expect(paused.status).toBe('paused')
    expect(FakeSocket.all).toHaveLength(0)
    const running = scope.run(() => useRealtime(socket(), { pauseWhenHidden: false }))!
    expect(running.status).toBe('connecting')
    scope.stop()
  })
})
