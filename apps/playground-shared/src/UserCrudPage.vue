<script setup lang="ts">
import { ref } from 'vue'
import {
  BizDescriptions,
  BizModalForm,
  BizPermission,
  BizProTable,
  BizQueryForm,
  useDownload,
  useTable
} from '@bizkit/vue'
import { mockApi } from './mock'
import PageHeader from './PageHeader.vue'
import PgIcon from './PgIcon.vue'
import { userSchema, type User } from './schema'
import { useUserCrud } from './useUserCrud'

const { query, editor, editing, editingId, create, edit, save, saved, remove } = useUserCrud(() =>
  table.refresh()
)
const table = useTable<User>({
  request: mockApi.list,
  params: () => query.getPayload({ omitEmpty: true })
})
const exporter = useDownload(mockApi.export, { successMessage: '导出成功' })
const selected = ref<User[]>([])
const viewing = ref<User>()

async function removeRows(rows: User[]) {
  const removed = await remove(rows)
  if (removed && rows.some((row) => row.id === viewing.value?.id)) viewing.value = undefined
}
</script>

<template>
  <section class="crud" aria-labelledby="crud-title">
    <PageHeader
      group="组件"
      title="用户管理"
      title-id="crud-title"
      description="一份 userSchema 同时驱动查询表单、表格、编辑弹窗与详情。"
      :apis="['useTable', 'BizQueryForm', 'BizProTable', 'BizModalForm', 'BizDescriptions']"
    />

    <div class="pg-card crud__query">
      <BizQueryForm
        :form="query"
        :loading="table.loading"
        @search="table.search()"
        @reset="table.search()"
      />
    </div>

    <section class="pg-card crud__table" aria-labelledby="table-title">
      <BizProTable
        :table="table"
        :schema="userSchema"
        selection
        @selection-change="selected = $event as User[]"
      >
        <template #toolbar>
          <div class="crud__toolbar">
            <h2 id="table-title" class="pg-card__title">用户列表</h2>
            <button
              v-permission="'system:user:add'"
              type="button"
              class="pg-button pg-button--primary"
              @click="create"
            >
              <PgIcon name="plus" :size="14" />新增用户
            </button>
            <button
              v-permission="'system:user:remove'"
              type="button"
              class="pg-button pg-button--danger"
              :disabled="!selected.length"
              @click="removeRows(selected)"
            >
              <PgIcon name="trash" :size="14" />批量删除<template v-if="selected.length"
                >（{{ selected.length }}）</template
              >
            </button>
            <button
              v-permission="'system:user:export'"
              type="button"
              class="pg-button"
              :disabled="exporter.loading"
              @click="exporter.run(query.getPayload({ omitEmpty: true }))"
            >
              <PgIcon name="download" :size="14" />导出
            </button>
            <BizPermission permission="system:user:import">
              <button type="button" class="pg-button">
                <PgIcon name="upload" :size="14" />导入
              </button>
              <template #fallback>
                <span class="crud__no-access"><PgIcon name="lock" :size="14" />无导入权限</span>
              </template>
            </BizPermission>
            <span class="crud__selected">已选 {{ selected.length }} 项</span>
            <button
              type="button"
              class="pg-button pg-button--icon"
              aria-label="刷新"
              title="刷新"
              :disabled="table.loading"
              @click="table.refresh()"
            >
              <PgIcon name="refresh" :size="15" />
            </button>
          </div>
        </template>
        <template #cell-name="{ row }">
          <button type="button" class="pg-link" @click="viewing = row">{{ row.name }}</button>
        </template>
        <template #actions="{ row }">
          <button type="button" class="pg-link" @click="edit(row)">编辑</button>
          <button type="button" class="pg-link pg-link--danger" @click="removeRows([row])">
            删除
          </button>
        </template>
      </BizProTable>
    </section>

    <section v-if="viewing" class="pg-card crud__detail" aria-label="用户详情">
      <BizDescriptions :schema="userSchema" :data="viewing" :title="`用户详情 · ${viewing.name}`" />
      <button type="button" class="pg-button crud__close" @click="viewing = undefined">
        关闭详情
      </button>
    </section>

    <BizModalForm
      v-model:open="editing"
      :title="editingId ? '编辑用户' : '新增用户'"
      :form="editor"
      :submit="save"
      :columns="2"
      :width="720"
      label-width="72px"
      @success="saved"
    />
  </section>
</template>

<style>
.crud__query {
  margin-bottom: 16px;
  padding: 16px 20px 0;
}

/* Naive's query form has no bottom margin of its own; Element Plus keeps one per row. */
.crud__query .bk-query-form {
  padding-bottom: 16px;
}

.crud__query .el-form-item {
  margin-bottom: 0;
}

.crud__query .bk-query-grid {
  row-gap: 14px;
}

.crud__query .bk-query-actions {
  margin-bottom: 0;
}

.crud__table {
  padding: 12px 16px 4px;
}

.crud__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.crud__toolbar .pg-card__title {
  margin-right: 12px;
}

.crud__no-access {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 4px;
  color: var(--pg-muted);
}

.crud__selected {
  margin-left: auto;
  color: var(--pg-muted);
  font-size: 13px;
}

.crud__detail {
  margin-top: 16px;
  padding: 16px 20px;
}

.crud__close {
  margin-top: 12px;
}
</style>
