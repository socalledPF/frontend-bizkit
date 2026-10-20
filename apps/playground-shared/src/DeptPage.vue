<script setup lang="ts">
import { shallowRef } from 'vue'
import type { Recordable } from '@bizkit/shared'
import { listToTree, treeToList } from '@bizkit/utils'
import { BizButton, BizProTable, BizTableToolbar, useTable, useTableSettings } from '@bizkit/vue'
import { mockApi } from './mock'
import PageHeader from './PageHeader.vue'
import { deptSchema, type Department } from './schema'

const table = useTable<Department>({
  request: async () => {
    const { data } = await mockApi.departments()
    return listToTree(data as unknown as Recordable[], { idKey: 'deptId', parentKey: 'parentId' })
  }
})
const settings = useTableSettings(deptSchema, { storageKey: 'playground-dept' })
// Re-mounting the table applies the new default to rows already loaded.
const expandAll = shallowRef(true)

function summary(rows: Recordable[]) {
  const all = treeToList(rows) as unknown as Department[]
  return {
    members: all.reduce((sum, dept) => sum + dept.members, 0),
    budget: all.reduce((sum, dept) => sum + dept.budget, 0)
  }
}
</script>

<template>
  <section class="dept" aria-labelledby="dept-title">
    <PageHeader
      group="组件"
      title="部门"
      title-id="dept-title"
      description="后端返回平铺的部门列表，listToTree 组装成树；表格展开子部门并在底部合计人数与预算，工具栏管理列与密度。"
      :apis="['BizProTable', 'BizTableToolbar', 'useTableSettings', 'listToTree']"
    />

    <section class="pg-card dept__table" aria-label="部门列表">
      <BizProTable
        :key="String(expandAll)"
        :table="table"
        :schema="deptSchema"
        row-key="deptId"
        :pagination="false"
        :default-expand-all="expandAll"
        :summary="summary"
        :columns="settings.columns"
        :size="settings.size"
      >
        <template #toolbar>
          <BizTableToolbar :table="table" :settings="settings">
            <BizButton @click="expandAll = !expandAll">
              {{ expandAll ? '折叠全部' : '展开全部' }}
            </BizButton>
          </BizTableToolbar>
        </template>
      </BizProTable>
    </section>
  </section>
</template>

<style>
.dept__table {
  padding: 12px 16px 16px;
}
</style>
