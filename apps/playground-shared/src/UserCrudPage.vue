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
    <h2 id="crud-title">用户管理</h2>
    <p class="pg-hint">一份 userSchema 同时驱动查询表单、表格、编辑弹窗与详情。</p>

    <div class="crud__panel">
      <BizQueryForm
        :form="query"
        :loading="table.loading"
        @search="table.search()"
        @reset="table.search()"
      />
    </div>

    <div class="crud__panel">
      <BizProTable
        :table="table"
        :schema="userSchema"
        selection
        @selection-change="selected = $event as User[]"
      >
        <template #toolbar>
          <div class="crud__toolbar">
            <button
              v-permission="'system:user:add'"
              type="button"
              class="pg-button pg-button--primary"
              @click="create"
            >
              新增用户
            </button>
            <button
              v-permission="'system:user:remove'"
              type="button"
              class="pg-button"
              :disabled="!selected.length"
              @click="removeRows(selected)"
            >
              批量删除
            </button>
            <button
              v-permission="'system:user:export'"
              type="button"
              class="pg-button"
              :disabled="exporter.loading"
              @click="exporter.run(query.getPayload({ omitEmpty: true }))"
            >
              导出
            </button>
            <BizPermission permission="system:user:import">
              <button type="button" class="pg-button">导入</button>
              <template #fallback>
                <span class="pg-hint crud__no-access">无导入权限</span>
              </template>
            </BizPermission>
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
    </div>

    <section v-if="viewing" class="crud__panel" aria-label="用户详情">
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
.crud__panel {
  margin-bottom: 16px;
  padding: 16px;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
}

.crud__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.crud__no-access {
  margin: 0;
}

.crud__close {
  margin-top: 12px;
}
</style>
