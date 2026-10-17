<script setup lang="ts">
import { ref } from 'vue'
import { BizModalForm, BizProList, BizQueryForm, useForm, useList } from '@bizkit/vue'
import { mockApi } from './mock'
import { userSchema, type User } from './schema'
import { useUserCrud } from './useUserCrud'

// Same logic as the PC page; only the view differs: cards, infinite scroll, bottom sheets.
const { query, editor, editing, editingId, create, edit, save, saved, remove } = useUserCrud(() =>
  list.search()
)
const list = useList<User>({
  request: mockApi.list,
  params: () => query.getPayload({ omitEmpty: true })
})
const viewer = useForm({ schema: userSchema })
const viewing = ref(false)

function view(row: User) {
  viewer.reset(row)
  viewing.value = true
}
</script>

<template>
  <section class="crud crud--mobile" aria-labelledby="crud-title">
    <h2 id="crud-title">用户管理</h2>
    <p class="pg-hint">同一份 userSchema 与业务逻辑，在移动端渲染为卡片列表与底部弹层。</p>

    <BizQueryForm
      :form="query"
      :loading="list.loading && !list.refreshing"
      @search="list.search()"
      @reset="list.search()"
    />

    <BizProList :list="list" :schema="userSchema" title-prop="name">
      <template #toolbar>
        <button type="button" class="pg-button pg-button--primary" @click="create">新增用户</button>
      </template>
      <template #actions="{ row }">
        <button type="button" class="pg-link" @click="view(row)">查看</button>
        <button type="button" class="pg-link" @click="edit(row)">编辑</button>
        <button type="button" class="pg-link pg-link--danger" @click="remove([row])">删除</button>
      </template>
    </BizProList>

    <BizModalForm
      v-model:open="editing"
      :title="editingId ? '编辑用户' : '新增用户'"
      :form="editor"
      :submit="save"
      @success="saved"
    />
    <BizModalForm v-model:open="viewing" title="用户详情" :form="viewer" readonly />
  </section>
</template>

<style>
.crud--mobile .bk-query-form {
  margin-bottom: 16px;
}
</style>
