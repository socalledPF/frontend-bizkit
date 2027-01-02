# @hotshoe/charts-core

## 0.2.2

### Patch Changes

- @hotshoe/shared@0.2.2
- @hotshoe/utils@0.2.2

## 0.2.1

### Patch Changes

- a978f4f: Rank charts no longer write small bars as zero. The labels share the unit of the largest bar, so 320 beside 48,210 read "0万". A value that would round to zero in the shared unit now keeps its own ("320"), also in `formatCompact` and `formatMetric` with `scaleBy`.
- Updated dependencies [a978f4f]
  - @hotshoe/utils@0.2.1
  - @hotshoe/shared@0.2.1

## 0.2.0

### Patch Changes

- Updated dependencies [65f4d7a]
- Updated dependencies [a50ebe9]
  - @hotshoe/shared@0.2.0
  - @hotshoe/utils@0.2.0

## 0.1.2

### Patch Changes

- @hotshoe/shared@0.1.2
- @hotshoe/utils@0.1.2

## 0.1.1

### Patch Changes

- Updated dependencies [39511de]
  - @hotshoe/utils@0.1.1
  - @hotshoe/shared@0.1.1

## 0.1.0

### Minor Changes

- 2a3c59f: Rank chart labels share one unit picked by the largest bar (`formatCompact` and `formatMetric`
  take `scaleBy`), so an "Others" total past 10,000 no longer leaves the rest written in full. Trend
  charts of whole counts keep their axis ticks at least 1 apart. `HsGeoMap` labels regions without a
  value by name only.
- 04de7f2: Charts. New packages `@hotshoe/charts-core` (metric definitions with `defineMetrics`,
  `formatMetric`, growth and completion rates, ECharts option builders for trend, rank, pie,
  sparkline and gauge charts, and `trendTable` / `rankTable` table twins) and `@hotshoe/charts`
  (`HsChart`, `HsTrendChart`, `HsRankChart`, `HsMetricCard`, `HsChartPanel`, `useChartData`,
  `provideChartTheme`, `registerCharts`; echarts is a peer dependency). `@hotshoe/theme` adds
  `toEChartsTheme` and the validated `chartColors`; `@hotshoe/utils` adds `formatCompact`;
  `@hotshoe/core` adds `chart.*` messages. `HsChartPanel` switches views with a chart/table
  toggle and puts refresh, download and full screen on icon buttons; `HsMetricCard` shows the
  change as a tinted badge, sets the unit smaller than the figure and labels its progress with the
  target. The adapter contract is unchanged. See ADR-0005.
- dfa047a: Renamed to hotshoe and published publicly on npm under the MIT license: packages are
  `@hotshoe/*` (the scaffold is `@hotshoe/create`, run as `pnpm create @hotshoe`; the code
  generator's command is `hotshoe-codegen`), components use the `Hs` prefix (`HsCrudPage`,
  `HsProTable`, ...), the plugin is `createHotshoe` / `useHotshoe` with the `Hotshoe`,
  `HotshoeContext` and `HotshoeOptions` types, CSS classes and variables use `hs-` / `--hs-`, and
  saved table settings use the `hotshoe:table:` storage key.
- 04de7f2: Display screens. New package `@hotshoe/screen`: `HsScreen` (a scaling stage with fit, width,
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

### Patch Changes

- Updated dependencies [1e7aeca]
- Updated dependencies [1e7aeca]
- Updated dependencies [d758dee]
- Updated dependencies [76e1f13]
- Updated dependencies [2a3c59f]
- Updated dependencies [04de7f2]
- Updated dependencies [2a3c59f]
- Updated dependencies [dfa047a]
  - @hotshoe/shared@0.1.0
  - @hotshoe/utils@0.1.0
