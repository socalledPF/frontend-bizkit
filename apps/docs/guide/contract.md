# 适配器契约

::: tip 状态
当前版本 **v4**（2026-10-17）。Element Plus 与 Naive UI 实现了全部 PC 组件，Vant 实现了全部移动端组件，三者都通过同一套一致性测试。

| 版本 | 日期       | 变化                                                                   | 决策                                        |
| ---- | ---------- | ---------------------------------------------------------------------- | ------------------------------------------- |
| v1   | 2026-10-17 | 字段、反馈服务与 PC 复合组件                                           | [ADR-0001](./adr-0001-adapter-architecture) |
| v2   | 2026-10-17 | 新增移动端列表 `ProList`（移动端必需）；明确移动端组件的单列与底部弹层 | [ADR-0002](./adr-0002-mobile-list)          |
| v3   | 2026-10-17 | 新增内置字段类型 `upload`                                              | [ADR-0003](./adr-0003-upload-field)         |
| v4   | 2026-10-17 | 新增按钮原语 `Button`（两端必需），页面级组件因此可以跨 UI 库          | [ADR-0004](./adr-0004-button-and-pages)     |

:::

契约描述的是**适配器必须实现什么**：字段组件、复合组件和反馈服务的 props、事件、插槽与可观察行为。业务代码使用的 `useForm`、`useTable`、`Biz*` 组件的 API 另按 semver 管理。

## 版本规则

- `@bizkit/vue` 导出 `CONTRACT_VERSION`（当前为 `4`）。适配器用**字面量**声明自己实现的版本：`contract: 4`。不要引用 `CONTRACT_VERSION`，否则任何版本都会自动“匹配”。
- `createBizKit` 在版本不一致时直接抛错，尽早暴露不兼容的组合。
- 只有当适配器**必须修改**才能保持一致时才升级版本：新增必须实现的字段类型或组件、改变一致性测试断言的行为、修改已有 props/事件/插槽的含义。升级需要一份 ADR、一个破坏性 changeset（1.0 之前为 minor，之后为 major），并同步更新三个官方适配器。
- 不需要适配器改动的变化（`useForm` 新增方法、新的展示格式、文档）不升级契约版本。

## UIAdapter

```ts
interface UIAdapter {
  readonly name: string
  readonly contract: number // 字面量，当前为 4
  readonly platform: 'pc' | 'mobile'
  readonly fields: Partial<Record<ValueType, Component>> // 必须覆盖 BUILTIN_VALUE_TYPES
  readonly feedback: AdapterFeedback
  readonly components?: Partial<Record<ProComponentName, Component>>
  install?(app: App, kit: BizKitContext): void
}
```

| 平台     | 必须实现的组件                                                              |
| -------- | --------------------------------------------------------------------------- |
| `pc`     | Button、Provider、ProForm、QueryForm、**ProTable**、Descriptions、ModalForm |
| `mobile` | Button、Provider、ProForm、QueryForm、**ProList**、Descriptions、ModalForm  |

PC 适配器可以额外实现 `ProList`，移动端适配器可以额外实现 `ProTable`，但不作要求。移动端的 ProForm、Descriptions 为单列（忽略 `columns` 与字段 `span`），ModalForm 渲染为底部弹层（忽略 `width` 与 `columns`）。

## 字段组件

用 `defineProps(fieldComponentProps)` 和 `defineEmits(fieldComponentEmits)` 声明。

| Prop          | 类型                      | 语义                                               |
| ------------- | ------------------------- | -------------------------------------------------- |
| `modelValue`  | 任意（由 valueType 决定） | `undefined` 与 `null` 都表示空                     |
| `options`     | `FieldOption[]`           | 选项类控件的选项；`disabled` 的选项不可选          |
| `placeholder` | `string`                  | 未传时不显示任何占位文本（包括 UI 库的默认文案）   |
| `label`       | `string`                  | 必须成为原生控件或控件组的无障碍名称               |
| `disabled`    | `boolean`                 | 不可交互，且不回写                                 |
| `loading`     | `boolean`                 | 选项加载中；选项类控件显示加载状态                 |
| `readonly`    | `boolean`                 | 以 `useDisplayText` 的文本展示（开关为禁用态开关） |
| `fieldProps`  | `Record<string, unknown>` | 原样透传给 UI 库组件；契约 props 优先              |

事件：`update:modelValue(value)`。

行为：

- 挂载时绝不回写模型；
- 值的形状必须符合下表（例如日期永远是 `YYYY-MM-DD` 字符串、清空数字为 `null`）；
- 只读文本与 `useDisplayText` 完全一致，空值为 `-`。

| valueType   | 值                                     | valueType  | 值             |
| ----------- | -------------------------------------- | ---------- | -------------- |
| `text`      | `string`                               | `select`   | 选项值         |
| `textarea`  | `string`                               | `radio`    | 选项值         |
| `number`    | `number \| null`                       | `checkbox` | 选项值数组     |
| `switch`    | `boolean`                              | `date`     | `'YYYY-MM-DD'` |
| `dateRange` | `['YYYY-MM-DD', 'YYYY-MM-DD']`         |            |                |
| `upload`    | `UploadItem[]`（只含已上传完成的文件） |            |                |

### upload

- 用 `useUpload(props, emit)` 驱动：它从 `fieldProps` 读取 `accept`、`maxSize`（MB）、`maxCount`、`listType`（`text` / `picture`）、`multiple`，这些键不得透传给 UI 库，其余 `fieldProps` 才透传；
- 文件通过 `<input type="file">` 选取，交给 `choose(files)`；数量、类型、大小由 headless 层统一校验并通过反馈服务提示，适配器不得使用 UI 库自己的限制（例如 Vant 的 `max-count` 会在校验前截掉文件）；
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

所有复合组件用 `@bizkit/vue` 导出的 props 对象声明（`buttonProps`、`proFormProps`、`queryFormProps`、`proTableProps`、`proListProps`、`descriptionsProps`、`modalFormProps`），文案一律来自 kit 的语言（`kit.t`），不使用 UI 库自己的文案。

### Button

页面级组件（`BizCrudPage`、`BizImportDialog`）的工具栏、行操作和弹窗附加操作都通过它渲染。用 `defineProps(buttonProps)` 与 `defineEmits(buttonEmits)` 声明。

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

行为：显示 `field.error`；必填字段显示必填标记；显示 `field.tooltip`；把 `field.optionsLoading` 传给控件的 `loading`。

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

| Prop           | 默认                | 语义                    |
| -------------- | ------------------- | ----------------------- |
| `table`        | 必填                | `useTable` 控制器       |
| `schema`       | 必填                | 使用 `table` 视图       |
| `rowKey`       | `'id'`              | 字段名或 `(row) => key` |
| `selection`    | `false`             | 显示勾选列              |
| `pagination`   | `true`              | 显示分页器              |
| `pageSizes`    | `[10, 20, 50, 100]` |                         |
| `actionsWidth` | `160`               | 操作列宽度              |

插槽：`cell-<prop>`（`{ row, value, field, index }`）、`actions`（`{ row, index }`，存在时追加右侧固定的操作列）、`toolbar`。事件：`selection-change(rows)`。

行为：单元格按 `useSchemaView` 展示（带色调的选项显示为标签）；空数据显示 `common.empty`；分页器显示 `table.total` 文案，翻页与改页大小调用控制器；勾选框、分页器输入都必须有无障碍名称。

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

`schema`（使用 `detail` 视图）、`data`、`columns`（默认 `2`）、`title`、`labelWidth`。插槽 `item-<prop>`（`{ value, field, data }`）。

### ModalForm

| Prop                               | 默认                 | 语义                       |
| ---------------------------------- | -------------------- | -------------------------- |
| `open`（`v-model:open`）           | `false`              |                            |
| `form`                             | 必填                 | `useForm` 控制器           |
| `title`                            |                      | 同时作为对话框的无障碍名称 |
| `submit`                           |                      | `(payload) => unknown`     |
| `readonly`                         | `false`              | 只显示“关闭”按钮           |
| `width` / `columns` / `labelWidth` | `560` / `1` / 自适应 |                            |
| `submitText` / `cancelText`        | kit 文案             |                            |

事件：`update:open`、`success(payload)`。插槽同 `ProForm`。

行为：提交按钮调用 `form.submit(submit)`；校验失败或 `submit` reject 时保持打开；成功时先触发 `success` 再关闭；关闭后清除错误。

## 一致性验证

`runAdapterConformance(createAdapter, driver)` 与 `runProConformance(createAdapter, driver)` 是本契约的可执行版本，见[适配器契约](./adapter-contract#一致性测试)。浏览器层面由 `tests/e2e` 用同一份基于角色和名称的用例覆盖所有 playground，并用 axe 检查。
