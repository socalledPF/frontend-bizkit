---
'@hotshoe/theme': minor
'@hotshoe/core': minor
'@hotshoe/charts-core': minor
'@hotshoe/charts': minor
'@hotshoe/screen': minor
---

Display screens. New package `@hotshoe/screen`: `HsScreen` (a scaling stage with fit, width,
height and stretch modes that raises chart resolution when scaled up), `HsScreenLayout`,
`HsScreenPanel`, `HsScreenHeader` (a framed title bar echoing the panel corners), panel frames (`corner`,
`notch`, `tab`, `bar`, `glow`, `double`, `line`, `plain`), realtime data with `useRealtime` and `createRealtimeHub` (polling, WebSocket
and SSE with backoff reconnects, heartbeats, staleness and pausing while hidden),
`HsRealtimeBadge`, `HsCountUp`, `HsScrollBoard`, `HsCarousel`, `HsClock`, `HsGauge` and
`HsGeoMap` with host-supplied GeoJSON, region labels and pulsing points such as stores with
new orders. `HsScreenLayout` has a full-width `top` row for KPI strips, `HsScrollBoard` takes
`cell-<key>` slots, and `HsCountUp` sets the unit smaller than the figure. `@hotshoe/theme` adds `screenTokens` and marks dark chart
themes with `darkMode`, fixing dark-ink labels outside marks on dark surfaces. `@hotshoe/charts`
adds `provideChartInit` and now passes `aria-label` to ECharts as the chart description, which
ECharts previously overwrote. `@hotshoe/charts-core` writes outside labels without a halo.
