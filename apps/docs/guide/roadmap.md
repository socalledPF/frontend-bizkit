# 路线图

当前发布 **0.2.2**（npm 的 `latest` 与 `next`）。适配器契约 **v7**，M2 升级到 v8。

接下来的进度以"在独立项目里用起来"为准，而不是组件数量：功能面已经够做一个 RuoYi 后台，缺的是仓库之外的安装、升级和真实后端的检验。

## 接下来

| 里程碑 | 版本         | 预计时间                | 主题                      | 退出条件                               |
| ------ | ------------ | ----------------------- | ------------------------- | -------------------------------------- |
| M0     | 0.1.1、0.1.2 | 已完成（2026-12-31）    | 发布已修复的版本          | 两个版本都经可信发布发出；审查问题清零 |
| M1     | 0.2          | 已完成（2027-01-01）    | 项目 A（PC，真实后端）    | 见 M1；v8 候选清单定稿                 |
| M2     | 0.3 – 0.x    | 2027 年 3 月中 – 5 月底 | 契约 v8、项目 B（移动端） | 契约 v8 发布，A 完成升级；B 接入       |
| M3     | 1.0          | 达到门槛即发            | 承诺 API 稳定             | 见 [1.0 门槛](#v1-gate)                |

时间按每周投入 1–2 天估计，以退出条件为准。

### M0 · 0.1.1 与 0.1.2：发布已修复的版本

**0.1.1** 已在 2026-12-31 发布到 `latest`，是第一个经可信发布发出的版本（见[发布](./publishing)），包含 2026-11 审查的全部问题，以及 2026-12 整体审查 25 个问题中的 18 个：会存错数据的、会卡住页面的和显示错误的，逐条见各包的 CHANGELOG。还差一步：在 npm 上给 15 个包开启"Require 2FA and disallow tokens"。

**0.1.2** 同日发布到 `latest`，修完留下的 7 个问题，同时作为项目 A 的第一次升级：

- Naive 删除末页最后一行后停在空页；
- 下载重试少一次 `onSettled`；
- 重置后出现上一条记录的异步校验错误；
- 地图加载失败后不再重试；
- `useChartData().cancel()` 后切回标签页恢复轮询；
- 部分导入成功后列表不刷新；
- RuoYi 导入失败提示里的 `<br/>`。

### M1 · 0.2：独立验证项目 A

**0.2.0** 已在 2027-01-01 发布到 `latest`，退出条件全部满足，结论见[第二轮验证](./validation#第二轮-项目-a)。**0.2.1**（2027-01-02）修复了之后补做系统页面时发现的 3 个缺陷，**0.2.2**（同日）把 Element Plus 的查看弹窗改成详情表格。

`examples/store-ops` 已经验证过一轮（见[模拟项目验证](./validation)），但有四处它看不到，项目 A 专门补这四处：

|      | store-ops                                            | 项目 A                                                                        |
| ---- | ---------------------------------------------------- | ----------------------------------------------------------------------------- |
| 安装 | 仓库内，`workspace:*` 链接                           | 仓库之外，从 npm 安装 `@hotshoe/*`                                            |
| 升级 | 随源码变化，从未升级过                               | 从 0.1.1 起步，依次升级到 0.1.2、0.2.0、0.2.1 和 0.2.2，每次记录改动          |
| 后端 | 自己写的模拟 RuoYi：验证码关闭，路由写死后按权限过滤 | 真实的 RuoYi-Vue 后端：验证码登录、`getRouters` 下发菜单、真实的 OpenAPI 文档 |
| 需求 | 为检验组件库设计，天然贴合                           | 页面形态来自组件库之外：RuoYi 的系统页面，加上常见的非标准业务页面            |

项目 A 是一个虚构的"智能售货柜运营"后台，业务、字段和文案都是虚构的，仓库可以公开。按下面的顺序做，每一步都能单独验收：

1. **后端**：基于 RuoYi-Vue 3.9.1 另建仓库，用 docker compose 编排应用、MySQL 与 Redis，在镜像里用 JDK 17 编译；业务表的接口由 RuoYi 代码生成器生成。
   - 部署到云服务器，用于日常开发；CI 用同一份 compose 临时启动一套，e2e 不碰云上的数据。
   - 对外开放前改掉默认账号密码，关闭 Druid 控制台；MySQL 与 Redis 不对外，只开放 HTTPS 并限制来源 IP。
2. **应用壳**：做进 `@hotshoe/create` 的 admin 模板（从 store-ops 提炼），加上验证码登录、后端下发的路由与菜单、403 / 404 和会话过期；项目 A 由模板生成。代码归项目所有，不做成组件。
3. **系统页面**：用户（部门树加表格、重置密码、分配角色、导入导出）、角色（菜单权限树、数据范围、分配用户）。
4. **业务页面**：

   | 页面         | 形态                                   | 检验什么                                           |
   | ------------ | -------------------------------------- | -------------------------------------------------- |
   | 售货柜管理   | 增删改查、导入、有效期                 | codegen 与 `HsCrudPage` 能省多少代码               |
   | 陈列照片审核 | 图片列表、数值范围筛选、抽屉、逐条审核 | 不用 `HsCrudPage`，只靠组合函数与 Pro 组件能否拼出 |
   | 识别参数设置 | 十几个数值参数，分组加页签             | 大表单；目前没有表单分组                           |
   | 巡检员名单   | 增删改查、照片上传、批量导入           | 上传与回显，以及第二个标准页面的开发速度           |

**规则**：

- 需求不迁就组件库：库做不到的就在项目里手写，并在 `validation.md` 记一条（需要什么、怎么绕过、写了多少行）。
- 契约冻结期间，不需要改适配器的能力（组合函数、codegen、模板、用 `ValueTypeMap` 扩展的字段）可以直接加；需要改适配器的记入 v8 候选，不单独升级。
- `HsCrudPage` 新增开关须有两个项目需要，否则在文档里给出用 `useTable`、`useForm` 与 `HsProTable`、`HsModalForm` 组合的写法。

**取舍**：

- 时间不够时先减巡检员名单，它与售货柜管理的形态相近；照片审核和参数大表单不减，它们最能暴露缺口。
- 后端到 1 月底还没就绪，就先做项目 B，它不依赖这个后端。
- 菜单、部门、岗位、字典、参数、通知公告、系统监控和系统工具页面原本不在范围内，0.2.0 发布后补做，共 17 个，见[其余 17 个系统页面](./validation#其余-17-个系统页面)。

store-ops 留在仓库里做回归：e2e 继续在 CI 中运行，新能力先在这里试。

**退出条件**：上面的页面在真实后端上有 e2e 覆盖；完成 0.1.1 → 0.1.2 → 0.2 两次升级并记录改动；`validation.md` 写完第二轮结论（每页行数、手写绕过几处）；v8 候选清单定稿。

### M2 · 0.3 – 0.x：契约 v8 与项目 B

**契约 v8 只升级一次**，把定稿的候选一起做。项目 A 的页面做完后，候选定为：

- **数值范围字段**：项目 A 手写了 55 行，并在 `transform` 里补另一边；
- **多选的 `treeSelect`**：菜单权限、数据范围都要用，项目 A 手写了 130 行，重点是半选的上级和联动切换。

树选择与级联的懒加载、多选的 `remoteSelect`，项目 A 没有用到，项目 B 需要时再加入。表单分组和上传进行中阻止提交已在 0.2 完成，不需要改契约。

项目 A 随后升级到 v8 所在的版本，检验破坏性升级的成本和升级指南。

**Naive 停在 v7**：目前没有项目使用它，而契约每次升级都要多实现一遍。0.1.2 与 0.2 仍修它的缺陷；kit 要求适配器的契约版本完全一致，所以发布 v8 时同时：

- 把 `@hotshoe/naive` 移出发布，在 npm 上标记弃用并写明最后可用的版本，已经在用的项目可以停在那个版本；
- 从脚手架的 `--ui`、scaffold / consumers / size 检查、e2e 和夜间任务中移除；
- 写 ADR 记录原因和恢复条件：有项目要用时，补齐 v8 并通过一致性测试即可恢复。

**独立验证项目 B**：在一个已有的 Vant 4 H5 多应用仓库里从 npm 接入 `@hotshoe/vant`，改写其中一个应用的订单列表和详情，再加一个表单页。保留它自己的请求层，检验接入已有代码库的成本。

**不改契约的候选**最多挑两项，按项目 A、B 记下的需求决定，其余顺延：

| 方向         | 内容                                                                                                |
| ------------ | --------------------------------------------------------------------------------------------------- |
| 代码生成     | 从 `format` 与 `x-dict`、`x-format` 推断显示格式；读取 RuoYi 代码生成器的表结构；重新生成不覆盖手改 |
| URL 同步查询 | `useTable` 选项：刷新、后退、分享后保留筛选与页码                                                   |
| 横切能力     | `format: 'mask'` 统一脱敏表格、详情与导出；字段级权限（复用 `kit.can`）                             |
| 业务区块     | UserPicker、DeptTreeSelect、RegionCascader，独立的包，加载器放在 `adapter-ruoyi`                    |
| 暗色模式     | 把 `darkTokens` 接进 Element Plus 与 Vant，支持运行时切换                                           |
| 测试工具     | `@hotshoe/testing`：公开一致性测试里的挂载、填表、模拟适配器                                        |

### M3 · 1.0 门槛 {#v1-gate}

满足以下条件就发，不按日期。1.0 包含除 Naive 外的 14 个包：

- 项目 A、B 都从 npm 安装；A 至少跨过两个小版本（含一次契约升级），B 至少一个；store-ops 回归通过。
- 最近两个小版本没有破坏性改动。
- 按 API 报告审查一遍公开 API，没人用的删除或标记弃用。
- 写下兼容策略：支持的 Vue、Element Plus、Vant 版本与浏览器；弃用在 1.x 内标记、下一个大版本删除；破坏性改动附 codemod 或升级指南。
- 只通过可信发布发版。

一旦有真实业务项目接入，它的反馈优先于验证项目。

### 不做

- 低代码编辑器。
- 再包一层 Button、Input 这类基础组件（契约里的原语除外）。
- 没有项目使用的新 UI 库。
- 从 frontend-kit 迁移的 codemod（写法从 props 驱动变为控制器驱动，无法机械替换）。

### 复盘

M2 结束后用项目 A、B 的数据复盘范围：系统页面比 RuoYi-Vue3 的同名页面少写多少，业务页面比不用组件库的同类实现少写多少，手写绕过了多少处，每次升级要改多少。省下的不多时，收缩为 codegen、`adapter-ruoyi`、charts 与 screen 几个附加包，应用底座改用现成方案。

## 已交付

| 阶段    | 内容                                                                                                                                                                                                                                                                                   | 状态   |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| Phase 0 | monorepo、工具链、CI 门禁、文档骨架、三个 playground、端到端骨架                                                                                                                                                                                                                       | 已完成 |
| Phase 1 | `utils`、`request`、`theme`；headless 表单引擎；9 种内置字段三端实现；Element Plus 的 P0 组件；增删改查示例页                                                                                                                                                                          | 已完成 |
| Phase 2 | Naive 实现全部 Pro 组件并通过 `runProConformance`；契约审查与修正；**冻结 contract v1**                                                                                                                                                                                                | 已完成 |
| Phase 3 | Vant 全部移动端复合组件（含 ProList）、`useList`、`list` 分面；**契约升级到 v2**                                                                                                                                                                                                       | 已完成 |
| Phase 5 | 数据可视化：后台图表 `@hotshoe/charts` 与可视化大屏 `@hotshoe/screen`。见 [ADR-0005](./adr-0005-charts-and-screen)                                                                                                                                                                     | 已完成 |
| Phase 4 | 上传字段（契约 v3）、权限、导出下载、RuoYi 适配；按钮原语（契约 v4）、`HsCrudPage`、导入弹窗、脚手架、OpenAPI 代码生成、迁移指南；8 种新字段与表格排序、树形、合计、工具栏（契约 v5）；抽屉、独立页面与行内状态开关（契约 v6）；子表格（契约 v7）。其余组件与独立项目验证见上文 M1、M2 | 已完成 |

### Phase 1 已交付

- **协议**：`FieldSchema` 支持选项（静态 / 异步 / 字典）、联动、校验规则、提交转换和四个视图分面。
- **内核**：视图分面、校验引擎、展示格式（选项标签与色调、金额、百分比、日期）、载荷构建、zh-CN / en-US。
- **Vue 层**：`createHotshoe`（语言、字典缓存、主题、宿主覆盖）、`useForm`、`useTable`、`useSchemaView`、`useQueryLayout`、Pro 组件契约与 `Hs*` 组件。
- **字段**：text、textarea、number、switch、select、radio、checkbox、date、dateRange，三端各 9 个，均通过一致性测试。
- **Element Plus Pro 组件**：Provider（语言与主题）、ProForm、QueryForm、ProTable（分页、勾选、操作列）、Descriptions、ModalForm。
- **验证**：playground 中的“用户管理”页面覆盖查询、重置、翻页、新增（含校验）、编辑、删除确认、详情，并通过 axe 检查。

### Phase 2 已交付

- **Naive 复合组件**：Provider（语言、主题，离散 API 同步）、ProForm、QueryForm、ProTable、Descriptions、ModalForm，通过与 Element Plus 相同的 Pro 一致性套件。
- **契约审查**：分页总数文案统一为 kit 文案；新增字段 `loading` 与函数形式的 `rowKey`；一致性测试补充勾选、隐藏分页、对话框无障碍名称、加载状态。
- **契约冻结**：`CONTRACT_VERSION = 1`，适配器声明版本、kit 不一致时抛错；规范见[契约 v1](./contract)，决策见 [ADR-0001](./adr-0001-adapter-architecture)。
- **验证**：同一份增删改查 e2e 在 Element Plus 与 Naive 上运行（桌面与移动视口），并通过 axe 检查。

### Phase 3 已交付

- **Vant 复合组件**：Provider（语言与主题）、ProForm（单元格布局）、QueryForm、ProList（卡片、无限加载、下拉刷新、失败重试）、Descriptions、ModalForm（底部弹层），通过与 PC 相同的 Pro 一致性套件。
- **数据层**：`useList` 控制器与 `list` 视图分面。
- **契约 v2**：新增移动端必需的 `ProList`（见[契约](./contract)与 [ADR-0002](./adr-0002-mobile-list)）。
- **验证**：playground 的移动端“用户管理”页与 PC 页共用 `useUserCrud`；e2e 覆盖滚动加载、查询、底部弹层新增（含校验）、编辑、删除确认、只读查看，并通过 axe 检查。

### Phase 4（第一批）已交付

- **上传字段**：内置类型 `upload`，三端实现并通过一致性测试；headless 的 `useUpload` 负责校验、并行上传、进度、重试与取消。契约升级到 v3（[ADR-0003](./adr-0003-upload-field)）。
- **权限**：`createHotshoe({ permission })`、`v-permission`、`<HsPermission>`、`usePermission`（[宿主能力](./host-capabilities#权限)）。
- **导出下载**：`useDownload`（[宿主能力](./host-capabilities#下载与导出)）。
- **RuoYi 适配**：`@hotshoe/adapter-ruoyi`（[对接 RuoYi](./ruoyi)）。
- **验证**：playground 字段页的附件上传（三端），PC 用户管理页的导出、权限按钮与无权限兜底，均有 e2e 与 axe 覆盖。

### Phase 4（第二、三批）已交付

- **契约 v4**：新增 `Button` 原语，三端实现并通过一致性测试（[ADR-0004](./adr-0004-button-and-pages)）。
- **页面级组件**：[`HsCrudPage`](./crud-page)（查询、表格或移动端列表、新增 / 编辑 / 详情、单条与批量删除、导出、导入，按 API 与权限显示操作）与 `HsImportDialog`；一致性测试在三端覆盖增、改、查看、删除和导入。
- **RuoYi**：`ruoyiImport`、`ruoyiImportTemplate`。
- **工程工具**：[`@hotshoe/create` 与 `hotshoe-codegen`](./tooling)；`pnpm check:scaffold` 在 CI 中为三种 UI 库各生成一个项目，加入生成的页面后执行 `vue-tsc` 与 `vite build`。
- **迁移**：[从 frontend-kit 迁移](./migration)的包、组件、组合函数与 RuoYi 函数对照表。
- **验证**：playground 新增“一键页面”，e2e 覆盖三端桌面与移动视口（新增、编辑、详情、删除、批量删除、导入、下载模板）。

### Phase 4（第四批）已交付

- **契约 v5**（[ADR-0006](./adr-0006-fields-and-table)）：
  - 8 种新的内置字段：`password`、`multiSelect`、`datetime`、`datetimeRange`、`time`、`treeSelect`、`cascader`、`remoteSelect`，三端实现并通过一致性测试；选项用 `children` 组成树。
  - 远程搜索：schema 的 `remote: { search, resolve }`，`useRemoteSelect` 负责防抖、中止过期请求、编辑时按 id 回显名称。
  - 表格：后端排序（`table.sortable`、`useTable` 的 `sort` / `setSort` / `defaultSort` / `sortParams`，表头带 `aria-sort`）、树形数据、合计行、显示的列与行密度。
  - `Popover` 原语（PC 必需），以及由它组成的 `HsTableToolbar` 与 `useTableSettings`（刷新、密度、列设置，可按 `storageKey` 记住）；`HsCrudPage` 在 PC 端默认带上。
  - 适配器的表单组件改用 `fieldBindings` 渲染字段。
- **代码生成**：OpenAPI 的 `format: password` 生成 `password` 字段。
- **验证**：playground 的字段页加入 8 种新类型，新增“部门”树形表格页，一键页面带排序与工具栏；e2e 覆盖三端的新字段显示、只读掩码、远程搜索，以及 PC 的排序、列设置与树形表格。模拟项目改用远程搜索选择店长、新增用户的密码字段和订单排序。

### Phase 4（第五批）已交付

- **契约 v6**（[ADR-0007](./adr-0007-drawer-page-and-status)）：`ModalForm` 的 `placement: 'drawer'`，PC 端从右侧滑出、不超过视口宽度。
- **`HsCrudPage` 的 `mode`**：`modal`、`drawer`，以及 `page`（发出 `create` / `edit` / `view` 事件，由项目路由到 `HsCrudForm`）。
- **`HsCrudForm`**：独立页面的新增、编辑、详情，按主键经 `api.detail` 加载，失败时可重新加载。
- **`HsStatusSwitch`**：行内状态开关，先确认、立即显示新状态、失败回滚。
- **验证**：一致性测试三端覆盖抽屉、状态开关、页面模式与 `HsCrudForm`；playground 的一键页面可切换三种编辑方式，状态列为行内开关；模拟项目的门店改为独立路由页面，用户状态改用 `HsStatusSwitch`，e2e 覆盖刷新后的门店详情与无编辑权限时的 403。

### Phase 4（第六批）已交付

- **契约 v7**（[ADR-0008](./adr-0008-sub-table)）：内置字段 `subTable`，`columns` 写一行的字段；字段 props 新增 `columns`、`errors`；`Descriptions` 只读显示子表格。
- **内核与表单**：每行的默认值、`parse`、`transform`、隐藏单元格与校验（`validateRows`），单元格错误的键为 `items.0.price`；headless 的 `useSubTable`。
- **验证**：三端一致性测试覆盖子表格的增删改、单元格错误、只读与禁用，以及表单内逐格校验和详情只读显示；playground 的字段页加入“紧急联系人”；模拟项目的订单详情用订单 schema 的 `items` 子表格代替手写的 `ElTable`。

### Phase 5a（后台图表）已交付

- **`@hotshoe/charts-core`**：`defineMetrics` 指标定义、`formatMetric`、变化率与完成率、趋势 / 排行 / 饼图 / 迷你图 / 仪表盘的 option 构建函数，以及表格视图数据 `trendTable`、`rankTable`。
- **`@hotshoe/charts`**：`HsChart`、`HsTrendChart`、`HsRankChart`、`HsMetricCard`、`HsChartPanel`、`useChartData`；不安装 kit 也能使用图表组件。
- **主题**：`toEChartsTheme` 从 token 生成 ECharts 主题，系列颜色在浅色、暗色背景上都通过了色觉障碍区分度检查。
- **验证**：playground 新增“统计”标签页；e2e 在三端桌面与手机视口覆盖指标卡、三种图表、周期切换、表格视图、下载图片和 axe 检查。

### Phase 5b（可视化大屏）已交付

- **`@hotshoe/screen`**：`HsScreen` 缩放舞台（fit / width / height / stretch，放大时提高图表绘制精度）、`HsScreenLayout`、`HsScreenPanel`。
- **实时数据**：`useRealtime` 与 `createRealtimeHub`，支持轮询、WebSocket、SSE，指数退避重连、心跳、数据延迟标记、页面隐藏时暂停；`HsRealtimeBadge` 显示连接状态。
- **组件**：`HsCountUp`、`HsScrollBoard`、`HsCarousel`、`HsClock`、`HsGauge`、`HsGeoMap`（由宿主提供 GeoJSON，支持下钻）。
- **主题**：`screenTokens`（暗色大屏 token），图表系列颜色在大屏面板背景上通过了色觉障碍区分度检查。
- **验证**：`apps/playground-screen` 示例大屏；e2e 在 1920×1080、3840×2160、1366×768、1280×1024 下检查缩放、居中、无滚动与 canvas 清晰度，并覆盖实时状态、数据延迟、滚动榜、轮播与 axe；`pnpm test:soak` 夜间运行 30 分钟检查内存与 DOM 是否平稳。

## 已知限制

- 暗色模式只提供 token（`darkTokens`），尚未接入各 UI 库的暗色样式。
- `treeSelect` 与 `remoteSelect` 暂只支持单选；级联、树选择与树形表格的子节点不能懒加载；工具栏的列设置暂不支持拖拽排序。
- 上传暂不支持拖拽与图片裁剪；上传进行中提交表单不会被阻止。
- 子表格暂不支持行的拖拽排序、按行加载的选项、嵌套的子表格和合计行。
- 表单不支持分组与页签，也没有数值范围字段；需要时用 `useForm` 与 `HsField` 自行排版。
- 没有提供从 frontend-kit 迁移的 codemod：组件写法从 props 驱动变为控制器驱动，无法机械替换。
- 已用模拟项目 `examples/store-ops`（按 RuoYi 约定的门店运营后台与运营大屏）验证一轮，发现的问题与修复见[模拟项目验证](./validation)；还没有在仓库之外的项目和真实后端上验证，由 M1、M2 的项目 A、B 完成。

## 从 frontend-kit 迁移

包、组件与组合函数的对照见[迁移指南](./migration)。尚未迁移的组件：FilePreview，以及业务区块（UserPicker、DeptTreeSelect、RegionCascader；它们的底层字段 `remoteSelect`、`treeSelect`、`cascader` 已在契约 v5 提供）。
