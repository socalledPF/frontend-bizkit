<script setup lang="ts">
import { computed, useSlots } from 'vue'
import { Empty, List, PullRefresh } from 'vant'
import type { Recordable } from '@hotshoe/shared'
import { proListProps, useSchemaView } from '@hotshoe/vue'
import ValueDisplay from './ValueDisplay.vue'

const props = defineProps(proListProps)
const slots = useSlots()
const { fields, display, t } = useSchemaView(() => props.schema, 'list')
const titleField = computed(
  () => fields.value.find((field) => field.prop === props.titleProp) ?? fields.value[0]
)
const lines = computed(() => fields.value.filter((field) => field !== titleField.value))
const keyOf = (row: Recordable, index: number) =>
  typeof props.rowKey === 'function' ? props.rowKey(row) : ((row[props.rowKey] ?? index) as string)
const empty = computed(() => !props.list.list.length && !props.list.loading && !props.list.error)

// Vant clears only its own error state when the error text is tapped; retry through the
// controller, which clears `error` and loads the next page.
function retry(error: boolean) {
  if (!error) void props.list.loadMore()
}
</script>

<template>
  <div class="hs-pro-list">
    <div v-if="slots.toolbar" class="hs-pro-list__toolbar">
      <slot name="toolbar" />
    </div>
    <PullRefresh :model-value="props.list.refreshing" @refresh="props.list.refresh()">
      <List
        :loading="props.list.loading"
        :finished="props.list.finished"
        :error="Boolean(props.list.error)"
        :immediate-check="false"
        :loading-text="t('common.loading')"
        :finished-text="props.list.list.length ? t('list.finished') : ''"
        :error-text="t('list.error')"
        @load="props.list.loadMore()"
        @update:error="retry"
      >
        <article
          v-for="(row, index) in props.list.list"
          :key="keyOf(row, index)"
          class="hs-pro-list__item"
        >
          <slot name="item" v-bind="{ row, index }">
            <h3 v-if="titleField" class="hs-pro-list__title">
              <slot
                :name="`cell-${titleField.prop}`"
                v-bind="{ row, value: row[titleField.prop], field: titleField, index }"
              >
                <ValueDisplay :items="display(titleField, row)" />
              </slot>
            </h3>
            <dl class="hs-pro-list__fields">
              <div v-for="field in lines" :key="field.prop" class="hs-pro-list__field">
                <dt>{{ field.label }}</dt>
                <dd>
                  <slot
                    :name="`cell-${field.prop}`"
                    v-bind="{ row, value: row[field.prop], field, index }"
                  >
                    <ValueDisplay :items="display(field, row)" />
                  </slot>
                </dd>
              </div>
            </dl>
          </slot>
          <div v-if="slots.actions" class="hs-pro-list__actions">
            <slot name="actions" v-bind="{ row, index }" />
          </div>
        </article>
        <Empty v-if="empty" :description="t('common.empty')" />
      </List>
    </PullRefresh>
  </div>
</template>
