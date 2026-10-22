<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import {
  BizCrudForm,
  BizCrudPage,
  BizStatusSwitch,
  useBizKit,
  type CrudApi,
  type CrudPermissions
} from '@bizkit/vue'
import { mockApi } from './mock'
import PageHeader from './PageHeader.vue'
import { userSchema, type User } from './schema'

const api: CrudApi<User> = {
  list: mockApi.list,
  detail: (row) => mockApi.detail(row.id),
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

type Mode = 'modal' | 'drawer' | 'page'
const mobile = useBizKit().adapter.platform === 'mobile'
// Drawers are a PC layout; mobile sheets come up from the bottom either way.
const modes = computed(() =>
  (
    [
      { value: 'modal', label: '弹窗' },
      { value: 'drawer', label: '抽屉' },
      { value: 'page', label: '独立页' }
    ] as const
  ).filter((item) => !mobile || item.value !== 'drawer')
)
const mode = shallowRef<Mode>('modal')
/** In page mode, what a route would show instead of the list. */
const opened = shallowRef<{ record?: User; readonly: boolean }>()

/** Saves a row's new status, as RuoYi's `changeStatus` does. */
const saveStatus = (id: number) => (status: unknown) => mockApi.changeStatus(id, String(status))

function choose(next: Mode) {
  mode.value = next
  opened.value = undefined
}
</script>

<template>
  <section class="quick" aria-labelledby="quick-title">
    <PageHeader
      group="组件"
      title="一键页面"
      title-id="quick-title"
      description="同一份 userSchema 交给 BizCrudPage：查询、列表、增删改查、导出和导入都由组件完成，PC 用表格，移动端用无限列表。编辑可以在弹窗、抽屉或独立页面中进行。"
      :apis="['BizCrudPage', 'BizCrudForm', 'BizStatusSwitch', 'CrudApi']"
    >
      <template #actions>
        <div class="pg-segmented" role="group" aria-label="编辑方式">
          <button
            v-for="item in modes"
            :key="item.value"
            type="button"
            :aria-pressed="mode === item.value"
            @click="choose(item.value)"
          >
            {{ item.label }}
          </button>
        </div>
      </template>
    </PageHeader>

    <section v-if="opened" class="pg-card quick__form">
      <BizCrudForm
        :schema="userSchema"
        :api="api"
        entity="用户"
        :record="opened.record"
        :readonly="opened.readonly"
        :columns="mobile ? 1 : 2"
        @saved="opened = undefined"
        @cancel="opened = undefined"
      />
    </section>
    <BizCrudPage
      v-else
      :schema="userSchema"
      :api="api"
      entity="用户"
      :permissions="permissions"
      :mode="mode"
      @create="opened = { readonly: false }"
      @edit="opened = { record: $event as User, readonly: false }"
      @view="opened = { record: $event as User, readonly: true }"
    >
      <template #cell-status="{ row, update }">
        <BizStatusSwitch
          :model-value="row.status"
          active-value="0"
          inactive-value="1"
          :label="`${row.name} 账号状态`"
          :name="row.name"
          entity="用户"
          :request="saveStatus(row.id as number)"
          @change="update({ status: $event })"
        />
      </template>
    </BizCrudPage>
  </section>
</template>

<style>
.quick__form {
  padding: 20px 24px;
}

.quick__form .bk-crud-form__title {
  font-size: 16px;
}
</style>
