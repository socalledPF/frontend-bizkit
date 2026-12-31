import { effectScope, nextTick, ref } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useChartData } from '../index'

const flush = () => new Promise((resolve) => setTimeout(resolve))

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: state })
  document.dispatchEvent(new Event('visibilitychange'))
}

afterEach(() => {
  vi.useRealTimers()
  setVisibility('visible')
})

describe('useChartData', () => {
  it('loads with the params, reloads when they change and ignores superseded answers', async () => {
    const range = ref('7d')
    const resolvers: Array<(value: string) => void> = []
    const request = vi.fn(
      (params: { range: string }, _context: { signal?: AbortSignal }) =>
        new Promise<string>((resolve) =>
          resolvers.push((value) => resolve(`${params.range}:${value}`))
        )
    )
    const scope = effectScope()
    const chart = scope.run(() =>
      useChartData({ request, params: () => ({ range: range.value }) })
    )!

    expect(chart.loading).toBe(true)
    range.value = '30d'
    await nextTick()
    expect(request).toHaveBeenCalledTimes(2)
    expect(request.mock.calls[0][1].signal?.aborted).toBe(true)
    resolvers[1]('new')
    resolvers[0]('old')
    await flush()

    expect(chart).toMatchObject({ data: '30d:new', loading: false, error: undefined })
    expect(chart.updatedAt).toBeTypeOf('number')
    scope.stop()
  })

  it('keeps or clears data on failure and never rejects', async () => {
    const onError = vi.fn()
    let fail = false
    const request = async () => {
      if (fail) throw new Error('500')
      return [1, 2]
    }
    const kept = useChartData({ request, onError })
    const cleared = useChartData({ request, keepDataOnError: false })
    await flush()

    fail = true
    expect(await kept.refresh()).toBeUndefined()
    await cleared.refresh()
    expect(kept).toMatchObject({ data: [1, 2], loading: false })
    expect((kept.error as Error).message).toBe('500')
    expect(onError).toHaveBeenCalledWith(kept.error)
    expect(cleared.data).toBeUndefined()
  })

  it('polls, pauses while the page is hidden and catches up when it returns', async () => {
    vi.useFakeTimers()
    const request = vi.fn(async () => Date.now())
    const scope = effectScope()
    const chart = scope.run(() => useChartData({ request, polling: 1000 }))!
    await vi.advanceTimersByTimeAsync(0)
    expect(request).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1000)
    expect(request).toHaveBeenCalledTimes(2)

    setVisibility('hidden')
    await vi.advanceTimersByTimeAsync(5000)
    expect(request).toHaveBeenCalledTimes(2)
    setVisibility('visible')
    await vi.advanceTimersByTimeAsync(0)
    expect(request).toHaveBeenCalledTimes(3)

    scope.stop()
    await vi.advanceTimersByTimeAsync(5000)
    expect(request).toHaveBeenCalledTimes(3)
    expect(chart.loading).toBe(false)
  })

  it('stays stopped after cancel until the next refresh, also when the page returns', async () => {
    vi.useFakeTimers()
    const request = vi.fn(async () => 1)
    const scope = effectScope()
    const chart = scope.run(() => useChartData({ request, polling: 1000, immediate: false }))!
    const revisit = async () => {
      setVisibility('hidden')
      setVisibility('visible')
      await vi.advanceTimersByTimeAsync(5000)
    }

    await revisit()
    expect(request).not.toHaveBeenCalled()

    await chart.refresh()
    chart.cancel()
    await revisit()
    expect(request).toHaveBeenCalledTimes(1)

    await chart.refresh()
    await vi.advanceTimersByTimeAsync(1000)
    expect(request).toHaveBeenCalledTimes(3)

    // A refresh from code that outlives the component loads once and does not poll.
    scope.stop()
    await chart.refresh()
    await vi.advanceTimersByTimeAsync(5000)
    expect(request).toHaveBeenCalledTimes(4)
  })

  it('waits for an explicit refresh and can be cancelled', async () => {
    const request = vi.fn(() => new Promise(() => {}))
    const chart = useChartData({
      request,
      immediate: false,
      params: () => ({}),
      watchParams: false
    })
    expect(request).not.toHaveBeenCalled()

    void chart.refresh()
    expect(chart.loading).toBe(true)
    chart.cancel()
    expect(chart.loading).toBe(false)
  })
})
