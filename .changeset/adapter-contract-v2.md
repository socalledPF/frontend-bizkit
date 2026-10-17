---
'@bizkit/shared': minor
'@bizkit/core': minor
'@bizkit/vue': minor
'@bizkit/element-plus': minor
'@bizkit/naive': minor
'@bizkit/vant': minor
---

Adapter contract v2 (breaking for adapter authors): mobile adapters must implement `ProList`,
and every adapter declares `contract: 2`. Adds `useList`, `BizProList`, the `list` schema facet,
and the Vant composite components (form, query form, list, descriptions, bottom-sheet modal
form, provider). See ADR-0002.
