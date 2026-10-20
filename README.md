# frontend-business-kit（bizkit）

企业级 Vue 3 业务组件库：一份 schema 驱动查询、表格（列表）、表单、详情，业务逻辑只写一次，
在 Element Plus、Naive UI（PC）和 Vant 4（移动端）上原样运行。

> 当前处于 **Phase 4 进行中**：18 种内置字段与全部复合组件在 Element Plus、Naive UI（表格、对话框）
> 与 Vant（卡片列表、底部弹层）上可用，并通过同一套一致性测试；`BizCrudPage` 用一份 schema 加一个 API
> 对象生成整页；提供权限、导出导入、RuoYi 适配、脚手架（`create-bizkit`）与 OpenAPI 代码生成
> （`bizkit-codegen`）；适配器契约为 v5（`apps/docs/guide/contract.md`）。

![bizkit 整体架构](apps/docs/guide/assets/architecture.svg)

读图说明见 [`apps/docs/guide/architecture.md`](apps/docs/guide/architecture.md#架构图)。

## 分层

| 包                      | 职责                                                                                |
| ----------------------- | ----------------------------------------------------------------------------------- |
| `@bizkit/shared`        | 协议与类型：`FieldSchema`、`ValueType`、`FieldRule`、分页契约                       |
| `@bizkit/utils`         | 格式化、树、文件、节流防抖                                                          |
| `@bizkit/theme`         | 主题 token 与 Element Plus / Naive / Vant 的桥接                                    |
| `@bizkit/request`       | axios 客户端：token、业务码、刷新、下载、生命周期钩子                               |
| `@bizkit/adapter-ruoyi` | RuoYi 后端约定：请求、字典、上传、导出、权限                                        |
| `@bizkit/core`          | headless 内核（纯 TS）：视图分面、校验、展示格式、载荷、国际化                      |
| `@bizkit/vue`           | `createBizKit`、`useForm`、`useTable`、`useList`、契约、`Biz*` 组件与 `BizCrudPage` |
| `@bizkit/element-plus`  | Element Plus 适配器（PC）：字段 + 复合组件                                          |
| `@bizkit/naive`         | Naive UI 适配器（PC）：字段 + 复合组件                                              |
| `@bizkit/vant`          | Vant 4 适配器（移动端）：字段 + 复合组件（列表、底部弹层）                          |
| `@bizkit/charts-core`   | 指标定义、格式化与 ECharts option 构建（纯 TS）                                     |
| `@bizkit/charts`        | ECharts 图表组件：指标卡、趋势、排行、图表面板，三端通用                            |
| `@bizkit/screen`        | 可视化大屏：缩放舞台、布局、实时数据、大屏组件与地图，不依赖 UI 适配器              |
| `create-bizkit`         | 脚手架：按 UI 库与后端预设生成项目                                                  |
| `@bizkit/codegen`       | 从 OpenAPI 生成 schema、API 与页面（`bizkit-codegen`）                              |

依赖单向：L1（`shared`/`utils`/`theme`/`request`）→ `core` → `vue` → 适配器。`core`/`vue` 不允许引用任何
UI 库，适配器之间不允许互相引用；ESLint 规则检查源码，`check:boundaries` 检查构建产物。

## 仓库结构

```
packages/            公开包（@bizkit/* 与 create-bizkit，统一版本发布）
apps/
  playground-shared/ 与 UI 无关的演示页，只依赖 @bizkit/vue 契约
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

使用 Node 22.12 或 24，以及 `packageManager` 声明的 pnpm 版本。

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

包名 `@bizkit/*` 是占位 scope，正式 scope 确定后在 `package.json`、`tsconfig.base.json`
的 `paths`、`.npmrc.example` 与 ESLint 分层规则中统一替换。
