# 架构总览

## 要解决的问题

上一代 `frontend-kit` 的视图层直接写死 `el-*` 组件，每支持一个 UI 库就要把整套业务组件复制一遍。hotshoe 的目标是：

1. 一份 schema 驱动查询、表格（列表）、表单、详情四个视图；
2. 业务逻辑只写一次；
3. 新增或切换 UI 库的成本可控。

支持 Element Plus、Naive UI（PC）和 Vant 4（移动端），只支持 Vue 3。

## 架构图

![hotshoe 整体架构：业务应用、L4 UI 适配器、L3 @hotshoe/vue、L2 @hotshoe/core、L1 基础包；左侧的大屏、图表与图表内核；右侧的工程工具、一致性测试、L0 后端适配和工程门禁](./assets/architecture.svg)

读图要点：

1. **依赖只能自上而下**：业务应用 → UI 适配器 → `@hotshoe/vue` → `@hotshoe/core` → 基础包。`core` 与 `vue` 不引用任何 UI 库，适配器之间也互不引用。
2. **反转发生在 L4 与 L3 之间**：适配器依赖 `@hotshoe/vue` 并实现契约；`Hs*` 组件在运行时从注册表取出当前适配器的实现。页面只依赖 `@hotshoe/vue`，换 UI 库只需换 `createHotshoe({ adapter })` 这一行。
3. **页面级组件不需要适配器额外实现**：`HsCrudPage`、`HsImportDialog` 只由注册表里的组件组合，任何满足契约的适配器都能渲染；`HsTableToolbar` 同理，由 `Button`、`Popover` 和内置字段组成。
4. **后端差异收敛在 L0**：`@hotshoe/adapter-ruoyi` 只依赖 `shared` 与 `request`，通过 `createHotshoe` 的宿主能力（字典、上传、权限）注入；换后端只换这一层。
5. **图表与大屏在左侧，不经过 UI 适配器**：`@hotshoe/screen` → `@hotshoe/charts` → `@hotshoe/charts-core`，ECharts 与 UI 库无关；只有图表面板的按钮和表格视图通过注册表借用当前适配器。大屏页面可以完全不安装 UI 库（[ADR-0005](./adr-0005-charts-and-screen)）。
6. **右侧是三端不走样的保证**：三个适配器跑同一套一致性测试和 e2e；脚手架与代码生成的产物也在 `pnpm verify` 中实际安装、类型检查并构建。

## 设计原则

1. **逻辑写一次，视图按 UI 库各写一份**：协议、状态、流程三端共享，视图层按 UI 库薄实现。
2. **叶子控件走注册表，外壳组件按 UI 库薄实现**：字段控件通过 `valueType → 组件` 注册表解析；表单、表格、弹窗外壳每个 UI 库各写一个薄壳。
3. **移动端不硬套 PC**：Vant 共享协议和组合函数，不共享视图；移动端用列表代替表格。
4. **依赖单向**：由 ESLint 规则（源码）和 `check:boundaries`（构建产物）双重保证。
5. **每层封装都留逃生舱**：字段级插槽、`fieldProps` 透传、宿主注册自定义字段。
6. **宿主能力注入**：字典、请求、反馈、主题都由宿主提供，不绑定路由、Store 或后端协议。
7. **两个实现跑通再冻结契约**：Element Plus 与 Naive 都实现 Pro 组件后才冻结 v1（[ADR-0001](./adr-0001-adapter-architecture)）；此后凡是需要适配器改动的变化都升级版本并写 ADR，当前为 v7（见[契约](./contract)）。

## 分层

| 层   | 包                                                           | 职责                                                                                                         |
| ---- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| L1   | `@hotshoe/shared`                                            | 协议与类型：`FieldSchema`、`ValueType`、`FieldRule`、分页契约                                                |
| L1   | `@hotshoe/utils`                                             | 格式化、树、文件、节流防抖                                                                                   |
| L1   | `@hotshoe/theme`                                             | 主题 token、色阶计算、到各 UI 库的桥接                                                                       |
| L1   | `@hotshoe/request`                                           | axios 客户端：token、业务码、刷新、下载、生命周期钩子                                                        |
| L2   | `@hotshoe/core`                                              | headless 内核（纯 TS）：视图分面、校验、展示格式、载荷构建、国际化                                           |
| L3   | `@hotshoe/vue`                                               | `createHotshoe`、`useForm`、`useTable`、字段与组件契约、注册表、页面级组件                                   |
| L4   | `@hotshoe/element-plus` / `@hotshoe/naive` / `@hotshoe/vant` | 字段控件、复合组件（PC：表格；移动端：列表与底部弹层）、反馈服务、语言与主题桥接                             |
| 图表 | `@hotshoe/charts-core` / `@hotshoe/charts`                   | 指标定义与 option 构建（纯 TS）；ECharts 组件。不经过适配器契约，见 [ADR-0005](./adr-0005-charts-and-screen) |
| 大屏 | `@hotshoe/screen`                                            | 缩放舞台、布局与面板、实时数据、大屏组件与地图；不依赖任何 UI 适配器                                         |
| L0   | `@hotshoe/adapter-ruoyi`                                     | 后端约定：请求、字典、上传、导入导出、权限；实现 `@hotshoe/shared` 中的宿主接口                              |
| 工具 | `@hotshoe/create` / `@hotshoe/codegen`                       | 脚手架；从 OpenAPI 生成 schema、API 与页面。只在开发时使用，不进入运行时                                     |

## 关键机制

### 字段契约

所有字段组件接受同一组 props（`modelValue`、`options`、`placeholder`、`label`、`disabled`、`readonly`、`fieldProps`），通过 `update:modelValue` 回写。契约以运行时对象 `fieldComponentProps` 导出，适配器用 `defineProps(fieldComponentProps)` 声明，三端的 props 不会各自漂移。只读文本统一由 `useDisplayText` 计算（选项值显示为标签、日期范围显示为 `a ~ b`、空值显示 `-`）。

各 UI 库的差异由适配器吸收，并写进[一致性测试](./adapter-contract#一致性测试)：

- Naive 在 `value` 为 `undefined` 时变成非受控，适配器把空值映射为 `null`；没有 placeholder 时会显示语言包里的默认文案，适配器显式传空字符串；
- Element Plus 的开关在模型为 `null` 时会在挂载时回写 `false`，适配器先把空值规范为 `false`；
- 无障碍名称：Element Plus 用 `aria-label`，Naive 的输入框只能走 `inputProps`，Vant 的 `Field` 只能通过自身 label 关联（视觉隐藏）；
- Vant 的开关能获得焦点但不响应键盘，适配器补上空格键；Vant 的弹出类字段不使用 `is-link`，避免可点击单元格里嵌套输入框；
- Naive 数字输入框的步进按钮、表格勾选框、跳页输入框没有可读名称，卡片弹窗标题缺少 `aria-level`；Element Plus 分页器的每页条数选择框没有标签。适配器分别补齐；
- 分页总数等文案统一来自 kit 的语言，宿主覆盖一次即三端生效；
- Vant 的弹层遮罩是没有名字的 `role="button"`，适配器补上名称；Vant 的关闭图标同样没有名字，底部弹层改用“取消”按钮。

### headless 表单引擎

`useForm` 持有模型、错误、提交状态和已解析的字段；校验、联动（`dependencies`）、异步选项、字典、提交转换都在 core/vue 层执行。UI 库的表单项只负责展示：Element Plus 用 `el-form-item :error`，演示页面在 Naive 与 Vant 上直接渲染 `field.error`。三端的校验规则、错误文案与时机完全一致。

### 平台与复合组件

| 平台     | 列表                            | 表单弹窗 | 表单布局     |
| -------- | ------------------------------- | -------- | ------------ |
| `pc`     | `ProTable`（分页）              | 对话框   | 栅格，多列   |
| `mobile` | `ProList`（无限加载、下拉刷新） | 底部弹层 | 单元格，单列 |

`useTable` 与 `useList` 是两种列表控制器；schema、`useForm` 与其余组件两端共用。

### Pro 组件与组件注册表

`@hotshoe/vue` 定义 Pro 组件的 props 契约（`proFormProps`、`proTableProps` 等）和与 UI 无关的 `Hs*` 组件。`Hs*` 在运行时渲染当前适配器注册的实现，并透传 props、事件与插槽，所以只依赖 `@hotshoe/vue` 写成的页面在任何已实现这些组件的适配器上都能原样运行。布局、折叠、列与展示逻辑放在 `useQueryLayout`、`useSchemaView` 中，适配器实现只是很薄的映射。

### 反馈服务

`FeedbackService` 统一 `message` 与 `confirm`。kit 按当前语言补全标题和按钮文案后再交给适配器；`confirm` 只会 resolve `true`/`false`，从不 reject。

| 适配器       | message                                  | confirm                |
| ------------ | ---------------------------------------- | ---------------------- |
| Element Plus | `ElMessage`                              | `ElMessageBox.confirm` |
| Naive UI     | `createDiscreteApi` 的 message（懒创建） | 同上的 dialog          |
| Vant 4       | `showToast`                              | `showConfirmDialog`    |

### 主题与国际化

`@hotshoe/theme` 用 TS 定义 token，生成 `--hs-*` 变量，并桥接到 Element Plus 的 CSS 变量（light-3…9、dark-2 色阶按 Element Plus 的 Sass 公式计算）、Naive 的 `themeOverrides` 与 Vant 的 CSS 变量。Element Plus 的 `HsProvider` 把变量写到文档根节点（弹窗和下拉挂在 `<body>` 上），卸载时还原。

内核内置 zh-CN 与 en-US，可覆盖单条文案或增加语言；`HsProvider` 同步 UI 库自己的语言包（分页器、日期面板）。

## 工程化

- pnpm workspace + turbo，Node 22.13 / 24（发布的包要求 22.12 以上），pnpm 11.18；完整门禁用 `pnpm verify`（pnpm 11 内置的 `pnpm ci` 是干净安装，不是这个脚本）。
- 所有公开包在 Changesets 的同一个 `fixed` 组里，统一版本发布。
- 纯 TS 包用 tsup；Vue 包用 Vite lib mode，每个源模块单独输出，CSS 抽到 `dist/style.css`，JS 不引入 CSS。
- 门禁：格式、lint（含分层规则）、类型检查、单测与覆盖率、一致性测试、构建、文档构建、API 快照、分层边界、publint + attw、隔离消费者验证、脚手架与代码生成产物验证、体积预算、Playwright e2e + axe。
