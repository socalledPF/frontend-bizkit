# 从 frontend-kit 迁移

frontend-kit 冻结新功能、只修缺陷。业务项目可以**按页面逐步迁移**：两个库能在同一个项目里共存，不需要一次性替换。

## 主要区别

|                        | frontend-kit                                                | bizkit                                                           |
| ---------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------- |
| UI 库                  | Element Plus（Vue 3）、Element UI（Vue 2）                  | Element Plus、Naive UI、Vant 4，只支持 Vue 3                     |
| 组件写法               | props 驱动：`data`、`columns`、`page`、`total` 由页面维护   | 控制器驱动：`useForm`、`useTable` 管理状态，组件只渲染           |
| 列、查询条件、表单字段 | 分别配置                                                    | 一份 schema，通过 `query` / `table` / `form` / `detail` 分面区分 |
| 校验                   | Element Plus 的 `rules`                                     | schema 的 `rules`，由内核执行，三端一致                          |
| 注册                   | `app.use(Vue3ElementPlusBusiness, options)`，全局单例上下文 | `app.use(createBizKit({ adapter, ... }))`，每个应用一个实例      |

由于写法从 props 驱动变成了控制器驱动，组件不能机械替换，所以没有提供 codemod。标准的增删改查页面最快的迁移方式是直接用 [`bizkit-codegen`](./tooling#bizkit-codegen) 重新生成，或改写为 [`BizCrudPage`](./crud-page)。

## 包

| frontend-kit                          | bizkit                                         |
| ------------------------------------- | ---------------------------------------------- |
| `@amusite/shared`、`utils`、`request` | `@bizkit/shared`、`utils`、`request`           |
| `@amusite/business-core`              | 类型在 `@bizkit/shared`，逻辑在 `@bizkit/core` |
| `@amusite/vue-core`                   | `@bizkit/vue`                                  |
| `@amusite/vue3-element-plus-business` | `@bizkit/vue` + `@bizkit/element-plus`         |
| `@amusite/ruoyi-adapter`              | `@bizkit/adapter-ruoyi`                        |
| `@amusite/styles`                     | `@bizkit/theme`                                |
| `create-amusite-admin`                | `create-bizkit`                                |
| `@amusite/vue2-element-business`      | 不迁移（bizkit 不支持 Vue 2）                  |
| `@amusite/charts-core`                | `@bizkit/charts-core`                          |
| `@amusite/vue3-echarts-business`      | `@bizkit/charts`                               |

## 注册

```ts
// 之前
app.use(Vue3ElementPlusBusiness, {
  permission: createRuoyiPermissionProvider({ ... }),
  download,
  notifyError
})

// 之后
app.use(
  createBizKit({
    adapter: elementPlusAdapter(),
    dict: ruoyiDictLoader(request),
    upload: ruoyiUploader(request),
    permission: ruoyiPermission({
      permissions: () => useUserStore().permissions,
      roles: () => useUserStore().roles
    })
  })
)
```

共存期间两个插件都安装。两者都会注册 `v-permission` 指令，后安装的会覆盖先安装的；给旧插件传 `registerPermissionDirective: false`，让指令统一由 bizkit 提供。两边的组件名不冲突（旧库为 `QueryForm` / `XQueryForm`，新库为 `BizQueryForm`）。

## 组件

| frontend-kit                                                      | bizkit                                                                                    |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `QueryForm`（`fields`、`@query`）                                 | `BizQueryForm`（`:form="useForm({ schema, view: 'query' })"`、`@search`）                 |
| `ProTable`（`data`、`columns`、`page`、`total`）                  | `BizProTable`（`:table="useTable(...)"`、`:schema`），分页内置                            |
| `Pagination`                                                      | 内置于 `BizProTable`（`pagination`、`page-sizes`）                                        |
| `FormDialog`（`model`、`rules`、`submit`）                        | `BizModalForm`（`v-model:open`、`:form`、`:submit`），规则写在 schema                     |
| `DrawerForm`                                                      | `BizModalForm` 的 `placement="drawer"`；整页的增删改查用 `BizCrudPage` 的 `mode="drawer"` |
| `Descriptions`                                                    | `BizDescriptions`                                                                         |
| `Permission`、`v-permission`                                      | `BizPermission`、`v-permission`：`permission`、`roles`、`match` 与 `.all` 修饰符含义相同  |
| `Upload`                                                          | schema 字段 `valueType: 'upload'`，上传方法由 `createBizKit({ upload })` 提供             |
| `ImportDialog`（`request`、`templateDownload`、`updateExisting`） | `BizImportDialog`（`request(file, { updateSupport })`、`template`）                       |
| `ExportButton`                                                    | `useDownload` + `BizButton`，或 `BizCrudPage` 的导出                                      |
| `DictSelect`                                                      | schema 字段 `valueType: 'select', dict: '...'`                                            |
| `DictTag`                                                         | 表格、详情、卡片里带 `tone` 的选项自动显示为标签                                          |
| `AsyncButton`                                                     | `BizButton` 的 `loading`                                                                  |
| `TableToolbar`                                                    | `BizTableToolbar` + `useTableSettings`（刷新、密度、列设置，可记住设置）                  |
| `RemoteSelect`                                                    | schema 字段 `valueType: 'remoteSelect'` 与 `remote: { search, resolve }`                  |
| `StatusSwitch`                                                    | `BizStatusSwitch`（确认、乐观更新、失败回滚）                                             |
| `EditableTable`                                                   | schema 字段 `valueType: 'subTable'` 与 `columns`（逐格校验、增删行、只读详情）            |
| `FilePreview`、`Loading`                                          | 暂无对应，继续使用旧组件，见[路线图](./roadmap)                                           |

## 组合函数

| frontend-kit                                                | bizkit                                                                                 |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `useTable({ request, initialQuery, defaultPageSize })`      | `useTable({ request, params: () => query.getPayload({ omitEmpty: true }), pageSize })` |
| `fieldMap`、`responseAdapter`、`keepDataOnError`、`onError` | 同名选项，含义相同                                                                     |
| `transformParams`                                           | 字段级 `transform`（如 `ruoyiDateRange()`），或在 `params` 里自行处理                  |
| `cancelPrevious`                                            | 始终开启：新请求会中止上一个                                                           |
| `useCrudPage`                                               | `BizCrudPage`，或 `useForm` + `useTable` 自己组合                                      |
| `useDict`                                                   | schema 的 `dict`，由 `createBizKit({ dict })` 加载并缓存                               |
| `useModal`                                                  | 一个 `ref` 加 `v-model:open`                                                           |
| `useSelection`                                              | `BizProTable` 的 `selection` 与 `selection-change`                                     |
| `useAsyncAction`                                            | 下载用 `useDownload`；其余用组件的 `loading` 状态                                      |

## RuoYi 适配

| `@amusite/ruoyi-adapter`        | `@bizkit/adapter-ruoyi`                       |
| ------------------------------- | --------------------------------------------- |
| `createRuoyiRequestAdapter`     | `ruoyiRequestAdapter`                         |
| `adaptRuoyiPage`                | 不需要：`useTable` 默认识别 `{ rows, total }` |
| `createRuoyiDictLoader`         | `ruoyiDictLoader`                             |
| `createRuoyiUploadRequest`      | `ruoyiUploader`                               |
| `createRuoyiImportRequest`      | `ruoyiImport`（另有 `ruoyiImportTemplate`）   |
| `createRuoyiExportRequest`      | `ruoyiExport`                                 |
| `createRuoyiPermissionProvider` | `ruoyiPermission`                             |

## 图表

| frontend-kit                                        | bizkit                                                                      |
| --------------------------------------------------- | --------------------------------------------------------------------------- |
| `Chart`                                             | `BizChart`                                                                  |
| `TrendChart`（`series[].yAxisIndex` 双轴）          | `BizTrendChart`：只有一根数值轴，量纲不同的指标拆成两张图                   |
| `RankChart`                                         | `BizRankChart`                                                              |
| `MetricCard`（`prefix`、`unit`、`precision`）       | `BizMetricCard`：格式改由 `defineMetrics` 的指标定义提供                    |
| `ChartPanel`                                        | `BizChartPanel`：表格视图需要传入 `table`（`trendTable` / `rankTable`）     |
| `useChartRequest`（`pollingInterval`、`transform`） | `useChartData`（`polling`；返回值是响应式对象，转换写在 `request` 里）      |
| `formatChartValue`、`formatCompactNumber`           | `formatMetric`、`@bizkit/utils` 的 `formatCompact`                          |
| `calculateGrowthRate`、`calculateCompletionRate`    | `growthRate`、`completionRate`：返回**比例**（0.125），不再是百分数（12.5） |
| `topNWithOthers`                                    | 同名；传入 `othersLabel` 时才合并其余项                                     |

不安装 kit 也能使用图表组件；`BizChartPanel` 的按钮和表格视图由当前适配器渲染，需要 `createBizKit`。详见[图表](./charts)。

## 建议步骤

1. 安装 `@bizkit/vue`、`@bizkit/element-plus`、`@bizkit/adapter-ruoyi`，与旧库一起注册（旧插件关闭 `registerPermissionDirective`）。
2. 新页面一律用 bizkit；标准增删改查页面用 `bizkit-codegen` 生成后再调整。
3. 旧页面在需要改动时顺带迁移，先迁标准列表页，再迁表单页，最后迁使用暂无对应组件的页面。
4. `grep -r "@amusite/" src` 没有结果后，卸载旧库。
