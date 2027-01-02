# 一键页面

`HsCrudPage` 用一份 schema 和一个 API 对象生成完整的增删改查页面：查询表单、表格（PC）或无限列表（移动端）、新增 / 编辑弹窗、只读详情、单条与批量删除（带确认）、导出和导入。它由注册表里的组件组合而成，Element Plus、Naive UI、Vant 上用法完全相同。

```vue
<script setup lang="ts">
import { HsCrudPage, type CrudApi } from '@hotshoe/vue'
import { ruoyiExport, ruoyiImport, ruoyiImportTemplate } from '@hotshoe/adapter-ruoyi'
import { request } from '@/hotshoe'
import { userSchema, type User } from './schema'

const api: CrudApi<User> = {
  list: (params, { signal }) => request.get('/system/user/list', { params, signal }),
  create: (payload) => request.post('/system/user', payload),
  update: (payload) => request.put('/system/user', payload),
  remove: (rows) => request.delete(`/system/user/${rows.map((row) => row.userId).join(',')}`),
  export: ruoyiExport(request, '/system/user/export'),
  import: ruoyiImport(request, '/system/user/importData'),
  importTemplate: ruoyiImportTemplate(request, '/system/user/importTemplate', '用户模板.xlsx')
}
</script>

<template>
  <HsCrudPage
    :schema="userSchema"
    :api="api"
    entity="用户"
    row-key="userId"
    :permissions="{
      create: 'system:user:add',
      update: 'system:user:edit',
      remove: 'system:user:remove',
      export: 'system:user:export',
      import: 'system:user:import'
    }"
  />
</template>
```

::: warning RuoYi 的用户接口不能省略 `detail`
RuoYi 修改用户时，先清空该用户的角色和岗位，再按提交的内容写回。上面的示例直接提交列表行，而列表行没有角色和岗位，改一次昵称就会把它们全部清掉。写法见[编辑用户](./ruoyi#编辑用户)。
:::

schema 的写法见 [Schema 与增删改查](./schema-crud)：`query` 分面决定查询条件，`table` / `list` 分面决定列与卡片，`form` 分面决定编辑字段，`detail` 分面决定详情。

## Props

| Prop            | 默认           | 说明                                                                                             |
| --------------- | -------------- | ------------------------------------------------------------------------------------------------ |
| `schema`        | 必填           | 一份 schema 驱动全部视图                                                                         |
| `api`           | 必填           | 见下文 `CrudApi`；缺少的操作不显示对应按钮                                                       |
| `entity`        | `''`           | 记录的名称，用于标题与确认文案，例如“新增用户”                                                   |
| `titleProp`     | 第一个表单字段 | 删除确认里称呼记录的字段，也是移动端卡片的标题                                                   |
| `rowKey`        | `'id'`         | 字段名或 `(row) => key`                                                                          |
| `permissions`   | `{}`           | 每个操作需要的权限，见下文；没有写的操作不做权限检查                                             |
| `pageSize`      | `10`           |                                                                                                  |
| `formColumns`   | `2`            | 编辑与详情弹窗的列数；大于 1 时弹窗宽 720，否则 560                                              |
| `rowActions`    | 全部显示       | 某一行是否提供某个内置操作，见下文                                                               |
| `selectable`    | 能批量删除时   | 表格是否带勾选，例如给自定义的批量操作用                                                         |
| `actionsWidth`  | 适配器默认     | 操作列宽度，`actions` 插槽追加按钮时调整                                                         |
| `importOptions` | `{}`           | 导入弹窗的 `title`、`accept`、`maxSize`、`updateLabel`、`tooltip`                                |
| `defaultSort`   |                | 初始排序，例如 `{ prop: 'createTime', order: 'desc' }`；可排序的列见 `table.sortable`            |
| `tableTools`    | `true`         | PC：工具栏右侧的刷新、密度、列设置                                                               |
| `storageKey`    |                | 把列设置与密度记在 `localStorage` 的这个键下                                                     |
| `mode`          | `'modal'`      | 新增、编辑、详情在哪里进行：`modal`（弹窗）、`drawer`（PC 右侧抽屉）、`page`（独立页面，见下文） |

```ts
interface CrudApi<T> {
  list: (params, { signal }) => unknown // 任意分页响应，按 useTable 的规则识别
  detail?: (row: T) => unknown // 查看与编辑前取完整记录（如 GET /system/user/{id}），结果合并到行上
  create?: (payload) => unknown
  update?: (payload) => unknown // payload 含行上的主键等未在表单中的字段
  remove?: (rows: T[]) => unknown // 单条删除时为 [row]
  export?: (params) => DownloadFile | Blob // 参数为当前查询条件
  import?: (file: File, { updateSupport }) => unknown // 返回 { message } 时替换成功提示
  importTemplate?: () => DownloadFile | Blob
}
```

取详情期间，以及从确认删除到列表刷新完成，点过的按钮显示加载中，那一行的内置操作都不能再点。

一个操作显示与否同时取决于两点：`api` 里有对应方法，且当前用户满足 `permissions` 里的要求（通过 `createHotshoe({ permission })`，见[宿主能力](./host-capabilities#权限)）。权限值与 `v-permission` 相同：字符串、数组或 `{ permission, roles, match }`。

`rowActions` 再按行收紧，例如超级管理员只能查看：

```ts
// action 是 'view' | 'update' | 'remove'；row-actions 绑定到这个函数
const rowActions = (row: User, action: CrudRowAction) => action === 'view' || !row.admin
```

勾选的行里有不能删除的，点“批量删除”会指出是哪一行，不会发出请求。

## 插槽

| 插槽           | 作用域                                 | 说明                                                               |
| -------------- | -------------------------------------- | ------------------------------------------------------------------ |
| `toolbar`      | `{ selected }`                         | 追加工具栏按钮（在内置按钮之后）                                   |
| `actions`      | `{ row, index }`                       | 追加行操作（在查看 / 编辑 / 删除之后）                             |
| `cell-<prop>`  | `{ row, value, field, index, update }` | 自定义表格单元格或卡片字段；`update(patch)` 把保存后的值写回这一行 |
| `field-<prop>` | `{ field, model, value, setValue }`    | 自定义编辑弹窗里的字段控件                                         |

新增和编辑共用一个弹窗，`field-<prop>` 里的控件不会随记录重新创建。控件有自己的状态时（例如树的展开），加上按记录区分的 `:key`，如 `:key="model.roleId"`。

追加的按钮建议用 `HsButton`，它会渲染成当前 UI 库的按钮：

```vue
<HsCrudPage :schema="userSchema" :api="api" entity="用户">
  <template #actions="{ row }">
    <HsButton variant="text" type="primary" size="small" @click="resetPassword(row)">
      重置密码
    </HsButton>
  </template>
</HsCrudPage>
```

## 实例方法

通过 `ref` 拿到 `{ query, table, list, settings, reload, selected }`，类型是 `CrudPageInstance`：`const page = ref<CrudPageInstance<User>>()`。`query` 是查询表单控制器，PC 上 `table` 是 `useTable` 控制器、`settings` 是列设置（`useTableSettings`，关闭 `tableTools` 时为空），移动端 `list` 是 `useList` 控制器，`reload()` 重新加载当前页（移动端从第一页重新加载），`selected` 是当前勾选的行。

```vue
<HsCrudPage :schema="orderSchema" :api="orderApi" entity="订单" selectable>
  <template #toolbar="{ selected }">
    <HsButton :disabled="!selected.length" @click="ship(selected)">批量发货</HsButton>
  </template>
</HsCrudPage>
```

查看弹窗显示 schema 的 `detail` 分面，包括它的 `format`（与 `HsDescriptions` 一致），编辑弹窗显示 `form` 分面。Element Plus 的查看弹窗是带边框的详情表格，字典值显示彩色标签；`detail.span` 大于 1 的字段另起一行。两个弹窗里字段的下拉选项在弹窗第一次打开时才加载，没有编辑权限的用户不会请求编辑表单的选项接口。

## 抽屉与独立页面

字段多的记录不适合挤在弹窗里。`mode="drawer"` 让编辑与详情从右侧滑出（移动端仍是底部弹层）。

`mode="page"` 则把它们交给项目自己的路由：`HsCrudPage` 不再打开弹窗，而是发出事件，由项目跳转到一个放着 `HsCrudForm` 的页面。页面有自己的 URL，可以刷新、收藏和分享：

```vue
<!-- views/store/shop/Page.vue：列表 -->
<HsCrudPage
  :schema="shopSchema"
  :api="shopApi"
  entity="门店"
  row-key="shopId"
  mode="page"
  @create="router.push({ name: 'shop-create' })"
  @edit="(row) => router.push({ name: 'shop-edit', params: { shopId: row.shopId } })"
  @view="(row) => router.push({ name: 'shop-view', params: { shopId: row.shopId } })"
/>
```

```vue
<!-- views/store/shop/FormView.vue：/store/shop/new、/store/shop/:shopId/edit、/store/shop/:shopId -->
<script setup lang="ts">
const props = defineProps<{ shopId?: string; readonly?: boolean }>()
const record = computed(() => (props.shopId ? { shopId: Number(props.shopId) } : undefined))
const back = () => router.push({ name: 'shop' })
</script>

<template>
  <HsCrudForm
    :schema="shopSchema"
    :api="shopApi"
    entity="门店"
    :record="record"
    :readonly="props.readonly"
    @saved="back"
    @cancel="back"
  />
</template>
```

| `HsCrudForm` 的 Prop    | 说明                                                                        |
| ----------------------- | --------------------------------------------------------------------------- |
| `schema` / `api`        | 与列表页相同；用 `api.detail` 加载记录，`create` / `update` 保存            |
| `record`                | 要编辑或查看的记录，可以只有主键（来自路由参数），省略时为新增              |
| `readonly`              | 只读显示 `detail` 分面，按钮只有“关闭”                                      |
| `entity`、`title`       | 标题默认为“新增 / 编辑{entity}”或“{entity}详情”，同时是页面区域的无障碍名称 |
| `columns`、`labelWidth` | 表单列数（默认 2）与标签宽度                                                |

事件 `saved(payload)`（保存成功并已提示之后）与 `cancel`；插槽 `field-<prop>` 与 `actions`（追加在内置按钮之后）。加载失败时显示“加载失败”和“重新加载”。

## 行内状态开关

`HsStatusSwitch` 用于在列表里直接启用、停用记录：先确认，确认后立即显示新状态并调用接口，失败时回到原状态（错误由请求层提示）：

```vue
<HsCrudPage :schema="userSchema" :api="userApi" entity="用户">
  <template #cell-status="{ row, update }">
    <HsStatusSwitch
      :model-value="row.status"
      active-value="0"
      inactive-value="1"
      :label="`${row.userName} 账号启用`"
      :name="row.userName"
      entity="用户"
      :disabled="!kit.can('system:user:edit')"
      :request="(status) => request.put('/system/user/changeStatus', { userId: row.userId, status })"
      @change="update({ status: $event })"
    />
  </template>
</HsCrudPage>
```

确认文案默认为“确认要停用用户“user003”吗？”，成功提示为“停用成功”。`active-text` / `inactive-text` 可以换掉“启用 / 停用”（例如“上架 / 下架”），`:confirm="false"` 不再确认，`:confirm="(value) => '...'"` 使用自己的文案，`:success-message="false"` 不显示成功提示。保存成功后触发 `update:modelValue` 与 `change`。列表的行不是响应式的，要在 `change` 里用单元格插槽提供的 `update(patch)` 把新值写回这一行（直接使用 `HsProTable` 时调用 `table.updateRow(row, patch)`），之后打开的编辑弹窗、详情和重新加载才会与后端一致。

## 移动端

适配器为移动端（Vant）时，表格换成无限列表，弹窗换成底部弹层，不显示批量删除；其余行为相同。

## 导入弹窗

`HsImportDialog` 也可以单独使用：选择一个文件、选择是否更新已有数据、提交。

```vue
<HsImportDialog
  v-model:open="importing"
  :request="ruoyiImport(request, '/system/user/importData')"
  :template="ruoyiImportTemplate(request, '/system/user/importTemplate')"
  @success="table.refresh()"
/>
```

| Prop          | 默认           | 说明                                                               |
| ------------- | -------------- | ------------------------------------------------------------------ |
| `open`        | `false`        | `v-model:open`                                                     |
| `request`     | 必填           | `(file, { updateSupport }) => unknown`；`{ message }` 作为成功提示 |
| `template`    |                | 提供时显示“下载模板”                                               |
| `title`       | “导入数据”     |                                                                    |
| `accept`      | `'.xlsx,.xls'` |                                                                    |
| `maxSize`     |                | MB                                                                 |
| `updateLabel` | “更新已有数据” | 开关的文字                                                         |
| `tooltip`     |                | 显示在文件下方的说明，如“打开开关时，空白的列会清空原来的内容”     |

文件只保存在本地，提交时才和选项一起发送。RuoYi 的导入结果是 HTML，`ruoyiImport` 会把它转成纯文本作为提示；导入失败时的报告由 `ruoyiRequestAdapter` 转成纯文本后交给 `onError`。

导入失败时弹窗保持打开，也不会触发 `success`；改好文件后直接再选，就会替换原来的。但 RuoYi 这类后端会先保存有效的行，再为其余的行返回错误，所以 `HsCrudPage` 在导入失败后也会刷新列表；单独使用弹窗时，在 `request` 里捕获错误、刷新后再抛出即可。

## 什么时候不用它

`HsCrudPage` 面向标准的增删改查页面。多步表单、主从表、需要完全不同布局的页面，继续用 `useForm`、`useTable` 和 `HsQueryForm`、`HsProTable`、`HsModalForm` 自己组合（见[快速开始](./quick-start#手写页面)），两种写法可以在同一个项目里并存。
