---
'@hotshoe/shared': minor
'@hotshoe/core': minor
'@hotshoe/vue': minor
'@hotshoe/element-plus': minor
'@hotshoe/naive': minor
'@hotshoe/vant': minor
---

**Breaking: adapter contract v5.** Adapters must implement eight more builtin value types —
`password`, `multiSelect`, `datetime`, `datetimeRange`, `time`, `treeSelect`, `cascader` and
`remoteSelect` — and PC adapters a `Popover` primitive; their `ProTable` sorts through the
controller (with `aria-sort`), shows tree rows, a summary row and the given `columns` at the given
`size`, and their forms render fields with `fieldBindings`, which also passes the new field prop
`remote`. Adapters written for v4 are rejected by `createHotshoe` until upgraded.

Options nest through `FieldOption.children`; `remoteSelect` fields search the backend through the
schema's `remote: { search, resolve }`, driven by `useRemoteSelect` (debounced, stale searches
aborted, saved values looked up by id). Columns become sortable with `table: { sortable: true }`:
`useTable` keeps `sort`, `setSort`, `defaultSort` and sends RuoYi's `orderByColumn` / `isAsc`
unless `sortParams` maps them. `HsTableToolbar` and `useTableSettings` add refresh, density and
column settings (remembered under a `storageKey`), and `HsCrudPage` shows them on PC by default
(`tableTools`, `storageKey`, `defaultSort`). See ADR-0006.
