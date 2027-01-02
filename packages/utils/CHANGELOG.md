# @hotshoe/utils

## 0.2.2

## 0.2.1

### Patch Changes

- a978f4f: Rank charts no longer write small bars as zero. The labels share the unit of the largest bar, so 320 beside 48,210 read "0万". A value that would round to zero in the shared unit now keeps its own ("320"), also in `formatCompact` and `formatMetric` with `scaleBy`.

## 0.2.0

## 0.1.2

## 0.1.1

### Patch Changes

- 39511de: Fix the issues found in the November and December code reviews:

  - `useForm().submit` sets `submitting` before validating, so a second click while an async rule runs no longer submits twice (`HsModalForm` and `HsCrudForm` created the record twice).
  - `buildPayload` merges the objects that several transforms write into, so two `ruoyiDateRange` fields both keep their keys in `params`; codegen gives each queried date range its own keys (`params[beginCreateTime]` and so on) when a schema has more than one. A transform may also return nothing.
  - `@hotshoe/request` settles a request that was retried after an HTTP 401, keeping `onRequest` and `onSettled` balanced.
  - `HsCrudForm` compares `record` by value, so `:record="{ userId: id }"` no longer reloads the record and resets the form when the parent re-renders.
  - `useList` keeps loading full pages when the backend sends no total. The list ends at a page that is not full, or when the backend ignores paging and sends the same rows again.
  - `formatDate` reads `YYYY-MM-DD` as that day in the local timezone (it was the previous day west of UTC).
  - `formatMoney`, `formatPercent` and `formatCompact` drop the sign of values that round to zero, and `formatCompact` moves to the next unit when rounding reaches it (`1亿`, not `10,000万`; `1K`, not `1,000`).
  - `createRealtimeHub().close()` keeps the hub closed when the page becomes visible again, and a widget subscribing after `close()` connects it again.
  - `useForm().submit` sends the values as they were when it was called, and nothing when the form was reset while an async rule ran; it could save another record. `form.generation` counts the resets.
  - An upload still running when the form moves on to another record no longer ends up in that record.
  - A save that finishes after its dialog was closed no longer closes the dialog opened since, and `HsCrudPage` reports it as what it was (created or updated). Adapters share this through `useModalForm`.
  - Options that depend on another field are cleared while they reload, so a failed request no longer leaves those of the previous choice.
  - `updateRow` and `patchRow` also find child rows of tree data; `useTable` accepts `childrenKey`.
  - Element Plus: clearing a `select` emits `null`, not `undefined`, which never reached the backend.
  - Vant: a decimal keeps its point while it is typed (1.5 changed to 1.7 became 17).
  - `@hotshoe/request`: when the request made by `refreshToken` is itself unauthorized, the session ends instead of every request waiting forever.
  - `HsScrollBoard` survives losing its rows during a slide, and a realtime hub keeps retrying when `url()` or the connection's constructor throws.
  - codegen turns arrays of plain values into `multiSelect` fields instead of text inputs, and `@hotshoe/create` no longer reloads the page endlessly without a RuoYi token.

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
