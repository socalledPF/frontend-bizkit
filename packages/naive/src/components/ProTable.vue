<script setup lang="ts">
import { computed, h, onMounted, onUpdated, ref, useSlots, watch } from 'vue'
import { NDataTable, NPagination, type DataTableColumns, type DataTableSortState } from 'naive-ui'
import type { Recordable } from '@hotshoe/shared'
import {
  columnClass,
  markSortedHeaders,
  pickColumns,
  proTableEmits,
  proTableProps,
  useSchemaView,
  type TableSort
} from '@hotshoe/vue'
import { labelMissing } from './aria'
import { toPixels } from './labels'
import ValueDisplay from './ValueDisplay.vue'

const props = defineProps(proTableProps)
const emit = defineEmits(proTableEmits)
const slots = useSlots()
const { fields, display, t } = useSchemaView(() => props.schema, 'table')

const shown = computed(() => pickColumns(fields.value, props.columns))

// Sorting is controlled: each sortable column reads its order from the controller.
const sortOrder = (prop: string): 'ascend' | 'descend' | false =>
  props.table.sort?.prop === prop
    ? props.table.sort.order === 'asc'
      ? ('ascend' as const)
      : ('descend' as const)
    : false

function onSorter(state: DataTableSortState | DataTableSortState[] | null) {
  const sorter = Array.isArray(state) ? state[0] : state
  const next: TableSort | undefined =
    sorter && sorter.order
      ? { prop: String(sorter.columnKey), order: sorter.order === 'ascend' ? 'asc' : 'desc' }
      : undefined
  void props.table.setSort(next)
}

// Naive renders cells through column render functions; slots are called from there.
const columns = computed<DataTableColumns<Recordable>>(() => [
  ...(props.selection ? [{ type: 'selection' as const, fixed: 'left' as const }] : []),
  ...shown.value.map((field) => ({
    key: field.prop,
    title: field.label,
    className: columnClass(field.prop),
    width: field.width,
    minWidth: field.minWidth ?? 120,
    align: field.align,
    fixed: field.fixed,
    ellipsis: field.ellipsis === false ? false : { tooltip: true },
    ...(field.sortable ? { sorter: true, sortOrder: sortOrder(field.prop) } : {}),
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
            h('div', { class: 'hs-pro-table__actions' }, slots.actions!({ row, index }))
        }
      ]
    : [])
])

// Values pass through each column's display; the first column without one is labelled.
function summary(rows: Recordable[]): Record<string, { value: string }> {
  const values = props.summary?.(rows) ?? {}
  return Object.fromEntries(
    shown.value.map((field, index) => {
      const items = Object.hasOwn(values, field.prop) ? display(field, { ...values }) : []
      const value =
        items.length || index > 0 ? items.map((item) => item.text).join(', ') : t('table.summary')
      return [field.prop, { value }]
    })
  )
}

// Fixed columns only stick when Naive knows the full scroll width.
const scrollX = computed(
  () =>
    (props.selection ? 48 : 0) +
    shown.value.reduce((sum, field) => sum + toPixels(field.width ?? field.minWidth, 120), 0) +
    (slots.actions ? toPixels(props.actionsWidth, 160) : 0)
)
const rowKey = (row: Recordable) =>
  typeof props.rowKey === 'function' ? props.rowKey(row) : (row[props.rowKey] as string | number)

// Naive applies `default-expand-all` to the rows present when it mounts, which are none while
// the first page loads; expand the parent rows of each page instead.
const expanded = ref<Array<string | number>>([])
const parentKeys = (rows: Recordable[]): Array<string | number> =>
  rows.flatMap((row) => {
    const children = row[props.childrenKey]
    return Array.isArray(children) && children.length
      ? [rowKey(row), ...parentKeys(children as Recordable[])]
      : []
  })
watch(
  () => props.table.list,
  (list) => {
    if (props.defaultExpandAll) expanded.value = parentKeys(list as Recordable[])
  },
  { immediate: true }
)

// Selection is controlled so that it clears when the rows change (another page, a search, a
// reload), as Element Plus does: NDataTable would keep the keys of rows no longer shown, and
// batch actions would then act on rows the user cannot see.
const checked = ref<Array<string | number>>([])
watch(
  () => props.table.list,
  () => {
    if (!checked.value.length) return
    checked.value = []
    emit('selection-change', [])
  }
)

function onChecked(keys: Array<string | number>, rows: Array<Recordable | undefined>) {
  checked.value = keys
  emit(
    'selection-change',
    rows.filter((row): row is Recordable => Boolean(row))
  )
}

// Naive's selection checkboxes point aria-labelledby at nothing, its quick jumper input has
// no label and sortable headers carry no aria-sort; fill them in so the table passes axe.
const root = ref<HTMLElement>()
function labelControls() {
  labelMissing(root.value, [
    ['.n-data-table-th--selection [role="checkbox"]', 'aria-label', t('table.selectAll')],
    ['.n-data-table-td--selection [role="checkbox"]', 'aria-label', t('table.selectRow')],
    ['.n-pagination-quick-jumper input', 'aria-label', t('table.jumpToPage')]
  ])
  markSortedHeaders(root.value, shown.value, props.table.sort)
}
// A body that scrolls sideways must be reachable by keyboard; Naive marks it role="none",
// which cannot take focus, so an overflowing body becomes a named, focusable region.
function exposeScroll() {
  const bodies = root.value?.querySelectorAll<HTMLElement>(
    '.n-data-table-base-table-body .n-scrollbar-container'
  )
  for (const body of bodies ?? []) {
    if (body.scrollWidth <= body.clientWidth || body.hasAttribute('tabindex')) continue
    body.tabIndex = 0
    body.setAttribute('role', 'region')
    body.setAttribute('aria-label', t('table.content'))
  }
}
// Naive lays the body out after its own update, so measure in the next frame.
const update = () => {
  labelControls()
  requestAnimationFrame(exposeScroll)
}
onMounted(update)
onUpdated(update)
</script>

<template>
  <div ref="root" class="hs-pro-table">
    <div v-if="slots.toolbar" class="hs-pro-table__toolbar">
      <slot name="toolbar" />
    </div>
    <NDataTable
      remote
      :columns="columns"
      :data="props.table.list"
      :loading="props.table.loading"
      :row-key="rowKey"
      :scroll-x="scrollX"
      :size="props.size === 'default' ? 'medium' : props.size"
      :summary="props.summary ? summary : undefined"
      :children-key="props.childrenKey"
      :expanded-row-keys="expanded"
      :checked-row-keys="checked"
      @update:expanded-row-keys="expanded = $event"
      @update:checked-row-keys="onChecked"
      @update:sorter="onSorter"
    >
      <template #empty>{{ t('common.empty') }}</template>
    </NDataTable>
    <div v-if="props.pagination" class="hs-pro-table__pagination">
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
