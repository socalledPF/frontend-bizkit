---
'@hotshoe/vue': minor
'@hotshoe/core': minor
---

- `HsCrudPage` accepts `rowActions`: `(row, action) => boolean` decides which of its built-in actions (`view`, `update`, `remove`) a row offers, e.g. only viewing for the super administrator. Batch delete names a ticked row that cannot be deleted instead of sending the request.
- `CrudPageInstance` types what a `ref` on `HsCrudPage` gives access to.
