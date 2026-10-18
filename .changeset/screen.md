---
'@bizkit/theme': minor
'@bizkit/core': minor
'@bizkit/charts-core': minor
'@bizkit/charts': minor
'@bizkit/screen': minor
---

Display screens. New package `@bizkit/screen`: `BizScreen` (a scaling stage with fit, width,
height and stretch modes that raises chart resolution when scaled up), `BizScreenLayout`,
`BizScreenPanel`, `BizScreenHeader` (a framed title bar echoing the panel corners), panel frames (`corner`,
`notch`, `tab`, `bar`, `glow`, `double`, `line`, `plain`), realtime data with `useRealtime` and `createRealtimeHub` (polling, WebSocket
and SSE with backoff reconnects, heartbeats, staleness and pausing while hidden),
`BizRealtimeBadge`, `BizCountUp`, `BizScrollBoard`, `BizCarousel`, `BizClock`, `BizGauge` and
`BizGeoMap` with host-supplied GeoJSON, region labels and pulsing points such as stores with
new orders. `BizScreenLayout` has a full-width `top` row for KPI strips, `BizScrollBoard` takes
`cell-<key>` slots, and `BizCountUp` sets the unit smaller than the figure. `@bizkit/theme` adds `screenTokens` and marks dark chart
themes with `darkMode`, fixing dark-ink labels outside marks on dark surfaces. `@bizkit/charts`
adds `provideChartInit` and now passes `aria-label` to ECharts as the chart description, which
ECharts previously overwrote. `@bizkit/charts-core` writes outside labels without a halo.
