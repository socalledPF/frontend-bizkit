---
'@hotshoe/core': minor
'@hotshoe/vue': minor
'@hotshoe/vant': minor
'@hotshoe/element-plus': patch
'@hotshoe/naive': patch
---

Query form toggle. `useQueryLayout` returns `hiddenCount`, the fields folded away while
collapsed. On Vant the toggle reads "更多条件" with that count (`query.more` in `@hotshoe/core`),
since a phone shows one field before it. Every adapter marks the toggle with `aria-expanded` and
a chevron. Element Plus fields that fill their column are now border-box sized, so the date range
editor no longer overflows by its padding.
