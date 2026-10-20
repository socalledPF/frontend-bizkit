# 一键页面

`BizCrudPage` 用一份 schema 和一个 API 对象生成完整的增删改查页面：查询表单、表格（PC）或无限列表（移动端）、新增 / 编辑弹窗、只读详情、单条与批量删除（带确认）、导出和导入。它由注册表里的组件组合而成，Element Plus、Naive UI、Vant 上用法完全相同。

```vue
<script setup lang="ts">
import { BizCrudPage, type CrudApi } from '@bizkit/vue'
import { ruoyiExport, ruoyiImport, ruoyiImportTemplate } from '@bizkit/adapter-ruoyi'
import { request } from '@/bizkit'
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
  <BizCrudPage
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

schema 的写法见 [Schema 与增删改查](./schema-crud)：`query` 分面决定查询条件，`table` / `list` 分面决定列与卡片，`form` 分面决定编辑字段，`detail` 分面决定详情。

## Props

| Prop            | 默认           | 说明                                                                                  |
| --------------- | -------------- | ------------------------------------------------------------------------------------- |
| `schema`        | 必填           | 一份 schema 驱动全部视图                                                              |
| `api`           | 必填           | 见下文 `CrudApi`；缺少的操作不显示对应按钮                                            |
| `entity`        | `''`           | 记录的名称，用于标题与确认文案，例如“新增用户”                                        |
| `titleProp`     | 第一个表单字段 | 删除确认里称呼记录的字段，也是移动端卡片的标题                                        |
| `rowKey`        | `'id'`         | 字段名或 `(row) => key`                                                               |
| `permissions`   | `{}`           | 每个操作需要的权限，见下文；没有写的操作不做权限检查                                  |
| `pageSize`      | `10`           |                                                                                       |
| `formColumns`   | `2`            | 编辑与详情弹窗的列数；大于 1 时弹窗宽 720，否则 560                                   |
| `selectable`    | 能批量删除时   | 表格是否带勾选，例如给自定义的批量操作用                                              |
| `actionsWidth`  | 适配器默认     | 操作列宽度，`actions` 插槽追加按钮时调整                                              |
| `importOptions` | `{}`           | 导入弹窗的 `title`、`accept`、`maxSize`、`updateLabel`                                |
| `defaultSort`   |                | 初始排序，例如 `{ prop: 'createTime', order: 'desc' }`；可排序的列见 `table.sortable` |
| `tableTools`    | `true`         | PC：工具栏右侧的刷新、密度、列设置                                                    |
| `storageKey`    |                | 把列设置与密度记在 `localStorage` 的这个键下                                          |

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

一个操作显示与否同时取决于两点：`api` 里有对应方法，且当前用户满足 `permissions` 里的要求（通过 `createBizKit({ permission })`，见[宿主能力](./host-capabilities#权限)）。权限值与 `v-permission` 相同：字符串、数组或 `{ permission, roles, match }`。

## 插槽

| 插槽           | 作用域                              | 说明                                   |
| -------------- | ----------------------------------- | -------------------------------------- |
| `toolbar`      | `{ selected }`                      | 追加工具栏按钮（在内置按钮之后）       |
| `actions`      | `{ row, index }`                    | 追加行操作（在查看 / 编辑 / 删除之后） |
| `cell-<prop>`  | `{ row, value, field, index }`      | 自定义表格单元格或卡片字段             |
| `field-<prop>` | `{ field, model, value, setValue }` | 自定义编辑弹窗里的字段控件             |

追加的按钮建议用 `BizButton`，它会渲染成当前 UI 库的按钮：

```vue
<BizCrudPage :schema="userSchema" :api="api" entity="用户">
  <template #actions="{ row }">
    <BizButton variant="text" type="primary" size="small" @click="resetPassword(row)">
      重置密码
    </BizButton>
  </template>
</BizCrudPage>
```

## 实例方法

通过 `ref` 拿到 `{ query, table, list, settings, reload, selected }`：`query` 是查询表单控制器，PC 上 `table` 是 `useTable` 控制器、`settings` 是列设置（`useTableSettings`，关闭 `tableTools` 时为空），移动端 `list` 是 `useList` 控制器，`reload()` 重新加载当前页（移动端从第一页重新加载），`selected` 是当前勾选的行。

```vue
<BizCrudPage :schema="orderSchema" :api="orderApi" entity="订单" selectable>
  <template #toolbar="{ selected }">
    <BizButton :disabled="!selected.length" @click="ship(selected)">批量发货</BizButton>
  </template>
</BizCrudPage>
```

查看弹窗显示 schema 的 `detail` 分面（与 `BizDescriptions` 一致），编辑弹窗显示 `form` 分面。两个弹窗里字段的下拉选项在弹窗第一次打开时才加载，没有编辑权限的用户不会请求编辑表单的选项接口。

## 移动端

适配器为移动端（Vant）时，表格换成无限列表，弹窗换成底部弹层，不显示批量删除；其余行为相同。

## 导入弹窗

`BizImportDialog` 也可以单独使用：选择一个文件、选择是否更新已有数据、提交。

```vue
<BizImportDialog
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

文件只保存在本地，提交时才和选项一起发送。RuoYi 的导入结果是 HTML，`ruoyiImport` 会把它转成纯文本作为提示。

## 什么时候不用它

`BizCrudPage` 面向标准的增删改查页面。多步表单、主从表、需要完全不同布局的页面，继续用 `useForm`、`useTable` 和 `BizQueryForm`、`BizProTable`、`BizModalForm` 自己组合（见[快速开始](./quick-start#手写页面)），两种写法可以在同一个项目里并存。
