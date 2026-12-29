# 快速开始

::: info 当前进度
19 种内置字段与全部复合组件在 Element Plus、Naive UI 与 Vant 上可用；页面级组件 [`HsCrudPage`](./crud-page)、[脚手架与代码生成](./tooling)、权限、导出导入与 [RuoYi 适配](./ruoyi)均已提供。适配器契约为 v7。接下来的计划见[路线图](./roadmap)，从 frontend-kit 迁移见[迁移指南](./migration)。
:::

## 新建项目

最快的方式是用脚手架，它会生成一个已接好适配器、请求和宿主能力的项目，并带一个示例页面：

```bash
pnpm create @hotshoe my-admin --ui element-plus # 或 naive、vant；非 RuoYi 后端加 --no-ruoyi
```

已有项目按下面的步骤手动接入。

## 安装

::: code-group

```bash [Element Plus]
pnpm add @hotshoe/vue @hotshoe/element-plus element-plus
```

```bash [Naive UI]
pnpm add @hotshoe/vue @hotshoe/naive naive-ui
```

```bash [Vant 4]
pnpm add @hotshoe/vue @hotshoe/vant vant
```

:::

::: warning Naive UI 将停在契约 v7
Naive UI 适配器在 0.2 及之前继续修复缺陷，之后不再随契约 v8 更新，新项目建议使用 Element Plus。原因与恢复条件见[路线图](./roadmap)的 M2。
:::

按需追加：`@hotshoe/request`（axios 请求客户端，peer 依赖 `axios`）、`@hotshoe/utils`（格式化、树、文件等工具）、`@hotshoe/theme`（主题 token 与各 UI 库的桥接）。

所有包只发布 ESM；`vue` 和各 UI 库都是 peer dependency。

## 注册

每个应用创建自己的 kit 实例，没有全局单例。

```ts
import { createApp } from 'vue'
import 'element-plus/dist/index.css'
import '@hotshoe/element-plus/style.css'
import { createHotshoe } from '@hotshoe/vue'
import { elementPlusAdapter } from '@hotshoe/element-plus'
import { getDicts } from './api/system'
import App from './App.vue'

createApp(App)
  .use(
    createHotshoe({
      adapter: elementPlusAdapter(),
      // schema 字段写 `dict: 'sys_user_sex'` 时调用；同一类型只请求一次并缓存
      dict: async (type) =>
        (await getDicts(type)).map((item) => ({
          label: item.dictLabel,
          value: item.dictValue,
          tone: item.listClass // 'success' | 'danger' ...，表格里显示为对应颜色的标签
        })),
      locale: { locale: 'zh-CN' },
      theme: { colorPrimary: '#1d4ed8' } // 可选；由 HsProvider 应用
    })
  )
  .mount('#app')
```

在根组件外包一层 `HsProvider`，它会把语言（分页器、日期面板等 UI 库内置文案）和主题同步给 UI 库：

```vue
<template>
  <HsProvider>
    <RouterView />
  </HsProvider>
</template>
```

Naive 的消息与确认框基于 `createDiscreteApi`，不需要手动包裹 `n-message-provider` / `n-dialog-provider`。

## 一键页面

标准的增删改查页面只需要 schema 和一个 API 对象：

```vue
<template>
  <HsCrudPage :schema="userSchema" :api="userApi" entity="用户" />
</template>
```

查询、表格（移动端为列表）、新增、编辑、详情、删除确认、导出、导入都由组件完成，见[一键页面](./crud-page)。schema、API 和页面也可以用 [`hotshoe-codegen`](./tooling#hotshoe-codegen) 从 OpenAPI 文档生成。

## 手写页面

页面流程特殊时，用控制器和复合组件自己组合。一份 schema 同时驱动查询表单、表格、编辑弹窗与详情；页面只依赖 `@hotshoe/vue`，不直接引用任何 UI 库：

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { defineSchema } from '@hotshoe/core'
import { useHotshoe, useForm, useTable } from '@hotshoe/vue'
import { request } from '@/utils/request'

interface User {
  id: number
  name: string
  status: string
  email: string
  createdAt: string
}

const schema = defineSchema<User>([
  { prop: 'id', label: '编号', form: false, detail: false },
  { prop: 'name', label: '姓名', rules: [{ required: true }, { max: 20 }], query: true },
  {
    prop: 'status',
    label: '状态',
    valueType: 'select',
    dict: 'sys_normal_disable',
    defaultValue: '0',
    query: true
  },
  { prop: 'email', label: '邮箱', rules: [{ required: true }, { format: 'email' }] },
  {
    prop: 'createdAt',
    label: '创建时间',
    valueType: 'date',
    form: false,
    query: { valueType: 'dateRange' },
    transform: (value) => {
      const [beginTime, endTime] = (value as string[] | undefined) ?? []
      return { beginTime, endTime }
    }
  }
])

const { feedback } = useHotshoe()
const query = useForm({ schema, view: 'query' })
const table = useTable<User>({
  request: (params, { signal }) => request.get('/system/user/list', { params, signal }),
  params: () => query.getPayload({ omitEmpty: true })
})
const editor = useForm({ schema })
const open = ref(false)

function edit(row?: User) {
  editor.reset(row ?? {})
  open.value = true
}

async function remove(row: User) {
  if (!(await feedback.confirm({ content: `确定删除「${row.name}」吗？` }))) return
  await request.delete(`/system/user/${row.id}`)
  feedback.message({ type: 'success', content: '删除成功' })
  await table.refresh()
}
</script>

<template>
  <HsQueryForm
    :form="query"
    :loading="table.loading"
    @search="table.search()"
    @reset="table.search()"
  />
  <HsProTable :table="table" :schema="schema">
    <template #toolbar>
      <HsButton type="primary" @click="edit()">新增</HsButton>
    </template>
    <template #actions="{ row }">
      <HsButton variant="text" type="primary" size="small" @click="edit(row)">编辑</HsButton>
      <HsButton variant="text" type="danger" size="small" @click="remove(row)">删除</HsButton>
    </template>
  </HsProTable>
  <HsModalForm
    v-model:open="open"
    :title="editor.model.id ? '编辑用户' : '新增用户'"
    :form="editor"
    :submit="(payload) => request.post('/system/user', payload)"
    @success="table.refresh()"
  />
</template>
```

仓库里的 `apps/playground-shared/src/UserCrudPage.vue` 是一个可运行的完整版本（批量删除、详情、mock 接口），用 `pnpm dev:element-plus` 或 `pnpm dev:naive` 打开“用户管理”标签页即可看到。

### 移动端

移动端用 `useList` + `HsProList` 代替 `useTable` + `HsProTable`，其余（schema、表单、弹窗）不变；`HsModalForm` 在移动端渲染为底部弹层：

```vue
<script setup lang="ts">
import { useForm, useList } from '@hotshoe/vue'

const query = useForm({ schema, view: 'query' })
const list = useList<User>({
  request: (params, { signal }) => request.get('/system/user/list', { params, signal }),
  params: () => query.getPayload({ omitEmpty: true })
})
</script>

<template>
  <HsQueryForm :form="query" @search="list.search()" @reset="list.search()" />
  <HsProList :list="list" :schema="schema" title-prop="name">
    <template #actions="{ row }">
      <HsButton size="small" @click="edit(row)">编辑</HsButton>
    </template>
  </HsProList>
</template>
```

同时支持两端的页面，可以把新增、编辑、删除这些逻辑抽成组合函数共用，见 `apps/playground-shared/src/useUserCrud.ts`、`UserCrudPage.vue`（PC）与 `UserListPage.vue`（移动端）。

## 宿主覆盖

```ts
createHotshoe({
  adapter: elementPlusAdapter(),
  fields: { orgPicker: OrgPicker }, // 注册自定义字段，见“适配器契约”
  feedback: { message: ({ content, type }) => notifyCenter.push(content, type) }
})
```
