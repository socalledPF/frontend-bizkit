# 模拟项目验证

`examples/store-ops` 是一个按真实交付方式搭建的“连锁门店运营平台”，用来在 playground 之外检验组件库：playground 演示每个组件能做什么，这个项目检验一支团队按业务需求把它们拼起来时会遇到什么。

```bash
pnpm dev:example        # http://localhost:4185，账号 admin / admin123（管理员）、zhangsan / 123456（店长）
BACKEND=http://localhost:8080 pnpm dev:example   # 改为连接真实的 RuoYi 后端
```

## 怎么搭的

为了让问题暴露出来，项目遵守几条约束：

- **从脚手架开始**：`pnpm create @hotshoe store-ops --ui element-plus` 生成骨架，再按需求扩展（Pinia、vue-router、布局、登录）。
- **只用公开入口**：`@hotshoe/*` 通过各包的 `exports` 解析到 `dist` 与类型声明，不使用源码别名，与安装发布版本的项目一致。
- **真实 HTTP**：开发服务器内置一个模拟的 RuoYi 后端（`mock/server.ts`），遵循 RuoYi 的约定：`AjaxResult` 与 `TableDataInfo`、Bearer token、业务错误以 HTTP 200 加 `code` 401/403/500 返回、表单编码的导出、multipart 上传与导入、按角色的数据范围（店长只能看到自己的门店）。权限在后端校验，不依赖前端隐藏按钮。
- **页面由代码生成起步**：用户、门店、订单的 `schema.ts`、`api.ts`、`Page.vue` 都由 `hotshoe-codegen` 从后端的 OpenAPI 文档（`/dev-api/v3/api-docs`）生成，再像团队那样手工修改。

| 页面       | 需求                                                                                       | 用到的部分                                                                      |
| ---------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| 登录       | 账号密码、记住来源页、两个演示账号                                                         | `useForm`、`HsProForm`、`HsButton`                                              |
| 布局与路由 | 按权限过滤菜单与路由、首页跳到第一个有权限的页面、403 页                                   | `kit.can`、`ruoyiPermission`（数据来自 Pinia）                                  |
| 用户管理   | 增删改查（新增时设密码）、行内启停用（带确认）、重置密码、导出、CSV 导入                   | `HsCrudPage`、`password` 字段、`cell-*` 与 `actions` 插槽、`ruoyiExport/Import` |
| 门店管理   | 店长远程搜索（来自用户接口）、门店照片上传、编辑前取详情                                   | `remoteSelect`、`upload` 字段、`parse`/`transform`、`CrudApi.detail`            |
| 订单管理   | 无新增删除；按门店筛选（随数据范围）、按金额与时间排序、批量发货只处理待发货、订单明细抽屉 | `HsQueryForm`、`HsProTable` 选择与排序、`HsDescriptions`、`useDownload`         |
| 经营看板   | 4 个指标、趋势、渠道占比、门店排行，周期切换                                               | `defineMetrics`、`HsMetricCard`、`HsChartPanel`、`useChartData`                 |
| 运营大屏   | SSE 实时推送、城市地图与门店点位、下钻、排行与订单滚动                                     | `createRealtimeHub({ type: 'sse' })`、`HsGeoMap`、`HsScrollBoard`、`HsCountUp`  |

`tests/e2e/store-ops.spec.ts` 覆盖以上流程：两种角色的菜单与数据范围、启停用与导入、照片保存后回显、批量发货与明细、会话过期、大屏实时数据与下钻。

## 发现的问题与处理

### 已在组件库中修复

| 位置               | 问题                                                                                          | 处理                                               |
| ------------------ | --------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| 代码生成           | 继承自 `BaseEntity` 的“创建时间”“备注”排在最前，表格第一列是创建时间                          | 实体自己的字段在前，继承的字段在后                 |
| 代码生成           | RuoYi 的 `admin` 等无描述的只读辅助字段生成了一列“admin”                                      | 跳过没有描述的只读属性                             |
| 代码生成           | 门店的删除确认称呼为“S0001”而不是门店名                                                       | 优先用必填的 `*Name` 字段称呼记录                  |
| 代码生成           | 订单接口只有查询、详情、发货、导出，仍生成了新增、修改、删除                                  | 读取 OpenAPI 的 `paths`，只生成存在的操作及其权限  |
| 代码生成           | 生成的代码用双引号，和多数项目的格式不一致                                                    | 改为单引号                                         |
| `HsCrudPage`       | 查看和编辑直接用列表行，RuoYi 的列表常不含全部字段（编辑应先 `GET /{id}`）                    | 新增 `CrudApi.detail`                              |
| `HsCrudPage`       | 只有能批量删除时才有勾选，且拿不到选中行，店长无法批量发货                                    | 新增 `selectable`；工具栏插槽与实例暴露 `selected` |
| `HsCrudPage`       | 查看弹窗用的是表单分面，与文档“详情由 `detail` 分面决定”不符                                  | 查看弹窗改用 `detail` 分面                         |
| `useForm`          | 页面加载时编辑和查看两个表单各请求一次下拉选项；没有编辑权限的店长打开门店页收到两条 403 提示 | 选项在字段首次被读取（渲染）时才加载               |
| `HsCrudPage`       | 行内追加按钮后操作列换行，无法调整列宽                                                        | 新增 `actionsWidth`                                |
| `HsCrudPage`       | 导入弹窗只接受 `.xlsx/.xls`，无法改                                                           | 新增 `importOptions`                               |
| Schema             | 只有 `transform`（表单值 → 载荷），没有反向：照片 URL 无法回显为上传列表                      | 新增 `parse`（记录 → 表单值）                      |
| `@hotshoe/request` | 会话过期时并发的 4 个请求各弹一条错误提示，盖在“重新登录”确认框上                             | 有 `onUnauthorized` 时不再为 401 调用 `onError`    |
| 图表               | 门店排行里“其他门店”超过 1 万写成“¥1.3万”，其余写成“¥9,139.00”，同一张图两种写法              | 排行标签按最大值统一单位（`scaleBy`）              |
| 图表               | 每小时订单只有 0–2 单时，纵轴出现“0、1、1、2、2”                                              | 计数类指标的坐标轴最小间隔为 1                     |
| 大屏地图           | 下钻后没有数据的街区标签显示“北区1街区 -”                                                     | 没有数值时只显示名称                               |

### 项目层面的做法

这些不是组件库的问题，但每个项目都会遇到，写在这里供参考：

- **首页重定向要等权限加载**：`redirect: () => firstAllowedPage()` 在路由守卫之前执行，此时权限还是空的，会跳到 403。把它放进 `beforeEach`，在 `getInfo` 之后计算。
- **会话过期只问一次，且不要等待**：多个请求会同时失败，用一个标记只弹一次确认框；`onUnauthorized` 里不要 `await` 用户的选择，否则第一个请求会一直挂起。
- **SSE 不能带 Authorization 头**：把 token 放在 URL 上，`url` 写成函数，每次重连读取最新的 token。
- **选择器选项保留停用项**：搜索结果里的停用账号标为 `disabled`（可见但不能选），由停用账号管理的门店仍能通过 `resolve` 显示店长姓名，而不是 ID。
- **Element Plus 的分组菜单**：`ElMenu` 里放 `ElMenuItemGroup` 会破坏 `menubar` 的 ARIA 结构（axe 报 `aria-required-children`），项目改用普通的导航链接。
- **没有 transform 的表单**提交时可以直接用类型完整的 `form.model`；`getPayload()` 的类型是 `Recordable`，因为 `transform` 可能改变键名。

### 契约 v5 至 v7 补上的

第一轮验证发现的缺口里，下面几项已由[契约 v5](./adr-0006-fields-and-table)、[v6](./adr-0007-drawer-page-and-status) 与 [v7](./adr-0008-sub-table) 提供，项目也随之改写：

| 需要                       | 第一轮的写法                                                               | 现在                                                                           |
| -------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 远程搜索选择（店长）       | 一次加载全部用户，停用的标为 `disabled`                                    | `remoteSelect`：按昵称搜索用户接口，编辑时用 `GET /system/user/{id}` 回显      |
| 密码输入（登录、新增用户） | `fieldProps: { type: 'password', showPassword: true }`，属性名各 UI 库不同 | `password` 字段；新增用户必填，编辑时隐藏，列表与详情不显示                    |
| 订单排序                   | 无                                                                         | 金额与下单时间可排序，默认按下单时间倒序（RuoYi 的 `orderByColumn` / `isAsc`） |
| 行内状态开关（用户启停用） | `cell-status` 插槽 + `ElSwitch` + `ElMessageBox`，操作后重新加载整页       | `HsStatusSwitch`：确认后立即显示新状态，失败回滚，不再重新加载                 |
| 门店的编辑与详情           | 弹窗                                                                       | 独立路由页面（`mode="page"` + `HsCrudForm`），刷新、分享后仍是同一家门店       |
| 订单详情里的商品明细表     | `ElDrawer` 里另放一个 `ElTable`                                            | 订单 schema 的 `items` 子表格，`HsDescriptions` 以只读表格显示                 |

`tests/e2e/store-ops.spec.ts` 相应增加了新增用户必须填写密码、门店编辑时按 id 回显店长、订单按金额排序、门店详情页刷新后不变、店长打开编辑页得到 403 等用例。

### 确认需要、尚未提供

项目里用手写代码补上的能力，印证了路线图中延后的组件确有需要：

| 需要             | 项目里的写法                              | 对应的待办                                   |
| ---------------- | ----------------------------------------- | -------------------------------------------- |
| 金额等格式的推断 | 生成后手工加 `table: { format: 'money' }` | 代码生成：从 `format` 或扩展字段推断显示格式 |
