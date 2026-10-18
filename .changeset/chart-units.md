---
'@bizkit/utils': minor
'@bizkit/charts-core': minor
'@bizkit/screen': patch
---

Rank chart labels share one unit picked by the largest bar (`formatCompact` and `formatMetric`
take `scaleBy`), so an "Others" total past 10,000 no longer leaves the rest written in full. Trend
charts of whole counts keep their axis ticks at least 1 apart. `BizGeoMap` labels regions without a
value by name only.
