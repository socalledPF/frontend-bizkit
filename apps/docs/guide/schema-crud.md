# Schema 与增删改查

## 字段 schema

```ts
interface FieldSchema<M> {
  prop: keyof M
  label: string
  valueType?: ValueType // 默认 'text'
  placeholder?: string // 默认按类型生成“请输入/请选择{label}”
  options?: FieldOption[] | ((ctx: { model: M }) => Promise<FieldOption[]>)
  dict?: string // 通过 createBizKit({ dict }) 加载并缓存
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

分面（facet）是视图级覆盖：`query: { valueType: 'dateRange' }` 让同一个字段在查询表单里变成日期范围，`table: { width: 120, format: 'money' }` 只影响表格列。查询视图会自动去掉 `rules`、`disabled` 和表单默认值。`list` 视图默认沿用 `table` 的包含规则与设置，只需写与表格不同的部分，例如 `list: false` 在手机卡片上隐藏编号。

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

| valueType   | 值类型                | 说明                                                          |
| ----------- | --------------------- | ------------------------------------------------------------- |
| `text`      | `string`              |                                                               |
| `textarea`  | `string`              |                                                               |
| `number`    | `number \| null`      | 清空时为 `null`                                               |
| `switch`    | `boolean`             |                                                               |
| `select`    | 选项值                | 移动端为底部弹出 Picker                                       |
| `radio`     | 选项值                |                                                               |
| `checkbox`  | 选项值数组            |                                                               |
| `date`      | `'YYYY-MM-DD'`        |                                                               |
| `dateRange` | `['YYYY-MM-DD', ...]` | 移动端为 Calendar                                             |
| `upload`    | `UploadItem[]`        | 限制写在 `fieldProps`，见[宿主能力](./host-capabilities#上传) |

### 校验规则

```ts
interface FieldRule<M> {
  required?: boolean
  min?: number // 字符串/数组为长度，数字为数值
  max?: number
  pattern?: RegExp
  format?: 'email' | 'mobile' | 'url'
  validator?: (value, model: M) => boolean | string | void | Promise<...> // false 或字符串表示失败
  message?: string // 覆盖默认文案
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

## useTable

```ts
const table = useTable<User>({
  request: (params, { signal }) => api.list(params, { signal }),
  params: () => query.getPayload({ omitEmpty: true }),
  pageSize: 20,
  fieldMap: { pageNum: 'current', pageSize: 'size', list: 'records', total: 'total' } // 可选
})
```

默认识别 `{ rows, total }`（RuoYi）、`{ list, total }`、`{ data: { list, total } }` 与数组响应，也可以传 `responseAdapter`。新请求会中止并忽略之前未完成的请求。`load`、`search`、`setPage` 等方法从不 reject，错误写入 `table.error` 并调用 `onError`。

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

| 组件              | 绑定                   | 插槽                                        | 事件                       |
| ----------------- | ---------------------- | ------------------------------------------- | -------------------------- |
| `BizProForm`      | `form`                 | `field-<prop>`、`actions`                   |                            |
| `BizQueryForm`    | `form`（query 视图）   | `field-<prop>`                              | `search(payload)`、`reset` |
| `BizProTable`     | `table`、`schema`      | `cell-<prop>`、`actions`、`toolbar`         | `selection-change(rows)`   |
| `BizProList`      | `list`、`schema`       | `item`、`cell-<prop>`、`actions`、`toolbar` |                            |
| `BizDescriptions` | `schema`、`data`       | `item-<prop>`                               |                            |
| `BizModalForm`    | `form`、`v-model:open` | 同 `BizProForm`                             | `success(payload)`         |
| `BizProvider`     |                        | 默认插槽                                    |                            |

`field-<prop>` 插槽参数为 `{ field, model, value, setValue }`，用来替换某个字段的控件而保留布局、标签和错误展示。`BizModalForm` 的 `submit` resolve 后自动关闭；reject 时保持打开（错误通常已由请求层提示）。

`BizQueryForm` 按容器宽度自动减少列数，收起时至少保留第一个字段，并把操作按钮放在当前行最后一格。
