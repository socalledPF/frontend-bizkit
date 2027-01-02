# @hotshoe/vue

## 0.2.2

### Patch Changes

- @hotshoe/core@0.2.2
- @hotshoe/shared@0.2.2
- @hotshoe/theme@0.2.2
- @hotshoe/utils@0.2.2

## 0.2.1

### Patch Changes

- a978f4f: Element Plus: the buttons above a table are 8px apart also when `HsCrudPage` has `tableTools` off, or when they are put straight into the `toolbar` slot of `HsProTable`. Element Plus' own margin was added to the gap, which made it 20px.
- a978f4f: The view dialog of `HsCrudPage` and a readonly `HsCrudForm` apply `detail.format`, as `HsDescriptions` always did. They showed the value as it is, so an amount had no decimals and **a phone number masked by a function was shown in full**. Editable forms are not affected.
- Updated dependencies [a978f4f]
  - @hotshoe/utils@0.2.1
  - @hotshoe/core@0.2.1
  - @hotshoe/shared@0.2.1
  - @hotshoe/theme@0.2.1

## 0.2.0

### Minor Changes

- 662f32e: `HsCrudPage` shows that a row is busy. While `api.detail` loads the record, and from confirming a deletion until the reloaded rows arrive, the button that was clicked spins and the row's built-in actions are disabled. On a slow backend the buttons seemed dead, and a second click deleted the same record again and ended in an error.
- 65f4d7a: - `HsCrudPage` accepts `rowActions`: `(row, action) => boolean` decides which of its built-in actions (`view`, `update`, `remove`) a row offers, e.g. only viewing for the super administrator. Batch delete names a ticked row that cannot be deleted instead of sending the request.
  - `CrudPageInstance` types what a `ref` on `HsCrudPage` gives access to.
- 7aa35ed: `HsDescriptions` passes its record to the fields' `visible`. The function used to get an empty object, so a field shown for some records only, e.g. the reason of a rejected one, never appeared. Custom adapters pass the record as the third argument of `useSchemaView`; without it they behave as before.
- 65f4d7a: - `formSection(form, props)` shows some fields of a form, so several `HsProForm` can present one form in groups.
  - Rules accept `revalidateOn`, the other fields their validator reads. Comparing two limits left the error in place when the other one was corrected.
  - `focusFirstError(form, root)` scrolls to the first field with an error and focuses its control, for forms longer than the screen.
- 7aa35ed: - `HsImportDialog` and the `importOptions` of `HsCrudPage` accept a `tooltip`, shown below the file, e.g. for what updating does with empty cells.
  - The labels of `HsImportDialog` take the width they need. They wrapped at 96px, and the second line covered the "download template" action.
  - Element Plus: a field's tip goes below its control also when that is narrow, such as a switch or radio buttons. It stood beside them without a gap.
- 4378ff0: An `upload` field with `maxCount: 1` replaces its file when another one is picked, instead of refusing it. The old file stays until the new one is uploaded, so a failed upload loses nothing.

  This also fixes `HsImportDialog`: after a failed import the corrected spreadsheet was refused, and submitting again sent the old one.

- 31ab7e9: `upload` fields no longer lose files, and show them in read-only views.

  - A form does not validate while one of its files is still uploading, or has failed and was neither retried nor removed; the field says so. Such files used to be left out of the payload without a word. This also covers uploads in the cells of a sub table. Adapters that render fields with `fieldBindings` need no change.
  - The progress of an upload stays at 99% until the backend has answered. It counts the bytes sent, so behind a proxy it showed 100% while the file was still on its way.
  - Read-only forms and `HsDescriptions` link the names of uploaded files, and show thumbnails for `listType: 'picture'`. The new `HsUploadFiles` does this for every adapter.
  - Element Plus and Naive UI: the progress bar of `listType: 'picture'` no longer takes 120px of height, and the field's tip goes below the files.
  - Element Plus and Naive UI: a control stays beside its label when its neighbour in the form grid is taller, e.g. because of a long tip or a picture.

### Patch Changes

- Updated dependencies [65f4d7a]
- Updated dependencies [65f4d7a]
- Updated dependencies [a50ebe9]
- Updated dependencies [31ab7e9]
  - @hotshoe/core@0.2.0
  - @hotshoe/shared@0.2.0
  - @hotshoe/theme@0.2.0
  - @hotshoe/utils@0.2.0

## 0.1.2

### Patch Changes

- f87d3bc: Fix the remaining issues found in the December code review:

  - `useTable` goes back to the last page that has rows when the current one has none left. With Naive UI, deleting the last row of the last page left an empty table.
  - `HsCrudPage` also reloads after an import that failed: backends like RuoYi save the valid rows and still answer with an error.
  - `useForm().clearErrors` and `reset` drop the result of an async rule that is still running, which showed the previous record's error in the form opened next. The same goes for a field that was hidden meanwhile.
  - `@hotshoe/request` settles a download that was retried after its response carried an unauthorized code, keeping `onRequest` and `onSettled` balanced.
  - `useChartData().cancel()` stops the polling until the next load; returning to the tab started it again.
  - `HsGeoMap` asks the loader again for a map that had no data the last time, e.g. because the server was restarting.
  - `ruoyiRequestAdapter` passes the HTML report of a failed import to `onError` as plain text instead of with its `<br/>` tags.
  - @hotshoe/core@0.1.2
  - @hotshoe/shared@0.1.2
  - @hotshoe/theme@0.1.2
  - @hotshoe/utils@0.1.2

## 0.1.1

### Patch Changes

- 3dd8945: Fix three ways a CRUD page could change or delete the wrong records.

  - `hotshoe-codegen` keys records by a read-only `id` even when it has no description. It used
    to drop such an `id` with the undescribed helpers and key by the first `*Id` property instead,
    so a generated page updated and deleted by, for example, `deptId`.
  - `HsCrudPage` opens only the latest create, edit or view. A slow `api.detail` that returned
    after the user had clicked Create, or edited another row, used to replace that dialog with the
    earlier record, and saving overwrote it.
  - The Naive `ProTable` clears its selection when the rows change (another page, a search, a
    reload), as Element Plus does. Rows checked on an earlier page used to stay selected out of
    sight, and batch delete removed them.

- 39511de: Fix the issues found in the November and December code reviews:

  - `useForm().submit` sets `submitting` before validating, so a second click while an async rule runs no longer submits twice (`HsModalForm` and `HsCrudForm` created the record twice).
  - `buildPayload` merges the objects that several transforms write into, so two `ruoyiDateRange` fields both keep their keys in `params`; codegen gives each queried date range its own keys (`params[beginCreateTime]` and so on) when a schema has more than one. A transform may also return nothing.
  - `@hotshoe/request` settles a request that was retried after an HTTP 401, keeping `onRequest` and `onSettled` balanced.
  - `HsCrudForm` compares `record` by value, so `:record="{ userId: id }"` no longer reloads the record and resets the form when the parent re-renders.
  - `useList` keeps loading full pages when the backend sends no total. The list ends at a page that is not full, or when the backend ignores paging and sends the same rows again.
  - `formatDate` reads `YYYY-MM-DD` as that day in the local timezone (it was the previous day west of UTC).
  - `formatMoney`, `formatPercent` and `formatCompact` drop the sign of values that round to zero, and `formatCompact` moves to the next unit when rounding reaches it (`1亿`, not `10,000万`; `1K`, not `1,000`).
  - `createRealtimeHub().close()` keeps the hub closed when the page becomes visible again, and a widget subscribing after `close()` connects it again.
  - `useForm().submit` sends the values as they were when it was called, and nothing when the form was reset while an async rule ran; it could save another record. `form.generation` counts the resets.
  - An upload still running when the form moves on to another record no longer ends up in that record.
  - A save that finishes after its dialog was closed no longer closes the dialog opened since, and `HsCrudPage` reports it as what it was (created or updated). Adapters share this through `useModalForm`.
  - Options that depend on another field are cleared while they reload, so a failed request no longer leaves those of the previous choice.
  - `updateRow` and `patchRow` also find child rows of tree data; `useTable` accepts `childrenKey`.
  - Element Plus: clearing a `select` emits `null`, not `undefined`, which never reached the backend.
  - Vant: a decimal keeps its point while it is typed (1.5 changed to 1.7 became 17).
  - `@hotshoe/request`: when the request made by `refreshToken` is itself unauthorized, the session ends instead of every request waiting forever.
  - `HsScrollBoard` survives losing its rows during a slide, and a realtime hub keeps retrying when `url()` or the connection's constructor throws.
  - codegen turns arrays of plain values into `multiSelect` fields instead of text inputs, and `@hotshoe/create` no longer reloads the page endlessly without a RuoYi token.

- Updated dependencies [39511de]
  - @hotshoe/utils@0.1.1
  - @hotshoe/core@0.1.1
  - @hotshoe/shared@0.1.1
  - @hotshoe/theme@0.1.1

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
- 1e7aeca: Adapter contract v4 (breaking for adapter authors): every adapter implements the `Button`
  primitive and declares `contract: 4`. With it, `@hotshoe/vue` adds page-level components that
  render on any adapter: `HsCrudPage` (query, table or mobile list, create/edit/detail dialogs,
  single and batch delete, export, import, all gated by the API and permissions) and
  `HsImportDialog`. `@hotshoe/adapter-ruoyi` adds `ruoyiImport` and `ruoyiImportTemplate`. New
  packages: `@hotshoe/create` scaffolds a project for Element Plus, Naive UI or Vant, and
  `@hotshoe/codegen` (`hotshoe-codegen`) generates the schema, API and page from an OpenAPI
  document. See ADR-0004.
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

- 76e1f13: **Breaking: adapter contract v6.** `ModalForm` takes `placement: 'dialog' | 'drawer'`; PC
  adapters render `drawer` as a drawer from the right edge, as wide as `width` and never wider
  than the window, with the same submit, cancel and naming behaviour (mobile adapters keep their
  bottom sheet). Adapters written for v5 are rejected by `createHotshoe` until upgraded.

  `HsCrudPage` takes `mode: 'modal' | 'drawer' | 'page'`: `drawer` edits and views in a drawer,
  `page` renders no dialogs and emits `create`, `edit` and `view` for the host to route to the new
  `HsCrudForm`, which loads a record from its key through `api.detail`, saves it through `create`
  or `update` and offers to reload when loading fails. `HsStatusSwitch` toggles a status in
  place: it confirms, shows the new value at once, saves it and goes back when saving fails. See
  ADR-0007.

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
- 9b98260: Query form toggle. `useQueryLayout` returns `hiddenCount`, the fields folded away while
  collapsed. On Vant the toggle reads "更多条件" with that count (`query.more` in `@hotshoe/core`),
  since a phone shows one field before it. Every adapter marks the toggle with `aria-expanded` and
  a chevron. Element Plus fields that fill their column are now border-box sized, so the date range
  editor no longer overflows by its padding.
- dfa047a: Renamed to hotshoe and published publicly on npm under the MIT license: packages are
  `@hotshoe/*` (the scaffold is `@hotshoe/create`, run as `pnpm create @hotshoe`; the code
  generator's command is `hotshoe-codegen`), components use the `Hs` prefix (`HsCrudPage`,
  `HsProTable`, ...), the plugin is `createHotshoe` / `useHotshoe` with the `Hotshoe`,
  `HotshoeContext` and `HotshoeOptions` types, CSS classes and variables use `hs-` / `--hs-`, and
  saved table settings use the `hotshoe:table:` storage key.
- 1d6a7fd: Fixes from a code review of contracts v5–v7.

  - `useTable` and `useList` take `updateRow(row, patch)`, and `HsCrudPage` gives its cell slots
    `update(patch)`: write a value saved in place (e.g. by `HsStatusSwitch`) back into the row, so
    edit dialogs no longer send the old value and reloads stay in step. `useList` also sorts
    (`defaultSort`, `sortParams`, `setSort`), so `HsCrudPage`'s `defaultSort` applies on mobile.
  - Sub tables: `remoteSelect` columns search with their row as the model, read-only cells load
    options of columns shown only in details, non-object rows (`null`) read as empty rows instead
    of breaking the form, and editing a cell revalidates only the rows that changed
    (`validate()` still checks every cell).
  - A `remoteSelect` forgets earlier results when a field it depends on changes.
  - `HsCrudForm` starts a fresh form when `readonly` or `schema` changes on the same instance.
  - Vant date, datetime and datetime range pickers widen their window to the value (no more
    clamping to ±10 years), pass `fieldProps.picker` to the date pickers and read date-times with
    a `T` or without seconds.
  - Naive text and password inputs put `fieldProps.autocomplete` on the native input.
  - Sorted headers get `aria-sort` for props with dots or other selector characters; the column
    helpers are shared as `pickColumns`, `columnClass` and `markSortedHeaders`.
  - Codegen shows generated password fields only while creating a record.

### Patch Changes

- Updated dependencies [1e7aeca]
- Updated dependencies [1e7aeca]
- Updated dependencies [1e7aeca]
- Updated dependencies [d758dee]
- Updated dependencies [76e1f13]
- Updated dependencies [76e1f13]
- Updated dependencies [2a3c59f]
- Updated dependencies [04de7f2]
- Updated dependencies [2a3c59f]
- Updated dependencies [9b98260]
- Updated dependencies [dfa047a]
- Updated dependencies [1d6a7fd]
- Updated dependencies [04de7f2]
  - @hotshoe/shared@0.1.0
  - @hotshoe/core@0.1.0
  - @hotshoe/utils@0.1.0
  - @hotshoe/theme@0.1.0
