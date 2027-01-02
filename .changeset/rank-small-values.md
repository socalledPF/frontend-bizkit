---
'@hotshoe/utils': patch
'@hotshoe/charts-core': patch
---

Rank charts no longer write small bars as zero. The labels share the unit of the largest bar, so 320 beside 48,210 read "0万". A value that would round to zero in the shared unit now keeps its own ("320"), also in `formatCompact` and `formatMetric` with `scaleBy`.
