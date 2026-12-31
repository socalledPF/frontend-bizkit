import { getCurrentScope, onScopeDispose, reactive, shallowRef, watch } from 'vue'
import type { MaybePromise, Recordable } from '@hotshoe/shared'

export interface UseChartDataOptions<T, P = Recordable> {
  request: (params: P, context: { signal?: AbortSignal }) => MaybePromise<T>
  /** Read on every load, e.g. `() => query.getPayload({ omitEmpty: true })`. */
  params?: () => P
  /** Reload when the values `params` reads change; default true. */
  watchParams?: boolean
  /** Reload every N milliseconds; paused while the page is hidden, caught up when it returns. */
  polling?: number
  immediate?: boolean
  /** Keep the last data when a reload fails; default true. */
  keepDataOnError?: boolean
  onError?: (error: unknown) => void
}

/**
 * Headless loader for chart data. A newer load aborts the one in flight, failures never
 * reject (they land in `error`), and the previous data stays on screen while reloading.
 */
export interface ChartDataController<T> {
  readonly data: T | undefined
  readonly loading: boolean
  readonly error: unknown
  /** `Date.now()` of the last successful load. */
  readonly updatedAt: number | undefined
  refresh(): Promise<T | undefined>
  /** Stops the load in flight and the polling until the next load. */
  cancel(): void
}

export function useChartData<T, P = Recordable>(
  options: UseChartDataOptions<T, P>
): ChartDataController<T> {
  const { keepDataOnError = true } = options
  const data = shallowRef<T>()
  const loading = shallowRef(false)
  const error = shallowRef<unknown>()
  const updatedAt = shallowRef<number>()
  let controller: AbortController | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let sequence = 0
  let disposed = false
  // Polling runs from a load until `cancel()`.
  let active = false

  const hidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden'

  function schedule() {
    clearTimeout(timer)
    timer = undefined
    if (options.polling && active && !disposed && !hidden()) {
      timer = setTimeout(() => void refresh(), options.polling)
    }
  }

  function cancel() {
    active = false
    sequence++
    controller?.abort()
    controller = undefined
    clearTimeout(timer)
    timer = undefined
    loading.value = false
  }

  async function refresh() {
    cancel()
    active = true
    const id = sequence
    controller = typeof AbortController === 'undefined' ? undefined : new AbortController()
    loading.value = true
    error.value = undefined
    try {
      const result = await options.request(options.params?.() as P, { signal: controller?.signal })
      if (id !== sequence) return undefined
      data.value = result
      updatedAt.value = Date.now()
      return result
    } catch (caught) {
      if (id !== sequence) return undefined
      error.value = caught
      if (!keepDataOnError) data.value = undefined
      options.onError?.(caught)
      return undefined
    } finally {
      if (id === sequence) {
        loading.value = false
        schedule()
      }
    }
  }

  function onVisibilityChange() {
    if (!options.polling || !active) return
    if (hidden()) {
      clearTimeout(timer)
      timer = undefined
    } else if (!loading.value) {
      void refresh()
    }
  }

  if (options.params && (options.watchParams ?? true)) {
    watch(options.params, () => void refresh(), { deep: true })
  }
  // Outside a component or effect scope nothing would remove the listener, so polling then
  // keeps running while hidden.
  if (getCurrentScope()) {
    const target = typeof document === 'undefined' ? undefined : document
    target?.addEventListener('visibilitychange', onVisibilityChange)
    onScopeDispose(() => {
      disposed = true
      cancel()
      target?.removeEventListener('visibilitychange', onVisibilityChange)
    })
  }
  if (options.immediate ?? true) void refresh()

  return reactive({ data, loading, error, updatedAt, refresh, cancel }) as ChartDataController<T>
}
