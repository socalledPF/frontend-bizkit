# @hotshoe/shared

## 0.2.2

## 0.2.1

## 0.2.0

### Minor Changes

- 65f4d7a: - `formSection(form, props)` shows some fields of a form, so several `HsProForm` can present one form in groups.
  - Rules accept `revalidateOn`, the other fields their validator reads. Comparing two limits left the error in place when the other one was corrected.
  - `focusFirstError(form, root)` scrolls to the first field with an error and focuses its control, for forms longer than the screen.
- a50ebe9: `query` accepts its own `transform`. A field's `transform` also applies to the edit form, so an editable date searched with `ruoyiDateRange()` lost its value when the form was saved; write `query: { valueType: 'dateRange', transform: ruoyiDateRange('beginValidUntil', 'endValidUntil') }` instead.

## 0.1.2

## 0.1.1

## 0.1.0

### Minor Changes

- 1e7aeca: Adapter contract v2 (breaking for adapter authors): mobile adapters must implement `ProList`,
  and every adapter declares `contract: 2`. Adds `useList`, `HsProList`, the `list` schema facet,
  and the Vant composite components (form, query form, list, descriptions, bottom-sheet modal
  form, provider). See ADR-0002.
- 1e7aeca: Adapter contract v3 (breaking for adapter authors): `upload` is a builtin value type every
  adapter implements, and adapters declare `contract: 3`. Adds `useUpload`, `createHotshoe({ upload,
permission })`, `v-permission`, `HsPermission`, `usePermission`, `useDownload`, and the new
  `@hotshoe/adapter-ruoyi` package (requests, dictionaries, uploads, exports, permissions). See ADR-0003.
- d758dee: **Breaking: adapter contract v5.** Adapters must implement eight more builtin value types —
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

- 76e1f13: **Breaking: adapter contract v7.** Adapters implement the builtin value type `subTable` — rows
  of a detail table, e.g. an order's items, edited as a table on PC and as cards on mobile — which
  takes the new field props `columns` (the row fields) and `errors` (cell errors keyed
  `<row>.<prop>`), and `Descriptions` shows a `subTable` read-only across the whole row. Adapters
  written for v6 are rejected by `createHotshoe` until upgraded.

  Schemas describe a row with `columns`; each row gets its defaults and `parse`, drops its hidden
  cells and applies `transform` on submit, and every visible cell is validated with its row as the
  model (`validateRows`). `useForm` keeps cell errors under the field as `items.0.price` and hands
  them to the control; `useSubTable` drives the controls (rows with stable keys, cell bindings,
  add, remove and update as new arrays, `minRows` / `maxRows`). See ADR-0008.

- 2a3c59f: Findings from the store-ops example project. Schema fields take `parse`, the inverse of
  `transform`, to read their value from a record when a form is filled from one (a photo URL into an
  upload list, `beginTime`/`endTime` into a date range). `HsCrudPage` loads the full record through
  the new `CrudApi.detail` before viewing or editing, shows the `detail` facet in its read-only
  dialog as documented (it used the form facet), offers row selection to custom batch actions with
  `selectable` and the `toolbar` slot's `selected` (also exposed on the instance), and passes
  `actionsWidth` and `importOptions` through. Field options now load when a field is first read, so
  forms that are never opened — an edit dialog a user lacks the permission for — no longer call
  their option loaders.
- dfa047a: Renamed to hotshoe and published publicly on npm under the MIT license: packages are
  `@hotshoe/*` (the scaffold is `@hotshoe/create`, run as `pnpm create @hotshoe`; the code
  generator's command is `hotshoe-codegen`), components use the `Hs` prefix (`HsCrudPage`,
  `HsProTable`, ...), the plugin is `createHotshoe` / `useHotshoe` with the `Hotshoe`,
  `HotshoeContext` and `HotshoeOptions` types, CSS classes and variables use `hs-` / `--hs-`, and
  saved table settings use the `hotshoe:table:` storage key.
