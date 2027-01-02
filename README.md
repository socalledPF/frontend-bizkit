# frontend-business-kit（hotshoe）

企业级 Vue 3 业务组件库：一份 schema 驱动查询、表格（列表）、表单、详情，业务逻辑只写一次，
在 Element Plus、Naive UI（PC）和 Vant 4（移动端）上原样运行。

> 当前发布 **0.2.1**：19 种内置字段与全部复合组件在 Element Plus、Naive UI（表格、对话框）
> 与 Vant（卡片列表、底部弹层）上可用，并通过同一套一致性测试；`HsCrudPage` 用一份 schema 加一个 API
> 对象生成整页；提供权限、导出导入、RuoYi 适配、脚手架（`pnpm create @hotshoe`）与 OpenAPI 代码生成
> （`hotshoe-codegen`）；适配器契约为 v7（`apps/docs/guide/contract.md`）。
> 接下来的计划见 `apps/docs/guide/roadmap.md`。

![hotshoe 整体架构](apps/docs/guide/assets/architecture.svg)

读图说明见 [`apps/docs/guide/architecture.md`](apps/docs/guide/architecture.md#架构图)。

## 分层

| 包                       | 职责                                                                               |
| ------------------------ | ---------------------------------------------------------------------------------- |
| `@hotshoe/shared`        | 协议与类型：`FieldSchema`、`ValueType`、`FieldRule`、分页契约                      |
| `@hotshoe/utils`         | 格式化、树、文件、节流防抖                                                         |
| `@hotshoe/theme`         | 主题 token 与 Element Plus / Naive / Vant 的桥接                                   |
| `@hotshoe/request`       | axios 客户端：token、业务码、刷新、下载、生命周期钩子                              |
| `@hotshoe/adapter-ruoyi` | RuoYi 后端约定：请求、字典、上传、导出、权限                                       |
| `@hotshoe/core`          | headless 内核（纯 TS）：视图分面、校验、展示格式、载荷、国际化                     |
| `@hotshoe/vue`           | `createHotshoe`、`useForm`、`useTable`、`useList`、契约、`Hs*` 组件与 `HsCrudPage` |
| `@hotshoe/element-plus`  | Element Plus 适配器（PC）：字段 + 复合组件                                         |
| `@hotshoe/naive`         | Naive UI 适配器（PC）：字段 + 复合组件                                             |
| `@hotshoe/vant`          | Vant 4 适配器（移动端）：字段 + 复合组件（列表、底部弹层）                         |
| `@hotshoe/charts-core`   | 指标定义、格式化与 ECharts option 构建（纯 TS）                                    |
| `@hotshoe/charts`        | ECharts 图表组件：指标卡、趋势、排行、图表面板，三端通用                           |
| `@hotshoe/screen`        | 可视化大屏：缩放舞台、布局、实时数据、大屏组件与地图，不依赖 UI 适配器             |
| `@hotshoe/create`        | 脚手架：按 UI 库与后端预设生成项目                                                 |
| `@hotshoe/codegen`       | 从 OpenAPI 生成 schema、API 与页面（`hotshoe-codegen`）                            |

依赖单向：L1（`shared`/`utils`/`theme`/`request`）→ `core` → `vue` → 适配器。`core`/`vue` 不允许引用任何
UI 库，适配器之间不允许互相引用；ESLint 规则检查源码，`check:boundaries` 检查构建产物。

## 仓库结构

```
packages/            公开包（@hotshoe/*，统一版本发布）
apps/
  playground-shared/ 与 UI 无关的演示页，只依赖 @hotshoe/vue 契约
  playground-*/      三个壳应用，各自选择一个适配器渲染同一个演示页
  docs/              VitePress 文档
examples/
  store-ops/         模拟项目：RuoYi 风格的门店运营后台与运营大屏，内置模拟后端
tests/
  conformance/       适配器一致性测试套件，每个适配器包执行一次
  e2e/               Playwright + axe，同一份用例跑三个 playground，另有示例项目的流程用例
scripts/             构建产物、发布包、消费者与体积检查
```

## 开发

使用 Node 22.13 或 24，以及 `packageManager` 声明的 pnpm 版本。

```bash
corepack enable
pnpm install --frozen-lockfile

pnpm dev:element-plus   # http://localhost:4181
pnpm dev:naive          # http://localhost:4182
pnpm dev:vant           # http://localhost:4183
pnpm dev:screen         # http://localhost:4184（大屏，不使用 UI 库）
pnpm dev:example        # http://localhost:4185（模拟项目，admin / admin123）
pnpm dev:docs

pnpm verify             # 完整门禁（不要用 pnpm ci：pnpm 11 内置的 ci 是干净安装）
pnpm test:e2e           # 浏览器测试（会自动启动三个 playground）
```

playground 通过别名直接引用各包源码，修改后即时热更新；单测、一致性测试、消费者检查和模拟项目使用构建产物（模拟项目修改包后需先 `pnpm build`）。

## 发布

公开包发布在 npm 的 `@hotshoe` 组织下，由 GitHub Actions 通过 OIDC 可信发布认证。流程、首次发布与可信发布者配置见 [`apps/docs/guide/publishing.md`](apps/docs/guide/publishing.md)。

## 许可证

[MIT](LICENSE) © socalledPF
