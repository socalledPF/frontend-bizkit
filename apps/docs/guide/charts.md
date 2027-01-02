# 图表

`@hotshoe/charts` 提供后台统计页常用的图表组件：指标卡、趋势图、排行图、图表面板，以及直接渲染任意 ECharts option 的 `HsChart`。图表本身不经过 UI 适配器，所以在 Element Plus、Naive UI、Vant 上表现一致；只有面板的表格视图使用当前适配器的组件。

```bash
pnpm add @hotshoe/charts @hotshoe/charts-core echarts
```

```ts
import '@hotshoe/charts/style.css'
```

`echarts` 是 peer 依赖（`^6.0.0`）。`@hotshoe/charts-core` 是不依赖 Vue 的部分：指标定义、格式化和 option 构建函数。

## 指标定义

先用 `defineMetrics` 声明每个指标怎么显示、怎么判断好坏。指标卡、坐标轴、tooltip、表格视图都读同一份定义，口径不会各写各的。

```ts
import { defineMetrics } from '@hotshoe/charts-core'

export const metrics = defineMetrics({
  revenue: { label: '销售额', format: 'money', prefix: '¥' },
  orders: { label: '订单量', unit: '单' },
  refundRate: {
    label: '退款率',
    format: 'percent', // 值是比例：0.062 显示为 6.2%
    positiveIsGood: false, // 上升是坏消息，显示为红色
    thresholds: [{ from: 0.05, tone: 'danger', label: '偏高' }]
  }
})
```

| 字段             | 说明                                                                          |
| ---------------- | ----------------------------------------------------------------------------- |
| `format`         | `number`（默认）、`money`、`percent`                                          |
| `prefix`、`unit` | 写在数字前后，例如 `¥`、`单`                                                  |
| `precision`      | 小数位；金额默认 2，百分比和缩写默认 1，其余 0                                |
| `compact`        | 默认 `true`：一万起缩写为 `1.3万`（英文为 `12.9K`），坐标轴从第一个单位起缩写 |
| `positiveIsGood` | 默认 `true`；决定变化量显示为成功色还是危险色                                 |
| `thresholds`     | 状态区间；带 `label` 时在数值旁显示文字，状态不只靠颜色表达                   |

`formatMetric(metric, value)`、`growthRate(current, previous)`、`completionRate(value, target)`、`formatDelta(rate)` 也可以单独使用。变化率和完成率都以**比例**表示（`0.125` 即 12.5%）。

## 组件

### HsMetricCard

```vue
<HsMetricCard
  :metric="metrics.revenue"
  :value="348000"
  :previous="306000"
  period="较上周"
  :target="360000"
  :trend="[42000, 51000, 47000]"
/>
```

显示数值（单位字号小于数字）、带符号的变化量徽标（▲/▼ 加读屏文字“上升/下降”，颜色按指标的好坏取成功或危险色）、带目标值的完成率进度条和迷你趋势线；指标阈值的状态（如“偏高”）以带图标的标签显示在标题旁。重新加载时保留旧数值并降低透明度，不会闪成占位块。

### HsTrendChart

```vue
<HsTrendChart
  :data="rows"
  dimension="day"
  :series="[{ key: 'newVisitors', area: true }, { key: 'returningVisitors' }]"
  :metrics="metrics"
  :loading="stats.loading"
/>
```

- 只有一根数值轴。量纲不同的两个指标请画成两张图，不提供双轴：双轴的对齐方式是任意的，会制造并不存在的相关性。
- 系列都是整数计数（`number` 格式、精度为 0，如订单数）时，坐标轴刻度间隔至少为 1，数值很小时也不会出现“0、1、1、2、2”。
- 两条及以上系列显示图例；不超过 4 条折线时在线尾直接标注最新值。
- 系列共用单位时，单位写在坐标轴名上，刻度不再重复。
- `type: 'bar'` 画柱状，`stack` 堆叠；超过 30 个点时出现缩放条（`zoom-from` 可调）。

### HsRankChart

横向条形图，从大到小排列，数值标在条形末端。默认取前 10 名，其余合并为“其他”（`others` 关闭合并）；高度按条数自动计算。所有标签按最大的一条决定单位：只要有一条达到 1 万，其余也写成“万”，不会出现“¥9,139.00”和“¥1.3万”混排；只有换算后会变成 0 的小数值保留原样，如“320次”。精确数值在 tooltip 和表格视图里。

### HsChart

任意 ECharts option，包括 `@hotshoe/charts-core` 的 `createPieOption`、`createGaugeOption`，或手写的 option：

```vue
<HsChart :option="option" :height="300" aria-label="渠道订单占比环形图" />
```

| Prop                        | 说明                                                        |
| --------------------------- | ----------------------------------------------------------- |
| `option`                    | 传新对象（例如来自 `computed`）即更新；不追踪对象内部的修改 |
| `height`                    | 数字为像素，需包含坐标轴文字的高度                          |
| `loading`、`empty`、`error` | 首次加载显示文字，之后的重新加载只把图表变淡                |
| `aria-label`                | 图表的无障碍名称，描述它展示的内容                          |
| `lazy`                      | 默认 `true`：滚动到可见区域才创建实例                       |
| `not-merge`                 | 删除系列时使用，替换而不是合并 option                       |

默认只注册折线、柱状、饼图和常用组件。其他类型先注册：

```ts
import { GaugeChart } from 'echarts/charts'
import { registerCharts } from '@hotshoe/charts'

registerCharts(GaugeChart)
```

### HsChartPanel

图表的外框：标题、说明、更新时间，“图表 / 表格”切换，以及刷新、下载图片、全屏三个图标按钮（带 `aria-label` 和悬停提示，触屏上自动放大点击区域）。表格视图由当前适配器渲染（PC 端为表格，移动端为卡片列表），因此需要先安装 `createHotshoe`。

```vue
<HsChartPanel
  title="访客趋势"
  :table="trendTable(config, '日期')"
  refreshable
  :loading="stats.loading"
  :updated-at="stats.updatedAt"
  @refresh="stats.refresh()"
>
  <HsTrendChart v-bind="config" />
</HsChartPanel>
```

每张图表都应提供表格视图：它是读屏、打印和色觉障碍用户读取数值的方式，也是浅色主题下几种低对比度系列颜色的补偿。`trendTable` 与 `rankTable`（来自 `@hotshoe/charts-core`）把图表数据转成 `{ schema, rows }`，数值完整书写、不缩写。

## 加载数据

`useChartData` 与 `useTable` 的用法一致：新请求会中止进行中的请求，失败不抛错（结果在 `error`），重新加载时保留上一份数据。

```ts
const period = ref<'7d' | '30d'>('7d')
const stats = useChartData({
  request: (params, { signal }) => request.get('/stats/overview', { params, signal }),
  params: () => ({ period: period.value }), // 变化时自动重新加载
  polling: 60_000 // 页面隐藏时暂停，回到页面立即补一次
})
// stats.data、stats.loading、stats.error、stats.updatedAt、stats.refresh()
```

`stats.cancel()` 中止进行中的请求并停止轮询，切换标签页回来也不会恢复；调用 `stats.refresh()` 或 `params` 变化时重新开始。

## 主题

图表颜色由主题 token 生成（`toEChartsTheme`）：系列颜色、文字、网格、tooltip 都随 `createHotshoe({ theme })` 变化，暗色 token 会自动换成为暗色背景挑选的系列颜色。局部覆盖用 `provideChartTheme`，它接受 ref，主题切换时图表会重建：

```ts
import { darkTokens } from '@hotshoe/theme'
provideChartTheme(darkTokens)
```

默认的 8 个系列颜色按顺序分配，并在浅色、暗色背景上都通过了色觉障碍区分度检查；请按顺序使用，不要循环。超过 8 个系列时合并为“其他”或拆成多张小图。

## 不安装 kit 也能用

`HsChart`、`HsTrendChart`、`HsRankChart`、`HsMetricCard` 不依赖 `createHotshoe`，此时使用中文文案和浅色主题。独立的大屏页面可以只用这些组件；`HsChartPanel` 需要 kit。
