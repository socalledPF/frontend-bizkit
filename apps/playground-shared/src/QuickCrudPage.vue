<script setup lang="ts">
import { BizCrudPage, type CrudApi, type CrudPermissions } from '@bizkit/vue'
import { mockApi } from './mock'
import PageHeader from './PageHeader.vue'
import { userSchema, type User } from './schema'

const api: CrudApi<User> = {
  list: mockApi.list,
  create: mockApi.save,
  update: mockApi.save,
  remove: (rows) => mockApi.remove(rows.map((row) => row.id)),
  export: mockApi.export,
  import: mockApi.import,
  importTemplate: mockApi.importTemplate
}

// Import is left unrestricted so this page can show the import dialog.
const permissions: CrudPermissions = {
  create: 'system:user:add',
  update: 'system:user:edit',
  remove: 'system:user:remove',
  export: 'system:user:export'
}
</script>

<template>
  <section class="quick" aria-labelledby="quick-title">
    <PageHeader
      group="组件"
      title="一键页面"
      title-id="quick-title"
      description="同一份 userSchema 交给 BizCrudPage：查询、列表、增删改查、导出和导入都由组件完成，PC 用表格，移动端用无限列表。"
      :apis="['BizCrudPage', 'CrudApi', 'CrudPermissions']"
    />
    <BizCrudPage :schema="userSchema" :api="api" entity="用户" :permissions="permissions" />
  </section>
</template>
