---
'@hotshoe/shared': minor
'@hotshoe/core': minor
'@hotshoe/vue': minor
'@hotshoe/element-plus': minor
'@hotshoe/naive': minor
'@hotshoe/vant': minor
---

Adapter contract v2 (breaking for adapter authors): mobile adapters must implement `ProList`,
and every adapter declares `contract: 2`. Adds `useList`, `HsProList`, the `list` schema facet,
and the Vant composite components (form, query form, list, descriptions, bottom-sheet modal
form, provider). See ADR-0002.
