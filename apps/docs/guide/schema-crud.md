# Schema 与增删改查

## 字段 schema

```ts
interface FieldSchema<M> {
  prop: keyof M
  label: string
  valueType?: ValueType // 默认 'text'
  placeholder?: string // 默认按类型生成“请输入/请选择{label}”
  options?: FieldOption[] | ((ctx: { model: M }) => Promise<FieldOption[]>) // 树形选项用 children
  remote?: RemoteOptions<M> // remoteSelect 的后端搜索，见下文
  columns?: FieldSchema[] // subTable 一行的字段，见下文
  dict?: string // 通过 createHotshoe({ dict }) 加载并缓存
  dependencies?: (keyof M)[] // 依赖变化时清空本字段并重新加载 options
  defaultValue?: unknown
  rules?: FieldRule<M>[]
  fieldProps?: Record<string, unknown> // 原样透传给 UI 库组件
  visible?: boolean | ((model: M) => boolean)
  disabled?: boolean | ((model: M) => boolean)
  transform?: (value, model: M) => Record<string, unknown> // 提交时把本字段替换成返回的键
  parse?: (record) => unknown // transform 的反向：用记录填充表单（编辑、详情）时读取本字段的值
  query?: boolean | QueryFacet // 查询表单：默认不包含
  table?: boolean | ColumnFacet // 表格列：默认包含
  list?: boolean | ListFacet // 移动端卡片：默认继承 table
  form?: boolean | FormFacet // 编辑表单：默认包含
  detail?: boolean | DetailFacet // 详情：默认包含
}
```

分面（facet）是视图级覆盖：`query: { valueType: 'dateRange' }` 让同一个字段在查询表单里变成日期范围，`table: { width: 120, format: 'money', sortable: true }` 只影响表格列。查询视图会自动去掉 `rules`、`disabled` 和表单默认值。`list` 视图默认沿用 `table` 的包含规则与设置，只需写与表格不同的部分，例如 `list: false` 在手机卡片上隐藏编号。

`transform` 写在字段上时，查询和编辑表单都会使用。日期既能编辑又按范围查询时，把它写在 `query` 里，否则编辑表单提交时这个日期会丢失：

```ts
{
  prop: 'validUntil',
  label: '合同结束日期',
  valueType: 'date',
  query: {
    valueType: 'dateRange',
    transform: ruoyiDateRange('beginValidUntil', 'endValidUntil')
  }
}
```

后端格式与表单格式不同时，`transform` 负责提交方向，`parse` 负责回填方向。例如后端只保存一张图片的 URL，而上传字段的值是文件列表：

```ts
{
  prop: 'photo',
  label: '门店照片',
  valueType: 'upload',
  fieldProps: { accept: 'image/*', maxCount: 1, listType: 'picture' },
  parse: (record) => (record.photo ? [{ name: '门店照片', url: String(record.photo) }] : []),
  transform: (value) => ({ photo: (value as UploadItem[])[0]?.url ?? '' })
}
```

`parse` 只在用一条记录填充表单时调用（`form.reset(row)`、编辑与详情弹窗）；新建时使用 `defaultValue`。返回 `undefined` 表示沿用记录里的原值。

### 内置字段类型

| valueType       | 值类型                         | 说明                                                                           |
| --------------- | ------------------------------ | ------------------------------------------------------------------------------ |
| `text`          | `string`                       |                                                                                |
| `textarea`      | `string`                       |                                                                                |
| `password`      | `string`                       | 可切换明文；只读与详情只显示 `••••••`                                          |
| `number`        | `number \| null`               | 清空时为 `null`                                                                |
| `switch`        | `boolean`                      |                                                                                |
| `select`        | 选项值                         | 移动端为底部弹出 Picker                                                        |
| `multiSelect`   | 选项值数组                     | 下拉多选；移动端为带确认的复选列表                                             |
| `radio`         | 选项值                         |                                                                                |
| `checkbox`      | 选项值数组                     |                                                                                |
| `treeSelect`    | 任一节点的值                   | 选项用 `children` 组成树，父节点也能选；移动端为缩进的单列                     |
| `cascader`      | 从根到叶子的值路径             | 例如省市区 `['44', '4403', '440305']`，只能选到叶子                            |
| `remoteSelect`  | 选项值                         | 按关键字搜索后端，见下文                                                       |
| `date`          | `'YYYY-MM-DD'`                 |                                                                                |
| `dateRange`     | `['YYYY-MM-DD', ...]`          | 移动端为 Calendar                                                              |
| `datetime`      | `'YYYY-MM-DD HH:mm:ss'`        | 移动端为日期、时间两页的选择器，`fieldProps.picker` 用于日期页（如 `minDate`） |
| `datetimeRange` | `['YYYY-MM-DD HH:mm:ss', ...]` |                                                                                |
| `time`          | `'HH:mm:ss'`                   |                                                                                |
| `upload`        | `UploadItem[]`                 | 限制写在 `fieldProps`，见[宿主能力](./host-capabilities#上传)                  |
| `subTable`      | 行对象数组                     | 订单明细这类可增删的行，见下文                                                 |

### 远程搜索

选项太多、不能一次加载时（用户、门店、商品），用 `remoteSelect`：

```ts
{
  prop: 'managerId',
  label: '店长',
  valueType: 'remoteSelect',
  remote: {
    // 打开下拉时以 '' 调用一次，之后随输入调用（默认防抖 300 ms，新的搜索会中止旧的）
    search: (keyword, { signal }) => userApi.options({ nickName: keyword }, { signal }),
    // 编辑时已保存的值不在搜索结果里，用它取名称
    resolve: (ids, { signal }) => userApi.options({ userIds: ids.join(',') }, { signal })
  }
}
```

`search` 与 `resolve` 的上下文里还有 `model`（当前表单值），可以按其他字段过滤，例如只搜当前门店的员工。选中项在之后的搜索结果里消失时，名称仍然保留。表格与详情里，`remoteSelect` 列只能显示已知选项的名称，通常改为显示记录里的名称字段（`table: { format: (_, row) => row.managerName }`）。

### 子表格

一条记录带若干行（订单与商品明细、报销单与费用行）时，用 `subTable`。值是行对象的数组，`columns` 写一行的字段：

```ts
const itemColumns = defineSchema<OrderItem>([
  {
    prop: 'productId',
    label: '商品',
    valueType: 'select',
    dict: 'product',
    rules: [{ required: true }]
  },
  { prop: 'price', label: '单价', valueType: 'number', rules: [{ required: true }, { min: 0 }] },
  { prop: 'quantity', label: '数量', valueType: 'number', defaultValue: 1, table: { width: 100 } },
  { prop: 'remark', label: '备注', visible: (row) => row.quantity > 10 }
])

defineSchema<Order>([
  { prop: 'customer', label: '客户', rules: [{ required: true }] },
  {
    prop: 'items',
    label: '商品明细',
    valueType: 'subTable',
    columns: itemColumns,
    defaultValue: [],
    rules: [{ required: true }, { max: 50 }], // 至少一行、最多 50 行
    fieldProps: { maxRows: 50 } // 到达上限时禁用“添加一行”
  }
])
```

- **编辑**：PC 为表格，移动端为逐行卡片；“添加一行”使用各列的默认值，每行有“删除第 n 行”。子表格在表单里占满一整行。
- **校验**：字段本身的规则作用于整个数组（`required`、`min` / `max` 为行数），列的规则作用于每个单元格，并以这一行作为模型（`visible`、`disabled`、`validator` 拿到的是行）。单元格的错误在 `form.errors` 里的键为 `items.0.price`，显示在单元格下方；改正后自动重新校验。
- **载荷与回填**：提交时每一行去掉隐藏的单元格并执行列的 `transform`；从记录填充时每一行补默认值并执行列的 `parse`。
- **只读**：详情（`HsDescriptions`、只读表单）用列的 `detail` 分面显示为表格，例如 `detail: { format: 'money' }`。
- 列的选项（`options`、`dict`）每列加载一次，所有行共用；`remoteSelect` 列搜索时，`search` / `resolve` 拿到的 `model` 是所在的那一行。暂不支持按行加载的选项和行的拖拽排序。

### 校验规则

```ts
interface FieldRule<M> {
  required?: boolean
  min?: number // 字符串/数组为长度，数字为数值
  max?: number
  pattern?: RegExp
  format?: 'email' | 'mobile' | 'url'
  validator?: (value, model: M) => boolean | string | void | Promise<...> // false 或字符串表示失败
  revalidateOn?: (keyof M)[] // validator 读取的其他字段，它们变化时也重新校验
  message?: string // 覆盖默认文案
}
```

两个字段互相比较时，用 `revalidateOn` 写明另一个字段，否则改了另一边，这边的错误还留着：

```ts
{
  prop: 'max',
  label: '上限',
  valueType: 'number',
  rules: [
    {
      validator: (value, { min }) => Number(value) > min || '必须大于下限',
      revalidateOn: ['min']
    }
  ]
}
```

规则在内核执行，三端行为与文案完全一致。字段第一次被校验之前不会实时报错；校验过一次之后，值一变化就重新校验。隐藏字段不参与校验，也不会出现在提交载荷里。

## useForm

```ts
const form = useForm({ schema, view: 'form', initialValues })
```

| 成员                         | 说明                                                         |
| ---------------------------- | ------------------------------------------------------------ |
| `model`                      | 响应式模型（保留 schema 以外的键，如 `id`）                  |
| `fields`                     | 已解析的可见字段：选项、禁用、必填、占位符、错误都已计算好   |
| `errors`                     | `{ [prop]: message }`                                        |
| `submitting` / `dirty`       | 提交中 / 与初始值不同                                        |
| `setValue` / `setValues`     | 写值；`setValues` 不会触发依赖字段的清空                     |
| `validate` / `validateField` | 返回 `Promise<boolean>`；过期的异步校验结果会被丢弃          |
| `reset(values?)`             | 回到初始值，或以 `values` 作为新的初始值                     |
| `getPayload({ omitEmpty })`  | 应用 `transform`、去掉隐藏字段后的载荷                       |
| `submit(handler)`            | 校验 → 调用 handler → 返回是否成功；进行中重复调用返回 false |

控制器是响应式对象，模板里可以直接写 `form.submitting`、`form.fields`。

### 分组与定位错误

字段多的表单用 `formSection(form, props)` 分成几组显示。数据、校验和提交仍是同一张表单，每组只显示列出的字段，顺序按 schema：

```vue
<script setup lang="ts">
const root = ref<HTMLElement>()
const form = useForm({ schema })
const basic = formSection(form, ['name', 'phone'])
const limits = formSection(form, ['min', 'max'])

async function save() {
  if (!(await form.submit(update))) await focusFirstError(form, root.value)
}
</script>

<template>
  <div ref="root">
    <h2>基本信息</h2>
    <HsProForm :form="basic" />
    <h2>取值范围</h2>
    <HsProForm :form="limits" />
  </div>
</template>
```

`focusFirstError(form, root)` 把页面上第一个有错误的字段滚动到可见处，并聚焦它的控件；子表格会定位到出错的单元格。`root` 是包住整张表单的元素，没有找到时返回 `false`。

## useTable

```ts
const table = useTable<User>({
  request: (params, { signal }) => api.list(params, { signal }),
  params: () => query.getPayload({ omitEmpty: true }),
  pageSize: 20,
  fieldMap: { pageNum: 'current', pageSize: 'size', list: 'records', total: 'total' } // 可选
})
```

默认识别 `{ rows, total }`（RuoYi）、`{ list, total }`、`{ data: { list, total } }` 与数组响应，也可以传 `responseAdapter`。新请求会中止并忽略之前未完成的请求。`load`、`search`、`setPage` 等方法从不 reject，错误写入 `table.error` 并调用 `onError`。当前页已经没有数据（例如删除了末页的最后一行）而 `total` 表明前面还有数据时，会自动回到现在的最后一页。

### 排序

列写 `table: { sortable: true }` 后，用户点击表头时由控制器向后端请求排序后的数据，并回到第一页：

```ts
const table = useTable({
  request: api.list,
  defaultSort: { prop: 'createTime', order: 'desc' }, // 可选
  // 默认发送 RuoYi 的 { orderByColumn: prop, isAsc: 'asc' | 'desc' }；其他后端自己映射：
  sortParams: ({ prop, order }) => ({ sort: `${prop},${order}` })
})

table.sort // { prop, order } 或 undefined
table.setSort({ prop: 'userName', order: 'asc' }) // undefined 取消排序
```

`useList`（移动端）同样接受 `defaultSort`、`sortParams`，并提供 `sort`、`setSort`。

### 修改已加载的行

表格与列表的行不是深度响应式的，直接改 `row.status` 不会刷新单元格。保存了某一行的值（例如行内状态开关）之后，用 `table.updateRow(row, { status: '1' })`（列表为 `list.updateRow`）以修改后的副本替换这一行，单元格、编辑弹窗与详情都会看到新值。树形数据的子行同样适用；子行不在 `children` 里时，给 `useTable` 传与 `HsProTable` 相同的 `childrenKey`。

## useList（移动端）

```ts
const list = useList<User>({
  request: (params, { signal }) => api.list(params, { signal }),
  params: () => query.getPayload({ omitEmpty: true }),
  pageSize: 10
})
```

数据按页追加：`loadMore()` 加载下一页（加载中或已加载完时忽略），`refresh()` 重新加载第一页并在返回后替换数据（下拉刷新），`search()` 立即清空后加载第一页。`finished` 表示已全部加载；失败写入 `list.error`，下一次 `loadMore()` 会重试。

## Pro 组件

| 组件             | 绑定                      | 插槽                                        | 事件                       |
| ---------------- | ------------------------- | ------------------------------------------- | -------------------------- |
| `HsProForm`      | `form`                    | `field-<prop>`、`actions`                   |                            |
| `HsQueryForm`    | `form`（query 视图）      | `field-<prop>`                              | `search(payload)`、`reset` |
| `HsProTable`     | `table`、`schema`         | `cell-<prop>`、`actions`、`toolbar`         | `selection-change(rows)`   |
| `HsProList`      | `list`、`schema`          | `item`、`cell-<prop>`、`actions`、`toolbar` |                            |
| `HsDescriptions` | `schema`、`data`          | `item-<prop>`                               |                            |
| `HsModalForm`    | `form`、`v-model:open`    | 同 `HsProForm`                              | `success(payload)`         |
| `HsTableToolbar` | `table`、`settings`       | 默认插槽（左侧的业务按钮）                  |                            |
| `HsPopover`      | `v-model:open`、`label`   | 默认插槽（面板内容）                        |                            |
| `HsStatusSwitch` | `v-model`、`request`      |                                             | `change(value)`            |
| `HsCrudForm`     | `schema`、`api`、`record` | `field-<prop>`、`actions`                   | `saved(payload)`、`cancel` |
| `HsProvider`     |                           | 默认插槽                                    |                            |

`field-<prop>` 插槽参数为 `{ field, model, value, setValue }`，用来替换某个字段的控件而保留布局、标签和错误展示。`HsModalForm` 的 `submit` resolve 后自动关闭；reject 时保持打开（错误通常已由请求层提示）；`placement="drawer"` 在 PC 上改为右侧抽屉。`HsStatusSwitch` 与 `HsCrudForm` 见[一键页面](./crud-page#行内状态开关)。

`@hotshoe/element-plus` 另外导出两个只用于 PC 的组件，样子与表格里的相同：

- `HsDictTag`：带颜色的字典标签，`<HsDictTag type="sys_normal_disable" :value="row.status" />`；值可以是数组。
- `HsPagination`：分页条，用于卡片墙这类不用 `HsProTable` 的列表，`<HsPagination :table="table" :page-sizes="[12, 24, 48]" />`；`page-sizes` 为空数组时不显示每页条数。

`HsQueryForm` 按容器宽度自动减少列数，收起时至少保留第一个字段，并把操作按钮放在当前行最后一格。

### 表格的其他能力

`HsProTable` 还接受：

| Prop               | 说明                                                                            |
| ------------------ | ------------------------------------------------------------------------------- |
| `columns`          | 要显示的列及顺序，例如 `['userName', 'phonenumber']`；默认为 table 视图的全部列 |
| `size`             | `'small' \| 'default' \| 'large'`，行密度                                       |
| `summary`          | `(rows) => ({ amount: 1234.5 })`：合计行，值按所在列的格式显示                  |
| `childrenKey`      | 默认 `'children'`：行里这个键是数组时显示为可展开的子行                         |
| `defaultExpandAll` | 每次加载后展开全部子行                                                          |

树形数据通常由后端返回平铺列表，用 `@hotshoe/utils` 的 `listToTree` 组装，例如 RuoYi 部门：`listToTree(rows, { idKey: 'deptId', parentKey: 'parentId' })`，并关闭分页（`:pagination="false"`）。

### 工具栏与列设置

```vue
<script setup lang="ts">
const settings = useTableSettings(userSchema, { storageKey: 'system-user' })
</script>

<template>
  <HsProTable :table :schema="userSchema" :columns="settings.columns" :size="settings.size">
    <template #toolbar>
      <HsTableToolbar :table :settings>
        <HsButton type="primary" @click="create">新增</HsButton>
      </HsTableToolbar>
    </template>
  </HsProTable>
</template>
```

工具栏右侧是刷新、密度和列设置；左侧是默认插槽。传了 `storageKey` 时，隐藏的列和密度会记在 `localStorage`（`hotshoe:table:<storageKey>`）；存储不可用时（隐私模式等）设置只在当前页面有效。最后一个显示的列不能隐藏。`HsCrudPage` 在 PC 端默认带上这些工具。
