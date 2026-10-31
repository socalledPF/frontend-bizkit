# @hotshoe/codegen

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
