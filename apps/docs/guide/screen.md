# 可视化大屏

`@bizkit/screen` 用于投到大屏、会议室墙面的独立页面：按设计稿尺寸开发，自动适配实际分辨率；内置布局与面板、实时数据连接，以及翻牌数字、滚动榜、轮播、仪表盘、地图等大屏组件。它建立在 [`@bizkit/charts`](./charts) 之上，**不使用任何 UI 适配器**，大屏页面不需要 Element Plus、Naive UI 或 Vant，也可以不安装 `createBizKit`。

```bash
pnpm add @bizkit/screen @bizkit/charts @bizkit/charts-core echarts
```

```ts
import '@bizkit/charts/style.css'
import '@bizkit/screen/style.css'
```

仓库里的 `apps/playground-screen` 是一个完整示例（`pnpm dev:screen`，默认 `http://localhost:4184`）。

## 缩放舞台

```vue
<BizScreen v-slot="{ fullscreen, toggleFullscreen }">
  <BizScreenLayout columns="448px minmax(0, 1fr) 448px" header="84px" top="128px">
    <template #header>…</template>
    <template #top>…</template>
    <template #left>…</template>
    <template #center>…</template>
    <template #right>…</template>
  </BizScreenLayout>
</BizScreen>
```

`BizScreen` 按设计稿尺寸（默认 1920×1080）渲染内容，再整体缩放到实际屏幕：

| `mode`        | 效果                                         |
| ------------- | -------------------------------------------- |
| `fit`（默认） | 等比缩放并居中，比例不同的屏幕两侧或上下留边 |
| `width`       | 宽度铺满，高度超出时纵向滚动                 |
| `height`      | 高度铺满，宽度超出时横向滚动                 |
| `stretch`     | 宽高分别铺满，内容会变形                     |

- 放大时（例如设计稿 1920×1080 投到 4K 屏）图表按缩放后的尺寸绘制，不会发虚。
- 默认使用暗色的 `screenTokens`，可以通过 `tokens` 换成自己的主题；舞台内的 `--bk-*` 变量和图表配色都跟随它。
- 插槽提供 `layout`（缩放比例与偏移）、`fullscreen` 和 `toggleFullscreen()`。

## 布局与面板

`BizScreenLayout` 是一个具名区域网格：`header`、`top`、`left`、`center`、`right`、`footer`。`top` 是标题栏下横跨三列的一行，适合放核心指标条；`columns` 设置三列宽度，`header`、`top`、`footer` 设置行高，未使用的插槽不占行。每个区域是纵向 flex 容器，放入多个面板时按 `grow` 分配高度。

`BizScreenHeader` 是大屏顶部的标题栏：居中的标题牌带斜肩、渐变底色和发光下划线，两侧的细线延伸到边缘，并以与面板四角相同的折角收尾，和下方面板的边框相互呼应。`#left`、`#right` 插槽放说明、时钟、连接状态等，`title-width` 设置标题牌宽度（默认 640）。边框按实际尺寸绘制，任何宽度下斜角都不变形。

```vue
<template #header>
  <BizScreenHeader title="智慧经营监控中心">
    <template #left>演示数据</template>
    <template #right><BizRealtimeBadge v-bind="status" /><BizClock /></template>
  </BizScreenHeader>
</template>
```

`BizScreenPanel` 提供标题、`#extra` 插槽（标题右侧）和 `variant` 边框样式。直接放在面板里的图表、地图和仪表盘会自动填满剩余空间，无需指定高度。

| `variant`        | 样式                                                      |
| ---------------- | --------------------------------------------------------- |
| `corner`（默认） | 细边框，四角加折角                                        |
| `notch`          | 四角切角，切角处高亮                                      |
| `tab`            | 标题居中放在顶边的梯形标题牌上，与 `BizScreenHeader` 呼应 |
| `bar`            | 渐变标题条，标题后带斜纹                                  |
| `glow`           | 内发光边框，四角小折角                                    |
| `double`         | 双线边框，四角加折角                                      |
| `line`           | 顶部一条高亮线                                            |
| `plain`          | 无背景、无边框                                            |

所有样式共用同一套视觉语言：主色细线、2px 主色高亮、与标题栏相同的梯形和斜纹。切角和标题牌按实际尺寸绘制，不会因面板宽高变化而拉伸。

## 实时数据

### 单个数据源

```ts
const orders = useRealtime<Order[]>({
  type: 'websocket', // 也可以是 'sse' 或 'poll'
  url: () => `wss://api.example.com/live?token=${getToken()}`, // 每次连接都会调用
  heartbeat: { interval: 20_000 }
})
// orders.data、orders.status、orders.stale、orders.updatedAt、orders.error、orders.reconnect()
```

| 数据源      | 配置                                                         |
| ----------- | ------------------------------------------------------------ |
| `poll`      | `request({ signal })`、`interval`（上一次结束后再等待）      |
| `websocket` | `url`、`protocols`、`parse`、`heartbeat`、`factory`          |
| `sse`       | `url`、`event`（默认 `message`）、`parse`、`withCredentials` |

- **断线重连**：按指数退避（默认 1 秒起、翻倍、最长 30 秒），连接成功后重置；`backoff` 可调整。
- **数据延迟**：设置 `staleAfter` 后，连接正常但超过这段时间没有新数据时 `stale` 为 `true`；轮询默认取 3 个周期。
- **页面隐藏时暂停**：断开连接，回到页面时立即重连（`pauseWhenHidden: false` 关闭）。
- 组件卸载时自动关闭连接，不会遗留定时器。

`parse` 默认按 JSON 解析文本消息，解析失败时保留原始数据；自定义 `parse` 抛错时记录到 `error`，连接不断开。

浏览器的 `EventSource` 和 `WebSocket` 不能设置 `Authorization` 头。需要登录态时把 token 放在 URL 上，并把 `url` 写成函数，每次（重新）连接都读取当前的 token：

```ts
const live = createRealtimeHub({
  type: 'sse',
  url: () => `/dev-api/screen/stream?token=${encodeURIComponent(getToken() ?? '')}`
})
```

### 多个组件共用一条连接

```ts
// live.ts：模块级，整个大屏共用
export const live = createRealtimeHub({ type: 'websocket', url: 'wss://api.example.com/live' })

// 面板组件里
const kpi = live.useTopic<Kpi>('kpi', { staleAfter: 6000 })
```

服务端推送 `{ topic, data }` 格式的消息（`route` 可自定义拆分方式）。第一个订阅者出现时建立连接，最后一个离开时断开；后订阅的组件会立即拿到该主题的最新一条数据。

`BizRealtimeBadge` 根据 `status`、`stale`、`updatedAt` 显示“实时 / 数据延迟 / 重连中 / 已暂停 / 已断开”和更新时间。

## 组件

| 组件             | 说明                                                                                                                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BizCountUp`     | 数值变化时从旧值滚动到新值，单位字号小于数字；`tiles` 把每位数字画在独立格子里。读屏软件直接读到最终值                                                                                                                          |
| `BizScrollBoard` | 滚动表格 / 排行榜：只渲染可见行，悬停或聚焦时暂停；`rank` 加排名列并突出前三名；`#cell-<key>` 插槽自定义单元格（收到 `row`、`index` 和格式化后的 `text`）                                                                       |
| `BizCarousel`    | 轮流显示子元素，例如在同一区域交替展示排行和占比；可点击圆点切换，悬停时暂停                                                                                                                                                    |
| `BizClock`       | 按秒对齐刷新的时钟，带星期                                                                                                                                                                                                      |
| `BizGauge`       | 仪表盘：颜色取指标的状态区间（`thresholds`），状态文字写在下方                                                                                                                                                                  |
| `BizGeoMap`      | 地图：按数值从浅到深着色并显示刻度；`labels` 在区域上写名称和数值（没有数值的区域只写名称）；`points` 在区域上标出闪烁的点（如刚成交的门店，减少动态效果时不闪烁）；`drill-down` 点击区域进入下一级，`v-model:map` 跟随当前地图 |

动画都尊重系统的“减少动态效果”设置。指标格式与 [图表](./charts#指标定义) 共用 `defineMetrics`。

## 地图数据

地图的 GeoJSON **不随包发布**。一是体积；二是在国内公开展示的地图需要符合审图号要求，数据来源应由项目方负责。由宿主提供加载函数：

```ts
import { setGeoJsonLoader } from '@bizkit/screen'

setGeoJsonLoader(async (name) => {
  const response = await fetch(`/maps/${encodeURIComponent(name)}.json`)
  return response.ok ? response.json() : undefined // undefined 表示没有更下一级
})
```

```vue
<BizGeoMap
  v-model:map="map"
  :data="regionSales"
  :metric="metrics.revenue"
  :points="stores"
  labels
  drill-down
/>
```

`points` 的坐标与 GeoJSON 相同（通常是经纬度），例如 `{ name: '旗舰店', coord: [120.2, 30.3] }`；下钻后只传入当前区域内的点即可。

每张地图只加载一次；加载失败时显示“地图数据加载失败”，之后再次请求时会重试。区域名称要与 GeoJSON 中 `properties.name` 一致。

## 长时间运行

大屏通常连续运行数天，`pnpm test:soak` 以每 100 毫秒一次的推送运行示例大屏（夜间任务运行 30 分钟，`SOAK_MINUTES` 可调），检查回收后的内存增长、DOM 节点数和 canvas 数量保持平稳。
