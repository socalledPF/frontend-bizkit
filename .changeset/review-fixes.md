---
'@bizkit/core': patch
'@bizkit/vue': minor
'@bizkit/element-plus': patch
'@bizkit/naive': patch
'@bizkit/vant': patch
'@bizkit/codegen': patch
---

Fixes from a code review of contracts v5–v7.

- `useTable` and `useList` take `updateRow(row, patch)`, and `BizCrudPage` gives its cell slots
  `update(patch)`: write a value saved in place (e.g. by `BizStatusSwitch`) back into the row, so
  edit dialogs no longer send the old value and reloads stay in step. `useList` also sorts
  (`defaultSort`, `sortParams`, `setSort`), so `BizCrudPage`'s `defaultSort` applies on mobile.
- Sub tables: `remoteSelect` columns search with their row as the model, read-only cells load
  options of columns shown only in details, non-object rows (`null`) read as empty rows instead
  of breaking the form, and editing a cell revalidates only the rows that changed
  (`validate()` still checks every cell).
- A `remoteSelect` forgets earlier results when a field it depends on changes.
- `BizCrudForm` starts a fresh form when `readonly` or `schema` changes on the same instance.
- Vant date, datetime and datetime range pickers widen their window to the value (no more
  clamping to ±10 years), pass `fieldProps.picker` to the date pickers and read date-times with
  a `T` or without seconds.
- Naive text and password inputs put `fieldProps.autocomplete` on the native input.
- Sorted headers get `aria-sort` for props with dots or other selector characters; the column
  helpers are shared as `pickColumns`, `columnClass` and `markSortedHeaders`.
- Codegen shows generated password fields only while creating a record.
