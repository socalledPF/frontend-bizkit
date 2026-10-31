import { reactive, ref, shallowRef, toRaw } from 'vue'
import type { MaybePromise, PageResult, Recordable } from '@hotshoe/shared'

export interface TableFieldMap {
  /** Request parameter names; default `pageNum` / `pageSize`. */
  pageNum?: string
  pageSize?: string
  /** Response keys looked up on the payload and on `payload.data`; default `rows` / `total`. */
  list?: string
  total?: string
}

export interface TableRequestContext {
  signal?: AbortSignal
}

/** The column a table is sorted by. */
export interface TableSort {
  prop: string
  order: 'asc' | 'desc'
}

/** RuoYi's parameters, which also accept `asc` / `desc`; the default `sortParams`. */
export const ruoyiSortParams = ({ prop, order }: TableSort): Recordable => ({
  orderByColumn: prop,
  isAsc: order
})

/**
 * `list` with `row` replaced by a copy carrying `patch`, so views of the rows re-render. UI
 * libraries may hand slots a reactive proxy of the row, so rows are compared unwrapped.
 */
export function patchRow<T>(list: T[], row: T, patch: Partial<T>): T[] {
  const target = toRaw(row)
  return list.map((item) => (toRaw(item) === target ? { ...item, ...patch } : item))
}

export interface UseTableOptions<T> {
  request: (params: Recordable, context: TableRequestContext) => MaybePromise<unknown>
  /** Read on every load, e.g. `() => query.getPayload({ omitEmpty: true })`. */
  params?: () => Recordable
  immediate?: boolean
  pageSize?: number
  fieldMap?: TableFieldMap
  responseAdapter?: (response: unknown) => PageResult<T>
  defaultSort?: TableSort
  /** Request parameters for a sort; default RuoYi's `{ orderByColumn: prop, isAsc: order }`. */
  sortParams?: (sort: TableSort) => Recordable
  /** Keep the current rows when a load fails; defaults to true. */
  keepDataOnError?: boolean
  onError?: (error: unknown) => void
}

/** Headless paginated list. Methods never reject: failures land in `error` and `onError`. */
export interface TableController<T = Recordable> {
  readonly list: T[]
  readonly total: number
  readonly pageNum: number
  readonly pageSize: number
  readonly loading: boolean
  readonly error: unknown
  /** The backend sort, if any; sortable table columns read and change it. */
  readonly sort: TableSort | undefined
  load(): Promise<PageResult<T> | undefined>
  refresh(): Promise<PageResult<T> | undefined>
  /** Back to the first page with fresh params. */
  search(): Promise<PageResult<T> | undefined>
  setPage(page: number): Promise<PageResult<T> | undefined>
  setPageSize(size: number): Promise<PageResult<T> | undefined>
  /** Sorts by a column (`undefined` clears it) and goes back to the first page. */
  setSort(sort: TableSort | undefined): Promise<PageResult<T> | undefined>
  /**
   * Replaces a loaded row with a copy carrying `patch`, e.g. after saving a status in place:
   * the rows are not deeply reactive, so this is how cells and dialogs see the new value.
   */
  updateRow(row: T, patch: Partial<T>): void
  cancel(): void
}

const isRecord = (value: unknown): value is Recordable =>
  Boolean(value) && typeof value === 'object'

export function resolvePageResult<T>(
  response: unknown,
  fieldMap: TableFieldMap = {}
): PageResult<T> {
  if (Array.isArray(response)) return { list: response, total: response.length, raw: response }
  const source = isRecord(response) ? response : {}
  const data = isRecord(source.data) ? source.data : {}
  const listKey = fieldMap.list ?? 'rows'
  const totalKey = fieldMap.total ?? 'total'
  const listValue = source[listKey] ?? data[listKey] ?? source.list ?? data.list
  const list = Array.isArray(listValue)
    ? (listValue as T[])
    : Array.isArray(source.data)
      ? (source.data as T[])
      : []
  const total = Number(source[totalKey] ?? data[totalKey])
  return { list, total: Number.isFinite(total) ? total : list.length, raw: response }
}

export function useTable<T = Recordable>(options: UseTableOptions<T>): TableController<T> {
  const { fieldMap = {}, keepDataOnError = true } = options
  const list = shallowRef<T[]>([])
  const total = ref(0)
  const pageNum = ref(1)
  const pageSize = ref(options.pageSize ?? 10)
  const loading = ref(false)
  const error = shallowRef<unknown>()
  const sort = shallowRef<TableSort | undefined>(options.defaultSort)
  let controller: AbortController | undefined
  let sequence = 0

  function cancel() {
    sequence++
    controller?.abort()
    controller = undefined
    loading.value = false
  }

  async function load() {
    cancel()
    const id = sequence
    controller = typeof AbortController === 'undefined' ? undefined : new AbortController()
    loading.value = true
    error.value = undefined
    try {
      const params = {
        ...options.params?.(),
        ...(sort.value && (options.sortParams ?? ruoyiSortParams)(sort.value)),
        [fieldMap.pageNum ?? 'pageNum']: pageNum.value,
        [fieldMap.pageSize ?? 'pageSize']: pageSize.value
      }
      const response = await options.request(params, { signal: controller?.signal })
      if (id !== sequence) return undefined
      const result = options.responseAdapter?.(response) ?? resolvePageResult<T>(response, fieldMap)
      list.value = result.list
      total.value = result.total
      return result
    } catch (caught) {
      if (id !== sequence) return undefined
      error.value = caught
      if (!keepDataOnError) {
        list.value = []
        total.value = 0
      }
      options.onError?.(caught)
      return undefined
    } finally {
      if (id === sequence) loading.value = false
    }
  }

  const controllerState = reactive({
    list,
    total,
    pageNum,
    pageSize,
    loading,
    error,
    sort,
    load,
    refresh: load,
    search() {
      pageNum.value = 1
      return load()
    },
    setPage(page: number) {
      pageNum.value = page
      return load()
    },
    setPageSize(size: number) {
      pageSize.value = size
      pageNum.value = 1
      return load()
    },
    setSort(next: TableSort | undefined) {
      sort.value = next && { prop: next.prop, order: next.order }
      pageNum.value = 1
      return load()
    },
    updateRow(row: T, patch: Partial<T>) {
      list.value = patchRow(list.value, row, patch)
    },
    cancel
  })

  if (options.immediate ?? true) void load()
  return controllerState as unknown as TableController<T>
}
