import { reactive, ref, shallowRef } from 'vue'
import type { MaybePromise, PageResult, Recordable } from '@hotshoe/shared'
import { isEqualValue } from '@hotshoe/core'
import {
  patchRow,
  readPageTotal,
  resolvePageResult,
  ruoyiSortParams,
  type TableFieldMap,
  type TableRequestContext,
  type TableSort
} from './useTable'

export interface UseListOptions<T> {
  request: (params: Recordable, context: TableRequestContext) => MaybePromise<unknown>
  /** Read on every load, e.g. `() => query.getPayload({ omitEmpty: true })`. */
  params?: () => Recordable
  immediate?: boolean
  pageSize?: number
  fieldMap?: TableFieldMap
  responseAdapter?: (response: unknown) => PageResult<T>
  /** Asks the backend for this order, as `useTable` does; mobile lists have no sort headers. */
  defaultSort?: TableSort
  /** Request parameters for a sort; default RuoYi's `{ orderByColumn: prop, isAsc: order }`. */
  sortParams?: (sort: TableSort) => Recordable
  onError?: (error: unknown) => void
}

/**
 * Headless infinite list for mobile: pages are appended as the user scrolls. Methods never
 * reject; failures land in `error` and `onError`, and the next `loadMore` retries.
 */
export interface ListController<T = Recordable> {
  readonly list: T[]
  readonly total: number
  readonly pageSize: number
  /** A page is being requested. */
  readonly loading: boolean
  /** A pull-to-refresh is in flight. */
  readonly refreshing: boolean
  /** Every row has been loaded. */
  readonly finished: boolean
  readonly error: unknown
  /** Appends the next page; ignored while loading or once finished. */
  loadMore(): Promise<void>
  /** Reloads the first page and replaces the rows when it arrives (pull-to-refresh). */
  refresh(): Promise<void>
  /** Clears the rows and loads the first page with fresh params. */
  search(): Promise<void>
  /** The backend sort, if any. */
  readonly sort: TableSort | undefined
  /** Sorts by a column (`undefined` clears it) and loads the first page again. */
  setSort(sort: TableSort | undefined): Promise<void>
  /** Replaces a loaded row with a copy carrying `patch`; see `TableController.updateRow`. */
  updateRow(row: T, patch: Partial<T>): void
  cancel(): void
}

export function useList<T = Recordable>(options: UseListOptions<T>): ListController<T> {
  const { fieldMap = {} } = options
  const pageSize = options.pageSize ?? 10
  const list = shallowRef<T[]>([])
  const total = ref(0)
  const loading = ref(false)
  const refreshing = ref(false)
  const finished = ref(false)
  const error = shallowRef<unknown>()
  const sort = shallowRef<TableSort | undefined>(options.defaultSort)
  let page = 0
  let lastPage: T[] = []
  let controller: AbortController | undefined
  let sequence = 0

  function cancel() {
    sequence++
    controller?.abort()
    controller = undefined
    loading.value = false
    refreshing.value = false
  }

  async function fetch(pageNum: number, append: boolean, pulling = false) {
    cancel()
    const id = sequence
    controller = typeof AbortController === 'undefined' ? undefined : new AbortController()
    loading.value = true
    refreshing.value = pulling
    error.value = undefined
    try {
      const params = {
        ...options.params?.(),
        ...(sort.value && (options.sortParams ?? ruoyiSortParams)(sort.value)),
        [fieldMap.pageNum ?? 'pageNum']: pageNum,
        [fieldMap.pageSize ?? 'pageSize']: pageSize
      }
      const response = await options.request(params, { signal: controller?.signal })
      if (id !== sequence) return
      const result = options.responseAdapter?.(response) ?? resolvePageResult<T>(response, fieldMap)
      const counted =
        Boolean(options.responseAdapter) || readPageTotal(response, fieldMap) !== undefined
      // Without a total only the pages themselves tell where the list ends: at one that is not
      // full, or where the backend ignores paging and answers with every row each time (more than
      // a page, or the same page again).
      const repeated = !counted && append && isEqualValue(result.list, lastPage)
      lastPage = result.list
      if (!repeated) list.value = append ? [...list.value, ...result.list] : result.list
      total.value = result.total
      page = pageNum
      finished.value = counted
        ? result.list.length < pageSize || list.value.length >= result.total
        : repeated || result.list.length !== pageSize
    } catch (caught) {
      if (id !== sequence) return
      error.value = caught
      options.onError?.(caught)
    } finally {
      if (id === sequence) {
        loading.value = false
        refreshing.value = false
      }
    }
  }

  const state = reactive({
    list,
    total,
    pageSize,
    loading,
    refreshing,
    finished,
    error,
    loadMore: () => (loading.value || finished.value ? Promise.resolve() : fetch(page + 1, true)),
    refresh: () => fetch(1, false, true),
    search() {
      list.value = []
      total.value = 0
      finished.value = false
      page = 0
      return fetch(1, false)
    },
    sort,
    setSort(next: TableSort | undefined) {
      sort.value = next && { prop: next.prop, order: next.order }
      return state.search()
    },
    updateRow(row: T, patch: Partial<T>) {
      list.value = patchRow(list.value, row, patch)
    },
    cancel
  })

  if (options.immediate ?? true) void state.search()
  return state as unknown as ListController<T>
}
