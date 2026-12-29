import { ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { useList } from './index'

const flush = () => new Promise((resolve) => setTimeout(resolve))

function pages(total: number) {
  return vi.fn(async ({ pageNum, pageSize, keyword }: Record<string, unknown>) => {
    const start = (Number(pageNum) - 1) * Number(pageSize)
    const ids = Array.from({ length: total }, (_, index) => `${keyword ?? ''}${index + 1}`)
    return { rows: ids.slice(start, start + Number(pageSize)), total }
  })
}

describe('useList', () => {
  it('loads the first page immediately and appends further pages until finished', async () => {
    const request = pages(5)
    const list = useList<string>({ request, pageSize: 2 })

    expect(list.loading).toBe(true)
    await flush()
    expect(list).toMatchObject({ list: ['1', '2'], total: 5, finished: false, loading: false })

    await list.loadMore()
    await list.loadMore()
    expect(list.list).toEqual(['1', '2', '3', '4', '5'])
    expect(list.finished).toBe(true)

    await list.loadMore()
    expect(request).toHaveBeenCalledTimes(3)
    expect(request).toHaveBeenLastCalledWith(
      { pageNum: 3, pageSize: 2 },
      { signal: expect.any(AbortSignal) }
    )
  })

  it('ignores loadMore while a page is loading', async () => {
    const request = pages(10)
    const list = useList<string>({ request, pageSize: 2 })

    await list.loadMore()
    await flush()
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('refreshes in place and searches from a clean slate with fresh params', async () => {
    const keyword = ref('a')
    const request = pages(4)
    const list = useList<string>({
      request,
      pageSize: 2,
      params: () => ({ keyword: keyword.value })
    })
    await flush()
    await list.loadMore()

    const refreshing = list.refresh()
    expect(list).toMatchObject({ refreshing: true, list: ['a1', 'a2', 'a3', 'a4'] })
    await refreshing
    expect(list).toMatchObject({ refreshing: false, list: ['a1', 'a2'], finished: false })

    keyword.value = 'b'
    const searching = list.search()
    expect(list.list).toEqual([])
    await searching
    expect(list.list).toEqual(['b1', 'b2'])
  })

  it('treats a short page as the last one even without a total', async () => {
    const list = useList<number>({ request: async () => [1, 2, 3], pageSize: 10 })
    await flush()

    expect(list).toMatchObject({ list: [1, 2, 3], total: 3, finished: true })
  })

  it('keeps loading full pages when the backend sends no total', async () => {
    const rows = Array.from({ length: 25 }, (_, index) => index + 1)
    const request = vi.fn(async ({ pageNum }: Record<string, unknown>) => {
      const page = rows.slice((Number(pageNum) - 1) * 10, Number(pageNum) * 10)
      return Number(pageNum) % 2 ? page : { data: page }
    })
    const list = useList<number>({ request, pageSize: 10 })
    await flush()
    expect(list.finished).toBe(false)

    await list.loadMore()
    expect(list.finished).toBe(false)
    await list.loadMore()
    expect(list.list).toEqual(rows)
    expect(list.finished).toBe(true)
    expect(request).toHaveBeenCalledTimes(3)
  })

  it('captures failures, lets the next loadMore retry and drops superseded responses', async () => {
    const onError = vi.fn()
    let fail = true
    const list = useList<number>({
      immediate: false,
      onError,
      pageSize: 1,
      fieldMap: { pageNum: 'current' },
      request: async ({ current }: Record<string, unknown>) => {
        if (fail) throw new Error('500')
        return { rows: [current], total: 2 }
      }
    })

    await list.loadMore()
    expect((list.error as Error).message).toBe('500')
    expect(onError).toHaveBeenCalledTimes(1)

    fail = false
    await list.loadMore()
    expect(list).toMatchObject({ list: [1], error: undefined })

    const slow = list.loadMore()
    list.cancel()
    await slow
    expect(list).toMatchObject({ list: [1], loading: false })
    await list.loadMore()
    expect(list).toMatchObject({ list: [1, 2], finished: true })
  })

  it('uses a custom response adapter', async () => {
    const list = useList({
      request: async () => 'raw',
      responseAdapter: () => ({ list: ['x'], total: 1 })
    })
    await flush()

    expect(list).toMatchObject({ list: ['x'], finished: true })
  })
})

describe('useList sorting and rows', () => {
  it('asks for the default sort, changes it and patches rows', async () => {
    const request = vi.fn(async (_params: Record<string, unknown>) => ({
      rows: [{ id: 1, status: '0' }],
      total: 1
    }))
    const list = useList({ request, defaultSort: { prop: 'createTime', order: 'desc' } })
    await flush()
    expect(request).toHaveBeenLastCalledWith(
      expect.objectContaining({ orderByColumn: 'createTime', isAsc: 'desc', pageNum: 1 }),
      expect.anything()
    )

    await list.setSort({ prop: 'name', order: 'asc' })
    expect(list.sort).toEqual({ prop: 'name', order: 'asc' })
    expect(request).toHaveBeenLastCalledWith(
      expect.objectContaining({ orderByColumn: 'name', isAsc: 'asc' }),
      expect.anything()
    )
    await list.setSort(undefined)
    expect(request.mock.calls.at(-1)![0]).not.toHaveProperty('orderByColumn')

    list.updateRow(list.list[0], { status: '1' })
    expect(list.list).toEqual([{ id: 1, status: '1' }])
  })

  it('maps the sort through sortParams', async () => {
    const request = vi.fn(async () => [])
    useList({
      request,
      defaultSort: { prop: 'name', order: 'desc' },
      sortParams: ({ prop, order }) => ({ sort: `${prop},${order}` })
    })
    await flush()

    expect(request).toHaveBeenLastCalledWith(
      expect.objectContaining({ sort: 'name,desc' }),
      expect.anything()
    )
  })

  it('ends when a backend without a total answers with every row each time', async () => {
    const departments = (count: number) => Array.from({ length: count }, (_, id) => ({ id }))

    // More than a page: the first answer already holds everything.
    const longer = vi.fn(async () => departments(25))
    const list = useList({ request: longer, pageSize: 10 })
    await flush()
    await list.loadMore()
    expect(list).toMatchObject({ finished: true, list: departments(25) })
    expect(longer).toHaveBeenCalledTimes(1)

    // Exactly a page looks like a full one until it comes back again.
    const exact = vi.fn(async () => ({ data: departments(10) }))
    const page = useList({ request: exact, pageSize: 10 })
    await flush()
    expect(page.finished).toBe(false)
    await page.loadMore()
    expect(page).toMatchObject({ finished: true, list: departments(10) })
  })
})
