import { defineComponent, h, nextTick, reactive, ref, watch } from 'vue'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineSchema } from '@hotshoe/core'
import {
  createHotshoe,
  defineAdapter,
  resolvePageResult,
  useQueryLayout,
  useSchemaView,
  useTable,
  useTableSettings
} from './index'

const flush = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('resolvePageResult', () => {
  it('understands arrays, RuoYi rows, list pages and nested data', () => {
    expect(resolvePageResult([1, 2])).toMatchObject({ list: [1, 2], total: 2 })
    expect(resolvePageResult({ code: 200, rows: [1], total: 9 })).toMatchObject({
      list: [1],
      total: 9
    })
    expect(resolvePageResult({ data: { list: [1, 2], total: '5' } })).toMatchObject({
      list: [1, 2],
      total: 5
    })
    expect(resolvePageResult({ data: [3] })).toMatchObject({ list: [3], total: 1 })
    expect(
      resolvePageResult({ items: [4], count: 7 }, { list: 'items', total: 'count' })
    ).toMatchObject({
      list: [4],
      total: 7
    })
    expect(resolvePageResult(null)).toMatchObject({ list: [], total: 0 })
  })
})

describe('useTable', () => {
  it('loads immediately with params and paging keys, then pages and searches', async () => {
    const request = vi.fn(async (params: Record<string, unknown>) => ({
      rows: [{ id: params.pageNum }],
      total: 42
    }))
    const keyword = ref('a')
    const table = useTable({ request, params: () => ({ keyword: keyword.value }), pageSize: 20 })

    expect(table.loading).toBe(true)
    await flush()
    expect(request).toHaveBeenLastCalledWith(
      { keyword: 'a', pageNum: 1, pageSize: 20 },
      { signal: expect.any(AbortSignal) }
    )
    expect(table).toMatchObject({ list: [{ id: 1 }], total: 42, loading: false })

    await table.setPage(3)
    expect(table.list).toEqual([{ id: 3 }])
    await table.setPageSize(50)
    expect(table).toMatchObject({ pageNum: 1, pageSize: 50 })
    await table.setPage(2)
    keyword.value = 'b'
    await table.search()
    expect(request).toHaveBeenLastCalledWith(
      { keyword: 'b', pageNum: 1, pageSize: 50 },
      expect.anything()
    )
    await table.refresh()
    expect(request).toHaveBeenCalledTimes(6)
  })

  it('aborts and ignores superseded requests', async () => {
    const signals: AbortSignal[] = []
    const resolvers: Array<(value: unknown) => void> = []
    const table = useTable({
      immediate: false,
      request: (_params, { signal }) => {
        signals.push(signal!)
        return new Promise((resolve) => resolvers.push(resolve))
      }
    })

    const first = table.load()
    const second = table.load()
    resolvers[1]({ rows: ['new'], total: 1 })
    resolvers[0]({ rows: ['old'], total: 1 })

    expect(await first).toBeUndefined()
    expect(await second).toMatchObject({ list: ['new'] })
    expect(signals[0].aborted).toBe(true)
    expect(table.list).toEqual(['new'])
    table.load()
    table.cancel()
    expect(table.loading).toBe(false)
  })

  it('captures failures without rejecting and optionally clears data', async () => {
    const onError = vi.fn()
    let fail = false
    const request = async () => {
      if (fail) throw new Error('500')
      return [1, 2]
    }
    const kept = useTable({ request, onError })
    const cleared = useTable({ request, keepDataOnError: false })
    await flush()

    fail = true
    expect(await kept.refresh()).toBeUndefined()
    await cleared.refresh()

    expect(kept).toMatchObject({ list: [1, 2], loading: false })
    expect((kept.error as Error).message).toBe('500')
    expect(onError).toHaveBeenCalledWith(kept.error)
    expect(cleared).toMatchObject({ list: [], total: 0 })
  })

  it('goes back to the last page that has rows when its page has none left', async () => {
    let count = 31
    const request = vi.fn(async ({ pageNum, pageSize }: Record<string, any>) => ({
      rows: Array.from({ length: count }, (_, id) => id).slice(
        (pageNum - 1) * pageSize,
        pageNum * pageSize
      ),
      total: count
    }))
    const table = useTable<number>({ request })
    await table.setPage(4)
    expect(table).toMatchObject({ list: [30], pageNum: 4 })

    count = 30
    const pages: number[] = []
    const stop = watch(
      () => [table.list, table.total],
      () => pages.push(table.pageNum),
      { flush: 'sync' }
    )
    expect(await table.refresh()).toMatchObject({ total: 30 })
    expect(table).toMatchObject({ pageNum: 3, total: 30, loading: false })
    expect(table.list).toHaveLength(10)
    // The empty page is never shown.
    expect(new Set(pages)).toEqual(new Set([3]))
    stop()

    count = 5
    await table.refresh()
    expect(table).toMatchObject({ list: [0, 1, 2, 3, 4], pageNum: 1 })
    expect(request).toHaveBeenCalledTimes(6)
  })

  it('stays on an empty page when there is nothing to go back to', async () => {
    const request = vi.fn(async () => ({ rows: [], total: 30 }))
    const table = useTable({ request, immediate: false })
    // The backend counts rows it does not return: stop at the last page instead of looping.
    await table.setPage(3)
    expect(table).toMatchObject({ list: [], pageNum: 3 })
    expect(request).toHaveBeenCalledTimes(1)

    request.mockResolvedValue({ rows: [], total: 0 })
    await table.setPage(2)
    expect(table).toMatchObject({ list: [], pageNum: 2, total: 0 })
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('uses a custom response adapter and page parameter names', async () => {
    const request = vi.fn(async () => 'raw')
    const table = useTable({
      request,
      fieldMap: { pageNum: 'current', pageSize: 'size' },
      responseAdapter: () => ({ list: ['x'], total: 1 })
    })
    await flush()

    expect(request).toHaveBeenCalledWith({ current: 1, size: 10 }, expect.anything())
    expect(table.list).toEqual(['x'])
  })
})

describe('useTable rows', () => {
  it('replaces a row with a patched copy so views re-render', async () => {
    const rows = [
      { id: 1, status: '0' },
      { id: 2, status: '0' }
    ]
    const table = useTable({ request: async () => ({ rows, total: 2 }) })
    await flush()

    const [first, second] = table.list
    table.updateRow(first, { status: '1' })
    expect(table.list).toEqual([
      { id: 1, status: '1' },
      { id: 2, status: '0' }
    ])
    expect(table.list[0]).not.toBe(first)
    expect(table.list[1]).toBe(second)
    // UI libraries may hand slots a reactive proxy of the row.
    table.updateRow(reactive(second), { status: '1' })
    expect(table.list[1]).toEqual({ id: 2, status: '1' })
    // A row no longer in the list changes nothing.
    table.updateRow(first, { status: '2' })
    expect(table.list[0]).toEqual({ id: 1, status: '1' })
  })
})

describe('useTable tree data', () => {
  it('patches child rows, copying the rows above them', async () => {
    const tree = (key: string) => [
      { id: 1, status: '0', [key]: [{ id: 2, status: '0', [key]: [{ id: 3, status: '0' }] }] },
      { id: 4, status: '0' }
    ]
    for (const key of ['children', 'items']) {
      const table = useTable<any>({ request: async () => tree(key), childrenKey: key })
      await flush()

      const [root, other] = table.list
      table.updateRow(root[key][0][key][0], { status: '1' })
      expect(table.list[0][key][0]).toEqual({ id: 2, status: '0', [key]: [{ id: 3, status: '1' }] })
      expect(table.list[0]).not.toBe(root)
      expect(table.list[1]).toBe(other)
    }
  })
})

describe('useTable sorting', () => {
  it('sends the sort as RuoYi parameters and starts over on the first page', async () => {
    const request = vi.fn(async () => ({ rows: [], total: 0 }))
    const table = useTable({ request, defaultSort: { prop: 'createTime', order: 'desc' } })
    await flush()
    expect(request).toHaveBeenLastCalledWith(
      { orderByColumn: 'createTime', isAsc: 'desc', pageNum: 1, pageSize: 10 },
      expect.anything()
    )

    await table.setPage(3)
    await table.setSort({ prop: 'name', order: 'asc' })
    expect(table.sort).toEqual({ prop: 'name', order: 'asc' })
    expect(request).toHaveBeenLastCalledWith(
      { orderByColumn: 'name', isAsc: 'asc', pageNum: 1, pageSize: 10 },
      expect.anything()
    )

    await table.setSort(undefined)
    expect(table.sort).toBeUndefined()
    expect(request).toHaveBeenLastCalledWith({ pageNum: 1, pageSize: 10 }, expect.anything())
  })

  it('maps the sort through sortParams for other backends', async () => {
    const request = vi.fn(async () => [])
    useTable({
      request,
      defaultSort: { prop: 'name', order: 'asc' },
      sortParams: ({ prop, order }) => ({ sort: `${prop},${order}` })
    })
    await flush()
    expect(request).toHaveBeenLastCalledWith(
      { sort: 'name,asc', pageNum: 1, pageSize: 10 },
      expect.anything()
    )
  })
})

describe('useTableSettings', () => {
  const columns = defineSchema<{ id: number; name: string; secret: string; note: string }>([
    { prop: 'id', label: 'ID' },
    { prop: 'name', label: 'Name' },
    { prop: 'secret', label: 'Secret', table: false },
    { prop: 'note', label: 'Note', visible: false }
  ])

  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('lists the visible table columns and hides and restores them', () => {
    const settings = useTableSettings(columns)

    expect(settings.options).toEqual([
      { label: 'ID', value: 'id' },
      { label: 'Name', value: 'name' }
    ])
    expect(settings.columns).toEqual(['id', 'name'])
    settings.setColumns(['name'])
    settings.setSize('small')
    expect(settings).toMatchObject({ columns: ['name'], size: 'small' })
    settings.reset()
    expect(settings).toMatchObject({ columns: ['id', 'name'], size: 'default' })
  })

  it('remembers hidden columns and density under the storage key', () => {
    useTableSettings(columns, { storageKey: 'users' }).setColumns(['id'])
    useTableSettings(columns, { storageKey: 'users' }).setSize('large')

    expect(JSON.parse(localStorage.getItem('hotshoe:table:users')!)).toEqual({
      hidden: ['name'],
      size: 'large'
    })
    expect(useTableSettings(columns, { storageKey: 'users' })).toMatchObject({
      columns: ['id'],
      size: 'large'
    })
    expect(useTableSettings(columns, { storageKey: 'other' }).columns).toEqual(['id', 'name'])
  })

  it('works without storage', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      }
    })
    const settings = useTableSettings(columns, { storageKey: 'users', size: 'small' })

    expect(settings.size).toBe('small')
    settings.setColumns(['id'])
    expect(settings.columns).toEqual(['id'])
  })
})

describe('useSchemaView', () => {
  it('projects visible fields and formats cells with options and formats', async () => {
    interface Row {
      name: string
      status: string
      amount: number
      secret: string
    }
    const schema = defineSchema<Row>([
      { prop: 'name', label: 'Name' },
      { prop: 'status', label: 'Status', dict: 'status' },
      { prop: 'amount', label: 'Amount', table: { format: 'money' }, detail: false },
      { prop: 'secret', label: 'Secret', visible: false }
    ])
    let view!: ReturnType<typeof useSchemaView<Row, 'table'>>
    mount(
      defineComponent({
        setup() {
          view = useSchemaView(() => schema, 'table')
          return () => h('div')
        }
      }),
      {
        global: {
          plugins: [
            createHotshoe({
              adapter: defineAdapter({
                name: 'stub',
                contract: 7,
                platform: 'pc',
                fields: {},
                feedback: { message: vi.fn(), confirm: vi.fn() }
              }),
              dict: async () => [{ label: 'On', value: '1', tone: 'success' }]
            })
          ]
        }
      }
    )
    const row = { name: 'Ada', status: '1', amount: 1200, secret: 'x' }
    // The first display, as when the table renders, loads the dictionary.
    view.fields.value.forEach((field) => view.display(field, row))
    await flush()

    expect(view.fields.value.map((field) => field.prop)).toEqual(['name', 'status', 'amount'])
    expect(view.fields.value.map((field) => view.display(field, row))).toEqual([
      [{ text: 'Ada' }],
      [{ text: 'On', tone: 'success' }],
      [{ text: '1,200.00' }]
    ])
  })
})

describe('useQueryLayout', () => {
  function layout(fieldCount: number, columns = 3, spans: number[] = []) {
    let result!: ReturnType<typeof useQueryLayout<{ span: number }>>
    const fields = Array.from({ length: fieldCount }, (_, index) => ({ span: spans[index] ?? 1 }))
    const wrapper = mount(
      defineComponent({
        setup() {
          const el = ref<HTMLElement>()
          result = useQueryLayout(el, () => fields, {
            columns: () => columns,
            collapsedRows: () => 1
          })
          return () => h('div', { ref: el })
        }
      })
    )
    return { result, wrapper }
  }

  it('keeps one row plus the actions while collapsed and expands on toggle', () => {
    const { result } = layout(5)

    expect(result.columns.value).toBe(3)
    expect(result.collapsible.value).toBe(true)
    expect(result.visible.value).toHaveLength(2)
    expect(result.hiddenCount.value).toBe(3)
    result.toggle()
    expect(result.visible.value).toHaveLength(5)
    expect(result.hiddenCount.value).toBe(0)
    expect(layout(2).result.collapsible.value).toBe(false)
    expect(layout(2).result.hiddenCount.value).toBe(0)
    expect(layout(3, 3, [2, 1, 1]).result.visible.value).toHaveLength(1)
    // A single column still shows the first field, with the actions on the next row.
    expect(layout(3, 1).result.visible.value).toHaveLength(1)
  })

  it('drops columns as the container narrows and disconnects on unmount', async () => {
    let callback!: ResizeObserverCallback
    const disconnect = vi.fn()
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: ResizeObserverCallback) {
          callback = cb
        }
        observe() {}
        disconnect = disconnect
      }
    )
    const { result, wrapper } = layout(5, 4)

    const resize = async (width: number) => {
      callback([{ contentRect: { width } } as ResizeObserverEntry], {} as ResizeObserver)
      await new Promise(requestAnimationFrame)
      await nextTick()
    }
    await resize(600)
    expect(result.columns.value).toBe(2)
    expect(result.spanOf({ span: 9 })).toBe(2)
    await resize(100)
    expect(result.columns.value).toBe(1)
    wrapper.unmount()
    expect(disconnect).toHaveBeenCalled()
  })
})
