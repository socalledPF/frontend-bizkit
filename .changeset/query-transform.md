---
'@hotshoe/shared': minor
'@hotshoe/core': minor
---

`query` accepts its own `transform`. A field's `transform` also applies to the edit form, so an editable date searched with `ruoyiDateRange()` lost its value when the form was saved; write `query: { valueType: 'dateRange', transform: ruoyiDateRange('beginValidUntil', 'endValidUntil') }` instead.
