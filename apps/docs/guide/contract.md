# 适配器契约

::: tip 状态
当前版本 **v7**（2026-10-22），**冻结到[路线图](./roadmap)的 M1 结束**：期间只修缺陷，需要适配器改动的需求记入 v8 候选，一次升级。Element Plus 与 Naive UI 实现了全部 PC 组件，Vant 实现了全部移动端组件，三者都通过同一套一致性测试。Naive UI 停在 v7，不参与 v8（见[路线图](./roadmap)的 M2）。

| 版本 | 日期       | 变化                                                                                                     | 决策                                          |
| ---- | ---------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| v1   | 2026-10-17 | 字段、反馈服务与 PC 复合组件                                                                             | [ADR-0001](./adr-0001-adapter-architecture)   |
| v2   | 2026-10-17 | 新增移动端列表 `ProList`（移动端必需）；明确移动端组件的单列与底部弹层                                   | [ADR-0002](./adr-0002-mobile-list)            |
| v3   | 2026-10-17 | 新增内置字段类型 `upload`                                                                                | [ADR-0003](./adr-0003-upload-field)           |
| v4   | 2026-10-17 | 新增按钮原语 `Button`（两端必需），页面级组件因此可以跨 UI 库                                            | [ADR-0004](./adr-0004-button-and-pages)       |
| v5   | 2026-10-20 | 新增 8 种内置字段与字段 prop `remote`；`Popover`（PC 必需）；ProTable 的排序、树形数据、合计行、列与密度 | [ADR-0006](./adr-0006-fields-and-table)       |
| v6   | 2026-10-22 | `ModalForm` 新增 `placement: 'drawer'`（PC 必需：右侧抽屉）                                              | [ADR-0007](./adr-0007-drawer-page-and-status) |
| v7   | 2026-10-22 | 新增内置字段 `subTable` 与字段 props `columns`、`errors`；`Descriptions` 只读显示子表格                  | [ADR-0008](./adr-0008-sub-table)              |

:::

契约描述的是**适配器必须实现什么**：字段组件、复合组件和反馈服务的 props、事件、插槽与可观察行为。业务代码使用的 `useForm`、`useTable`、`Hs*` 组件的 API 另按 semver 管理。

## 版本规则

- `@hotshoe/vue` 导出 `CONTRACT_VERSION`（当前为 `7`）。适配器用**字面量**声明自己实现的版本：`contract: 7`。不要引用 `CONTRACT_VERSION`，否则任何版本都会自动“匹配”。
- `createHotshoe` 在版本不一致时直接抛错，尽早暴露不兼容的组合。
- 只有当适配器**必须修改**才能保持一致时才升级版本：新增必须实现的字段类型或组件、改变一致性测试断言的行为、修改已有 props/事件/插槽的含义。升级需要一份 ADR、一个破坏性 changeset（1.0 之前为 minor，之后为 major），并同步更新三个官方适配器。
- 不需要适配器改动的变化（`useForm` 新增方法、新的展示格式、文档）不升级契约版本。

## UIAdapter

```ts
interface UIAdapter {
  readonly name: string
  readonly contract: number // 字面量，当前为 7
  readonly platform: 'pc' | 'mobile'
  readonly fields: Partial<Record<ValueType, Component>> // 必须覆盖 BUILTIN_VALUE_TYPES
  readonly feedback: AdapterFeedback
  readonly components?: Partial<Record<ProComponentName, Component>>
  install?(app: App, kit: HotshoeContext): void
}
```

| 平台     | 必须实现的组件                                                                           |
| -------- | ---------------------------------------------------------------------------------------- |
| `pc`     | Button、**Popover**、Provider、ProForm、QueryForm、**ProTable**、Descriptions、ModalForm |
| `mobile` | Button、Provider、ProForm、QueryForm、**ProList**、Descriptions、ModalForm               |

PC 适配器可以额外实现 `ProList`，移动端适配器可以额外实现 `ProTable` 与 `Popover`，但不作要求。移动端的 ProForm、Descriptions 为单列（忽略 `columns` 与字段 `span`），ModalForm 渲染为底部弹层（忽略 `width` 与 `columns`）。

## 字段组件

用 `defineProps(fieldComponentProps)` 和 `defineEmits(fieldComponentEmits)` 声明。表单组件用 `v-bind="fieldBindings(form, field, { readonly })"` 渲染 `HsField`，字段的全部 props（包括以后新增的）就都会传到控件。

| Prop          | 类型                      | 语义                                                          |
| ------------- | ------------------------- | ------------------------------------------------------------- |
| `modelValue`  | 任意（由 valueType 决定） | `undefined` 与 `null` 都表示空                                |
| `options`     | `FieldOption[]`           | 选项类控件的选项；`disabled` 的选项不可选                     |
| `placeholder` | `string`                  | 未传时不显示任何占位文本（包括 UI 库的默认文案）              |
| `label`       | `string`                  | 必须成为原生控件或控件组的无障碍名称                          |
| `disabled`    | `boolean`                 | 不可交互，且不回写                                            |
| `loading`     | `boolean`                 | 选项加载中；选项类控件显示加载状态                            |
| `readonly`    | `boolean`                 | 以 `useDisplayText` 的文本展示（开关为禁用态开关）            |
| `fieldProps`  | `Record<string, unknown>` | 原样透传给 UI 库组件；契约 props 优先                         |
| `remote`      | `FieldRemote`             | `remoteSelect` 的后端搜索（已绑定表单模型），其他类型忽略     |
| `columns`     | `FieldSchema[]`           | `subTable` 一行的字段，其他类型忽略                           |
| `errors`      | `Record<string, string>`  | `subTable` 单元格的错误，键为 `<行序号>.<prop>`，其他类型忽略 |

事件：`update:modelValue(value)`。

行为：

- 挂载时绝不回写模型；
- 值的形状必须符合下表（例如日期永远是 `YYYY-MM-DD` 字符串、清空数字为 `null`）；
- 只读文本与 `useDisplayText` 完全一致，空值为 `-`。

| valueType       | 值                             | valueType      | 值                                     |
| --------------- | ------------------------------ | -------------- | -------------------------------------- |
| `text`          | `string`                       | `select`       | 选项值                                 |
| `textarea`      | `string`                       | `radio`        | 选项值                                 |
| `number`        | `number \| null`               | `checkbox`     | 选项值数组                             |
| `switch`        | `boolean`                      | `multiSelect`  | 选项值数组                             |
| `password`      | `string`                       | `treeSelect`   | 任一节点的值                           |
| `date`          | `'YYYY-MM-DD'`                 | `cascader`     | 从根到叶子的值路径                     |
| `dateRange`     | `['YYYY-MM-DD', 'YYYY-MM-DD']` | `remoteSelect` | 选项值                                 |
| `datetime`      | `'YYYY-MM-DD HH:mm:ss'`        | `time`         | `'HH:mm:ss'`                           |
| `datetimeRange` | `['YYYY-MM-DD HH:mm:ss', ...]` | `upload`       | `UploadItem[]`（只含已上传完成的文件） |
| `subTable`      | 行对象数组                     |                |                                        |

### password

- 渲染原生 `<input type="password">`，并提供切换明文的控件（切换后 `type="text"`）；
- 只读时显示 `••••••`（空值为 `-`），**绝不**显示值本身。

### treeSelect 与 cascader

- 选项通过 `FieldOption.children` 组成树，值在整棵树内唯一；
- `treeSelect` 的任一未禁用节点都可以选，嵌套节点的名称在展开之前就能显示；
- `cascader` 只能选到叶子，值是从根到叶子的路径（例如 `['44', '4403', '440305']`），只读文本为各级名称以 `/` 连接。UI 库以叶子为值时（Naive、Vant），由适配器换算成路径。

### subTable

- 用 `useSubTable(props, emit)` 驱动：它给出行与稳定的行 key、每列的表头（含必填标记）、每个单元格的 `HsField` 绑定（无障碍名称为“{列名}（第 n 行）”）、错误、只读文本，以及 `add()`、`remove(index)`、`update(index, prop, value)`，每次都发出新数组；
- PC 为表格，移动端为逐行卡片；每行有名为 `subTable.remove`（“删除第 n 行”）的删除按钮，下方有名为 `subTable.add`（“添加一行”）的添加按钮；`fieldProps.minRows` / `maxRows` 达到时禁用对应按钮，这两个键不透传；
- 单元格的错误来自 `errors`，显示在该单元格下方；
- 只读时显示 `detail` 分面的文本，没有输入与按钮；禁用时单元格不可编辑、没有按钮；
- 根节点为 `role="group"`，以 `label` 为名称；宽表格在自己的容器里横向滚动，不撑宽页面。

### remoteSelect

- 用 `useRemoteSelect(props)` 驱动：它给出要显示的 `options`、`loading`、只读文本 `text`，以及 `search(keyword)`（输入时调用，已防抖）和 `open()`（打开下拉时调用，首次打开列出空关键字的结果）；
- 选中的值不在已知选项中时，由 `useRemoteSelect` 调用 `remote.resolve` 取名称，控件和只读文本都显示名称而不是值。

### upload

- 用 `useUpload(props, emit)` 驱动：它从 `fieldProps` 读取 `accept`、`maxSize`（MB）、`maxCount`、`listType`（`text` / `picture`）、`multiple`，这些键不得透传给 UI 库，其余 `fieldProps` 才透传；
- 文件通过 `<input type="file">` 选取，交给 `choose(files)`；数量、类型、大小由 headless 层统一校验并通过反馈服务提示，适配器不得使用 UI 库自己的限制（例如 Vant 的 `max-count` 会在校验前截掉文件）；
- `maxCount: 1` 时再次 `choose` 会替换原来的文件，由 `useUpload` 处理；
- 根节点为 `role="group"` 且以 `label` 为名称；每个文件都有名为 `upload.remove`（“删除 {name}”）的删除按钮，失败的文件有名为 `upload.retry` 的重试按钮，上传中显示进度；
- 值只包含上传完成的文件；上传中与失败的文件只存在于组件状态中；
- 只读时显示文件名，禁用时不可选择与删除。

## 反馈服务

```ts
interface AdapterFeedback {
  message(options: { content: string; type: FeedbackType; duration?: number }): void
  confirm(options: Required<ConfirmOptions>): Promise<boolean>
}
```

kit 会先按当前语言补全标题和按钮文案。`confirm` 确认时 resolve `true`，取消或以任何方式关闭时 resolve `false`，**从不 reject**。

## 复合组件

所有复合组件用 `@hotshoe/vue` 导出的 props 对象声明（`buttonProps`、`proFormProps`、`queryFormProps`、`proTableProps`、`proListProps`、`descriptionsProps`、`modalFormProps`），文案一律来自 kit 的语言（`kit.t`），不使用 UI 库自己的文案。

### Button

页面级组件（`HsCrudPage`、`HsImportDialog`）的工具栏、行操作和弹窗附加操作都通过它渲染。用 `defineProps(buttonProps)` 与 `defineEmits(buttonEmits)` 声明。

| Prop         | 默认        | 语义                                                     |
| ------------ | ----------- | -------------------------------------------------------- |
| `type`       | `'default'` | `'default' \| 'primary' \| 'danger'`，映射到 UI 库的类型 |
| `variant`    | `'solid'`   | `'text'` 为链接样式的文字按钮，用于行操作                |
| `size`       | `'default'` | `'default' \| 'small'`                                   |
| `loading`    | `false`     | 显示加载状态                                             |
| `disabled`   | `false`     |                                                          |
| `nativeType` | `'button'`  | 原生 `type` 属性                                         |
| `block`      | `false`     | 占满容器宽度                                             |

默认插槽为按钮文字。事件：`click(event)`。

行为：

- 渲染原生 `<button>`，默认插槽的文字就是它的无障碍名称，加载中也必须保留（Vant 加载时默认隐藏文字，需要 `loading-text`）；
- `disabled` 或 `loading` 时**不触发** `click`，由适配器自己保证，不依赖 UI 库（Naive 加载中仍会触发点击）；
- 禁用状态对辅助技术可见：原生 `disabled` 或 `aria-disabled="true"`。

### Popover（仅 PC）

| Prop                     | 默认           | 语义                                                    |
| ------------------------ | -------------- | ------------------------------------------------------- |
| `open`（`v-model:open`） | `false`        |                                                         |
| `label`                  | 必填           | 触发按钮的文字，也是它的无障碍名称                      |
| `title`                  | `label`        | 面板的无障碍名称                                        |
| `placement`              | `'bottom-end'` | `bottom-start` / `bottom-end` / `top-start` / `top-end` |
| `width`                  | `240`          | 面板宽度                                                |
| `variant` / `size`       | 同 `Button`    | 触发按钮的外观                                          |

默认插槽为面板内容。事件：`update:open`。

行为：

- 触发按钮是原生 `<button>`，带 `aria-haspopup="dialog"` 与反映状态的 `aria-expanded`，点击切换 `open`；
- 面板为 `role="dialog"`，以 `title`（未传时为 `label`）命名；
- 按 Escape（焦点回到触发按钮）或点击面板与按钮以外的地方时，触发 `update:open(false)`；
- 面板渲染在触发按钮旁边，不传送到 `body`，Tab 顺序因此紧跟在触发按钮之后。

`HsTableToolbar`（刷新、密度、列设置）完全由 `Button`、`Popover` 和内置字段组成。

### Provider

无 props。把 kit 的语言同步给 UI 库（分页器、日期面板等内置文案）；配置了 `theme` 时应用主题，未配置时不改变 UI 库的默认外观。

### ProForm

| Prop            | 默认      | 语义                             |
| --------------- | --------- | -------------------------------- |
| `form`          | 必填      | `useForm` 控制器                 |
| `columns`       | `1`       | 栅格列数；字段 `span` 不超过列数 |
| `labelWidth`    | 自适应    | 数字为像素                       |
| `labelPosition` | `'right'` | `'left' \| 'right' \| 'top'`     |
| `readonly`      | `false`   | 全部字段只读，隐藏必填标记与提示 |

插槽：`field-<prop>`（`{ field, model, value, setValue }`，替换控件但保留标签与错误）、`actions`。

行为：显示 `field.error`；必填字段显示必填标记；显示 `field.tooltip`；把 `field.optionsLoading` 传给控件的 `loading`。每个字段所在的行带 `data-prop`（值为 `field.prop`），`focusFirstError` 靠它定位；没有时只是找不到字段，不影响其他功能。

`readonly` 时怎样排版由适配器决定：Element Plus 显示为带边框的详情表格（与 `Descriptions` 一致），Naive UI 与 Vant 保留表单的布局。切换 `readonly` 会重新创建控件，正在上传的文件会取消。

### QueryForm

| Prop            | 默认    | 语义                                 |
| --------------- | ------- | ------------------------------------ |
| `form`          | 必填    | `useForm({ view: 'query' })` 控制器  |
| `columns`       | `4`     | 宽屏最多列数，随容器宽度减少         |
| `collapsedRows` | `1`     | 收起时显示的行数（含操作按钮所在行） |
| `labelWidth`    | 自适应  |                                      |
| `loading`       | `false` | 查询按钮的加载状态                   |

事件：`search(payload)`（`getPayload({ omitEmpty: true })`）；`reset(payload)`（先重置为初始值再触发）。提交表单（如按回车）等同于查询。字段放不下时显示“展开/收起”切换按钮（带 `aria-expanded`），收起时至少保留第一个字段；移动端按钮写作“更多条件”并显示收起的字段数（`useQueryLayout().hiddenCount`）。

### ProTable（仅 PC）

| Prop               | 默认                | 语义                                      |
| ------------------ | ------------------- | ----------------------------------------- |
| `table`            | 必填                | `useTable` 控制器                         |
| `schema`           | 必填                | 使用 `table` 视图                         |
| `rowKey`           | `'id'`              | 字段名或 `(row) => key`                   |
| `selection`        | `false`             | 显示勾选列                                |
| `pagination`       | `true`              | 显示分页器                                |
| `pageSizes`        | `[10, 20, 50, 100]` |                                           |
| `actionsWidth`     | `160`               | 操作列宽度                                |
| `columns`          | 全部列              | 要显示的列（prop）及顺序                  |
| `size`             | `'default'`         | `'small' \| 'default' \| 'large'`，行密度 |
| `summary`          |                     | `(rows) => 值`：合计行，键为 prop         |
| `childrenKey`      | `'children'`        | 行里这个键为数组时，作为可展开的子行      |
| `defaultExpandAll` | `false`             | 每次加载后展开全部子行                    |

插槽：`cell-<prop>`（`{ row, value, field, index }`）、`actions`（`{ row, index }`，存在时追加右侧固定的操作列）、`toolbar`。事件：`selection-change(rows)`。

行为：

- 单元格按 `useSchemaView` 展示（带色调的选项显示为标签）；空数据显示 `common.empty`；分页器显示 `table.total` 文案，翻页与改页大小调用控制器；勾选框、分页器输入都必须有无障碍名称。
- **排序**：`table: { sortable: true }` 的列可排序。表头的排序手势调用 `table.setSort({ prop, order })`（取消排序时为 `undefined`），控制器的 `sort` 在别处改变时表头也随之更新；排序列的表头带 `aria-sort`（`ascending` / `descending`），其余可排序列为 `none`。排序在后端进行，表格不对当前页重新排序。
- **合计行**：`summary` 的值按所在列的展示规则显示（例如字典值显示为名称）；第一个数据列没有值时显示 `table.summary`（“合计”）。
- **树形数据**：子行缩进显示在父行下，可展开收起；`defaultExpandAll` 对每次加载的数据都生效。

### ProList（移动端）

| Prop        | 默认       | 语义                                      |
| ----------- | ---------- | ----------------------------------------- |
| `list`      | 必填       | `useList` 控制器                          |
| `schema`    | 必填       | 使用 `list` 视图（默认继承 `table` 视图） |
| `rowKey`    | `'id'`     | 字段名或 `(row) => key`                   |
| `titleProp` | 第一个字段 | 作为卡片标题的字段                        |

插槽：`item`（`{ row, index }`，替换整张卡片内容）、`cell-<prop>`（`{ row, value, field, index }`）、`actions`（`{ row, index }`）、`toolbar`。

行为：每行一张卡片，标题之外的字段以“标签 + 展示值”列出；滚动到底调用 `list.loadMore()`，下拉调用 `list.refresh()`；全部加载完显示 `list.finished` 文案，失败显示 `list.error` 文案且点击后重试，无数据显示 `common.empty`。

### Descriptions

`schema`（使用 `detail` 视图）、`data`、`columns`（默认 `2`）、`title`、`labelWidth`。插槽 `item-<prop>`（`{ value, field, data }`）。`subTable` 字段占满一整行，以只读的 `subTable` 控件显示其中的行。把 `data` 作为 `useSchemaView` 的第三个参数传入，字段的 `visible` 才能按当前记录判断。

### ModalForm

| Prop                               | 默认                 | 语义                                          |
| ---------------------------------- | -------------------- | --------------------------------------------- |
| `open`（`v-model:open`）           | `false`              |                                               |
| `form`                             | 必填                 | `useForm` 控制器                              |
| `title`                            |                      | 同时作为对话框的无障碍名称                    |
| `placement`                        | `'dialog'`           | `'drawer'`：PC 上从右侧滑出的抽屉；移动端忽略 |
| `submit`                           |                      | `(payload) => unknown`                        |
| `readonly`                         | `false`              | 只显示“关闭”按钮                              |
| `width` / `columns` / `labelWidth` | `560` / `1` / 自适应 |                                               |
| `submitText` / `cancelText`        | kit 文案             |                                               |

事件：`update:open`、`success(payload)`。插槽同 `ProForm`。

行为：提交按钮调用 `form.submit(submit)`；校验失败或 `submit` reject 时保持打开；成功时先触发 `success` 再关闭；关闭后清除错误。保存期间用户可以关闭对话框：这次保存成功后仍触发 `success`，但不再触发 `update:open`，以免关掉用户后来打开的对话框。适配器直接使用 `useModalForm(props, emit)` 返回的 `submit` 即可满足这些要求。

`placement: 'drawer'`（仅 PC）：贴着视口右边缘显示，宽度为 `width`、最多与视口同宽；与对话框一样是以 `title` 命名的 `role="dialog"`，提交、取消、校验与关闭行为相同。移动端无论哪种都渲染为底部弹层。

## 一致性验证

`runAdapterConformance(createAdapter, driver)` 与 `runProConformance(createAdapter, driver)` 是本契约的可执行版本，见[适配器契约](./adapter-contract#一致性测试)。浏览器层面由 `tests/e2e` 用同一份基于角色和名称的用例覆盖所有 playground，并用 axe 检查。
