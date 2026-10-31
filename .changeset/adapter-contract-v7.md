---
'@hotshoe/shared': minor
'@hotshoe/core': minor
'@hotshoe/vue': minor
'@hotshoe/element-plus': minor
'@hotshoe/naive': minor
'@hotshoe/vant': minor
---

**Breaking: adapter contract v7.** Adapters implement the builtin value type `subTable` — rows
of a detail table, e.g. an order's items, edited as a table on PC and as cards on mobile — which
takes the new field props `columns` (the row fields) and `errors` (cell errors keyed
`<row>.<prop>`), and `Descriptions` shows a `subTable` read-only across the whole row. Adapters
written for v6 are rejected by `createHotshoe` until upgraded.

Schemas describe a row with `columns`; each row gets its defaults and `parse`, drops its hidden
cells and applies `transform` on submit, and every visible cell is validated with its row as the
model (`validateRows`). `useForm` keeps cell errors under the field as `items.0.price` and hands
them to the control; `useSubTable` drives the controls (rows with stable keys, cell bindings,
add, remove and update as new arrays, `minRows` / `maxRows`). See ADR-0008.
