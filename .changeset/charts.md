---
'@hotshoe/utils': minor
'@hotshoe/theme': minor
'@hotshoe/core': minor
'@hotshoe/charts-core': minor
'@hotshoe/charts': minor
---

Charts. New packages `@hotshoe/charts-core` (metric definitions with `defineMetrics`,
`formatMetric`, growth and completion rates, ECharts option builders for trend, rank, pie,
sparkline and gauge charts, and `trendTable` / `rankTable` table twins) and `@hotshoe/charts`
(`HsChart`, `HsTrendChart`, `HsRankChart`, `HsMetricCard`, `HsChartPanel`, `useChartData`,
`provideChartTheme`, `registerCharts`; echarts is a peer dependency). `@hotshoe/theme` adds
`toEChartsTheme` and the validated `chartColors`; `@hotshoe/utils` adds `formatCompact`;
`@hotshoe/core` adds `chart.*` messages. `HsChartPanel` switches views with a chart/table
toggle and puts refresh, download and full screen on icon buttons; `HsMetricCard` shows the
change as a tinted badge, sets the unit smaller than the figure and labels its progress with the
target. The adapter contract is unchanged. See ADR-0005.
