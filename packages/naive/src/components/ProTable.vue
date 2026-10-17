<script setup lang="ts">
import { computed, h, onMounted, onUpdated, ref, useSlots } from 'vue'
import { NDataTable, NPagination, type DataTableColumns } from 'naive-ui'
import type { Recordable } from '@bizkit/shared'
import { proTableEmits, proTableProps, useSchemaView } from '@bizkit/vue'
import { labelMissing } from './aria'
import ValueDisplay from './ValueDisplay.vue'

const props = defineProps(proTableProps)
const emit = defineEmits(proTableEmits)
const slots = useSlots()
const { fields, display, t } = useSchemaView(() => props.schema, 'table')

const toPixels = (value: string | number | undefined, fallback: number) =>
  typeof value === 'number' ? value : Number.parseFloat(value ?? '') || fallback

// Naive renders cells through column render functions; slots are called from there.
const columns = computed<DataTableColumns<Recordable>>(() => [
  ...(props.selection ? [{ type: 'selection' as const, fixed: 'left' as const }] : []),
  ...fields.value.map((field) => ({
    key: field.prop,
    title: field.label,
    width: field.width,
    minWidth: field.minWidth ?? 120,
    align: field.align,
    fixed: field.fixed,
    ellipsis: field.ellipsis === false ? false : { tooltip: true },
    render: (row: Recordable, index: number) =>
      slots[`cell-${field.prop}`]?.({ row, value: row[field.prop], field, index }) ??
      h(ValueDisplay, { items: display(field, row) })
  })),
  ...(slots.actions
    ? [
        {
          key: '__actions',
          title: t('common.actions'),
          width: props.actionsWidth,
          fixed: 'right' as const,
          render: (row: Recordable, index: number) =>
            h('div', { class: 'bk-pro-table__actions' }, slots.actions!({ row, index }))
        }
      ]
    : [])
])

// Fixed columns only stick when Naive knows the full scroll width.
const scrollX = computed(
  () =>
    (props.selection ? 48 : 0) +
    fields.value.reduce((sum, field) => sum + toPixels(field.width ?? field.minWidth, 120), 0) +
    (slots.actions ? toPixels(props.actionsWidth, 160) : 0)
)
const rowKey = (row: Recordable) =>
  typeof props.rowKey === 'function' ? props.rowKey(row) : (row[props.rowKey] as string | number)

function onChecked(_keys: unknown[], rows: Array<Recordable | undefined>) {
  emit(
    'selection-change',
    rows.filter((row): row is Recordable => Boolean(row))
  )
}

// Naive's selection checkboxes point aria-labelledby at nothing and its quick jumper input
// has no label; name them so the table passes axe.
const root = ref<HTMLElement>()
function labelControls() {
  labelMissing(root.value, [
    ['.n-data-table-th--selection [role="checkbox"]', 'aria-label', t('table.selectAll')],
    ['.n-data-table-td--selection [role="checkbox"]', 'aria-label', t('table.selectRow')],
    ['.n-pagination-quick-jumper input', 'aria-label', t('table.jumpToPage')]
  ])
}
onMounted(labelControls)
onUpdated(labelControls)
</script>

<template>
  <div ref="root" class="bk-pro-table">
    <div v-if="slots.toolbar" class="bk-pro-table__toolbar">
      <slot name="toolbar" />
    </div>
    <NDataTable
      remote
      :columns="columns"
      :data="props.table.list"
      :loading="props.table.loading"
      :row-key="rowKey"
      :scroll-x="scrollX"
      @update:checked-row-keys="onChecked"
    >
      <template #empty>{{ t('common.empty') }}</template>
    </NDataTable>
    <div v-if="props.pagination" class="bk-pro-table__pagination">
      <NPagination
        :page="props.table.pageNum"
        :page-size="props.table.pageSize"
        :item-count="props.table.total"
        :page-sizes="props.pageSizes"
        show-size-picker
        show-quick-jumper
        @update:page="props.table.setPage"
        @update:page-size="props.table.setPageSize"
      >
        <template #prefix="{ itemCount }">{{ t('table.total', { total: itemCount }) }}</template>
      </NPagination>
    </div>
  </div>
</template>
