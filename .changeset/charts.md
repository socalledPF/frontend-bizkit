---
'@bizkit/utils': minor
'@bizkit/theme': minor
'@bizkit/core': minor
'@bizkit/charts-core': minor
'@bizkit/charts': minor
---

Charts. New packages `@bizkit/charts-core` (metric definitions with `defineMetrics`,
`formatMetric`, growth and completion rates, ECharts option builders for trend, rank, pie,
sparkline and gauge charts, and `trendTable` / `rankTable` table twins) and `@bizkit/charts`
(`BizChart`, `BizTrendChart`, `BizRankChart`, `BizMetricCard`, `BizChartPanel`, `useChartData`,
`provideChartTheme`, `registerCharts`; echarts is a peer dependency). `@bizkit/theme` adds
`toEChartsTheme` and the validated `chartColors`; `@bizkit/utils` adds `formatCompact`;
`@bizkit/core` adds `chart.*` messages. The adapter contract is unchanged. See ADR-0005.
