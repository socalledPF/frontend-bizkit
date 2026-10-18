<script setup lang="ts">
import { ref } from 'vue'
import {
  BizModalForm,
  BizProList,
  BizQueryForm,
  useForm,
  useList,
  useSchemaView
} from '@bizkit/vue'
import { mockApi } from './mock'
import PageHeader from './PageHeader.vue'
import PgIcon from './PgIcon.vue'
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

// Cards are laid out by hand; labels and dictionaries still resolve through the schema.
const { fields, display } = useSchemaView(() => userSchema, 'detail')
const items = (prop: keyof User, row: User) => {
  const field = fields.value.find((item) => item.prop === prop)
  return field ? display(field, row) : []
}
const text = (prop: keyof User, row: User) =>
  items(prop, row)
    .map((item) => item.text)
    .join('、')
const status = (row: User) => items('status', row)[0]
</script>

<template>
  <section class="crud crud--mobile" aria-labelledby="crud-title">
    <PageHeader
      group="组件"
      title="用户管理"
      title-id="crud-title"
      description="同一份 userSchema 与业务逻辑，在移动端渲染为卡片列表与底部弹层。"
      :apis="['useList', 'BizQueryForm', 'BizProList', 'BizModalForm']"
    >
      <template #title-extra>
        <span class="list__count">共 {{ list.total }} 人</span>
      </template>
      <template #actions>
        <button type="button" class="pg-button pg-button--primary list__create" @click="create">
          <PgIcon name="plus" :size="14" />新增用户
        </button>
      </template>
    </PageHeader>

    <div class="list__query">
      <BizQueryForm
        :form="query"
        :loading="list.loading && !list.refreshing"
        @search="list.search()"
        @reset="list.search()"
      />
    </div>

    <BizProList :list="list" :schema="userSchema" title-prop="name">
      <template #item="{ row }">
        <div class="list__head">
          <span class="list__avatar" aria-hidden="true">{{ row.name.slice(0, 1) }}</span>
          <div class="list__who">
            <h3 class="bk-pro-list__title">{{ row.name }}</h3>
            <p>{{ text('gender', row as User) }} · {{ row.age }} 岁 · 编号 {{ row.id }}</p>
          </div>
          <span
            v-if="status(row as User)"
            class="list__status"
            :class="`is-${status(row as User)!.tone ?? 'default'}`"
            >{{ status(row as User)!.text }}</span
          >
        </div>
        <dl class="list__fields">
          <dt>邮箱</dt>
          <dd>{{ row.email }}</dd>
          <dt>角色</dt>
          <dd>{{ text('roles', row as User) }}</dd>
        </dl>
      </template>
      <template #actions="{ row }">
        <button type="button" class="pg-link" @click="view(row as User)">查看</button>
        <button type="button" class="pg-link" @click="edit(row as User)">编辑</button>
        <button type="button" class="pg-link pg-link--danger" @click="remove([row as User])">
          删除
        </button>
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
.list__count {
  color: var(--pg-muted);
  font-size: 13px;
  font-weight: 400;
}

.list__create {
  height: 36px;
  border-radius: 18px;
}

.list__query {
  margin-bottom: 12px;
  overflow: hidden;
  background: var(--pg-surface);
  border-radius: 10px;
}

.list__query .bk-mobile-actions {
  padding: 8px 12px 10px;
}

.crud--mobile .bk-pro-list__item {
  margin: 0 0 10px;
  padding: 0;
  overflow: hidden;
  background: var(--pg-surface);
  border-radius: 10px;
}

.list__head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px 0;
}

.list__avatar {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  color: #334155;
  font-weight: 500;
  background: #eef2f7;
  border-radius: 50%;
}

.list__who {
  flex: 1;
  min-width: 0;
}

.list__who .bk-pro-list__title {
  margin: 0;
  font-size: 15px;
  font-weight: 500;
}

.list__who p {
  margin: 0;
  color: var(--pg-muted);
  font-size: 12px;
}

.list__status {
  padding: 0 8px;
  font-size: 12px;
  line-height: 20px;
  border-radius: 10px;
}

.list__status.is-success {
  color: #15803d;
  background: #f0fdf4;
}

.list__status.is-danger {
  color: #b91c1c;
  background: #fef2f2;
}

.list__status.is-default {
  color: var(--pg-text-2);
  background: #f3f4f6;
}

.list__fields {
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr);
  gap: 4px 8px;
  margin: 10px 0 0;
  padding: 0 14px 12px;
  font-size: 13px;
}

.list__fields dt {
  color: var(--pg-muted);
}

.list__fields dd {
  min-width: 0;
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* The actions become an equal-width bar across the bottom of the card. */
.crud--mobile .bk-pro-list__actions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0;
  margin: 0;
  padding: 0;
  border-top: 1px solid #f0f1f4;
}

.crud--mobile .bk-pro-list__actions .pg-link {
  min-height: 44px;
  margin: 0;
  color: #374151;
  font-size: 13px;
}

.crud--mobile .bk-pro-list__actions .pg-link + .pg-link {
  border-left: 1px solid #f0f1f4;
}

.crud--mobile .bk-pro-list__actions .pg-link:nth-child(2) {
  color: var(--pg-primary);
}

.crud--mobile .bk-pro-list__actions .pg-link--danger {
  color: var(--pg-danger);
}
</style>
