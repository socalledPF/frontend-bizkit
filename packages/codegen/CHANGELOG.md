# @hotshoe/codegen

## 0.1.2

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

## 0.1.0

### Minor Changes

- 1e7aeca: Adapter contract v4 (breaking for adapter authors): every adapter implements the `Button`
  primitive and declares `contract: 4`. With it, `@hotshoe/vue` adds page-level components that
  render on any adapter: `HsCrudPage` (query, table or mobile list, create/edit/detail dialogs,
  single and batch delete, export, import, all gated by the API and permissions) and
  `HsImportDialog`. `@hotshoe/adapter-ruoyi` adds `ruoyiImport` and `ruoyiImportTemplate`. New
  packages: `@hotshoe/create` scaffolds a project for Element Plus, Naive UI or Vant, and
  `@hotshoe/codegen` (`hotshoe-codegen`) generates the schema, API and page from an OpenAPI
  document. See ADR-0004.
- d758dee: Properties with `format: password` generate a `password` field, left out of the table and the
  details.
- 2a3c59f: Codegen output fits real RuoYi documents better: a schema's own properties come before inherited
  ones (`createTime` and `remark` from `BaseEntity` no longer lead the table), read-only properties
  without a description (RuoYi's `admin`) are skipped, records are named by a required `*Name`
  field, generated code uses single quotes, and when the document lists `paths` only the operations
  that exist are generated, with their permission codes.
- dfa047a: Renamed to hotshoe and published publicly on npm under the MIT license: packages are
  `@hotshoe/*` (the scaffold is `@hotshoe/create`, run as `pnpm create @hotshoe`; the code
  generator's command is `hotshoe-codegen`), components use the `Hs` prefix (`HsCrudPage`,
  `HsProTable`, ...), the plugin is `createHotshoe` / `useHotshoe` with the `Hotshoe`,
  `HotshoeContext` and `HotshoeOptions` types, CSS classes and variables use `hs-` / `--hs-`, and
  saved table settings use the `hotshoe:table:` storage key.

### Patch Changes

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
