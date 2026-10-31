---
'@hotshoe/shared': minor
'@hotshoe/core': minor
'@hotshoe/vue': minor
---

Findings from the store-ops example project. Schema fields take `parse`, the inverse of
`transform`, to read their value from a record when a form is filled from one (a photo URL into an
upload list, `beginTime`/`endTime` into a date range). `HsCrudPage` loads the full record through
the new `CrudApi.detail` before viewing or editing, shows the `detail` facet in its read-only
dialog as documented (it used the form facet), offers row selection to custom batch actions with
`selectable` and the `toolbar` slot's `selected` (also exposed on the instance), and passes
`actionsWidth` and `importOptions` through. Field options now load when a field is first read, so
forms that are never opened — an edit dialog a user lacks the permission for — no longer call
their option loaders.
