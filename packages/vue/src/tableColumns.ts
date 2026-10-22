import type { TableSort } from './useTable'

/** The fields to show as columns: every one, or those `columns` lists, in its order. */
export function pickColumns<F extends { prop: string }>(
  fields: readonly F[],
  columns?: readonly string[]
): F[] {
  return columns
    ? columns.flatMap((prop) => fields.filter((field) => field.prop === prop))
    : [...fields]
}

/** The class an adapter gives a column's header (and cells), so `markSortedHeaders` finds it. */
export const columnClass = (prop: string) => `bk-col-${prop}`

/**
 * Sets `aria-sort` on the headers of sortable columns — `ascending`, `descending` or `none` —
 * which neither PC library does. Headers are matched by `columnClass` in their class list
 * rather than by a selector, so props with dots or other selector characters work.
 */
export function markSortedHeaders(
  root: ParentNode | null | undefined,
  fields: ReadonlyArray<{ prop: string; sortable?: boolean }>,
  sort: TableSort | undefined
) {
  if (!root) return
  const headers = [...root.querySelectorAll('th')]
  for (const field of fields) {
    if (!field.sortable) continue
    const order =
      sort?.prop === field.prop ? (sort.order === 'asc' ? 'ascending' : 'descending') : 'none'
    for (const header of headers) {
      if (header.classList.contains(columnClass(field.prop)))
        header.setAttribute('aria-sort', order)
    }
  }
}
