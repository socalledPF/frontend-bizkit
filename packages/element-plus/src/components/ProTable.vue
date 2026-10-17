<script setup lang="ts">
import { onMounted, onUpdated, ref, useSlots } from 'vue'
import { ElPagination, ElTable, ElTableColumn, vLoading } from 'element-plus'
import type { Recordable } from '@bizkit/shared'
import { proTableEmits, proTableProps, useSchemaView } from '@bizkit/vue'
import ValueDisplay from './ValueDisplay.vue'

const props = defineProps(proTableProps)
const emit = defineEmits(proTableEmits)
const slots = useSlots()
const { fields, display, t } = useSchemaView(() => props.schema, 'table')
const pagination = ref<HTMLElement>()

// Element Plus leaves the page-size select unlabeled; name it so it passes axe.
function labelPageSize() {
  pagination.value
    ?.querySelector('.el-pagination__sizes input:not([aria-label])')
    ?.setAttribute('aria-label', t('table.pageSize'))
}
onMounted(labelPageSize)
onUpdated(labelPageSize)
</script>

<template>
  <div class="bk-pro-table">
    <div v-if="slots.toolbar" class="bk-pro-table__toolbar">
      <slot name="toolbar" />
    </div>
    <ElTable
      v-loading="props.table.loading"
      :data="props.table.list"
      :row-key="props.rowKey as string"
      :empty-text="t('common.empty')"
      border
      @selection-change="emit('selection-change', $event)"
    >
      <ElTableColumn v-if="props.selection" type="selection" width="48" fixed="left" />
      <ElTableColumn
        v-for="field in fields"
        :key="field.prop"
        :prop="field.prop"
        :label="field.label"
        :width="field.width"
        :min-width="field.minWidth ?? 120"
        :align="field.align"
        :fixed="field.fixed"
        :show-overflow-tooltip="field.ellipsis !== false"
      >
        <template #default="{ row, $index }: { row: Recordable; $index: number }">
          <slot
            :name="`cell-${field.prop}`"
            v-bind="{ row, value: row[field.prop], field, index: $index }"
          >
            <ValueDisplay :items="display(field, row)" />
          </slot>
        </template>
      </ElTableColumn>
      <ElTableColumn
        v-if="slots.actions"
        :label="t('common.actions')"
        :width="props.actionsWidth"
        fixed="right"
      >
        <template #default="{ row, $index }: { row: Recordable; $index: number }">
          <div class="bk-pro-table__actions">
            <slot name="actions" v-bind="{ row, index: $index }" />
          </div>
        </template>
      </ElTableColumn>
    </ElTable>
    <div v-if="props.pagination" ref="pagination" class="bk-pro-table__pagination">
      <!-- Total copy comes from the kit locale (not Element Plus') so every adapter matches. -->
      <ElPagination
        background
        layout="slot, sizes, prev, pager, next, jumper"
        :total="props.table.total"
        :current-page="props.table.pageNum"
        :page-size="props.table.pageSize"
        :page-sizes="props.pageSizes"
        @update:current-page="props.table.setPage"
        @update:page-size="props.table.setPageSize"
      >
        <span class="el-pagination__total">{{
          t('table.total', { total: props.table.total })
        }}</span>
      </ElPagination>
    </div>
  </div>
</template>
