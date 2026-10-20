<script setup lang="ts">
import { computed, nextTick, onMounted, onUpdated, ref, useSlots, watch } from 'vue'
import { ElPagination, ElTable, ElTableColumn, vLoading, type TableInstance } from 'element-plus'
import type { Recordable } from '@bizkit/shared'
import { proTableEmits, proTableProps, useSchemaView, type TableSort } from '@bizkit/vue'
import ValueDisplay from './ValueDisplay.vue'

const props = defineProps(proTableProps)
const emit = defineEmits(proTableEmits)
const slots = useSlots()
const { fields, display, t } = useSchemaView(() => props.schema, 'table')
const root = ref<HTMLElement>()
const tableRef = ref<TableInstance>()

const shown = computed(() =>
  props.columns
    ? props.columns.flatMap((prop) => fields.value.filter((field) => field.prop === prop))
    : fields.value
)

type ElOrder = 'ascending' | 'descending' | null
const toElOrder = (sort?: TableSort): ElOrder =>
  sort ? (sort.order === 'asc' ? 'ascending' : 'descending') : null
const sameSort = (a?: TableSort, b?: TableSort) => a?.prop === b?.prop && a?.order === b?.order

function onSortChange({ prop, order }: { prop: string | null; order: string | null }) {
  const next: TableSort | undefined =
    prop && order ? { prop, order: order === 'ascending' ? 'asc' : 'desc' } : undefined
  // Reflecting the controller's sort below fires this too; only user changes reload.
  if (!sameSort(next, props.table.sort)) void props.table.setSort(next)
}

// Element Plus keeps its own sort state; follow the controller when it changes elsewhere.
watch(
  () => props.table.sort,
  (sort) => {
    if (!tableRef.value) return
    if (sort) tableRef.value.sort(sort.prop, toElOrder(sort) as string)
    else tableRef.value.clearSort()
  }
)
const defaultSort = props.table.sort
  ? { prop: props.table.sort.prop, order: toElOrder(props.table.sort) as 'ascending' }
  : undefined

const headerClass = ({ column }: { column: { property?: string } }) =>
  column.property ? `bk-col-${column.property}` : ''

function summaryMethod({ columns }: { columns: Array<{ property?: string }> }) {
  const values = props.summary?.(props.table.list as Recordable[]) ?? {}
  let labelled = false
  return columns.map(({ property }) => {
    const field = property
      ? shown.value.find((candidate) => candidate.prop === property)
      : undefined
    if (!field) return ''
    const text = Object.hasOwn(values, field.prop)
      ? display(field, { ...values })
          .map((item) => item.text)
          .join(', ')
      : ''
    if (!labelled) {
      labelled = true
      if (!text) return t('table.summary')
    }
    return text
  })
}

// Element Plus leaves the page-size select unlabeled and sortable headers without aria-sort;
// fill both in so the table passes axe and announces its order.
function patchAria() {
  root.value
    ?.querySelector('.el-pagination__sizes input:not([aria-label])')
    ?.setAttribute('aria-label', t('table.pageSize'))
  for (const field of shown.value) {
    if (!field.sortable) continue
    const order = props.table.sort?.prop === field.prop ? props.table.sort.order : undefined
    for (const header of root.value?.querySelectorAll(`th.bk-col-${field.prop}`) ?? []) {
      header.setAttribute(
        'aria-sort',
        order === 'asc' ? 'ascending' : order === 'desc' ? 'descending' : 'none'
      )
    }
  }
}
onMounted(patchAria)
onUpdated(patchAria)
watch(
  () => props.table.sort,
  () => nextTick(patchAria)
)
</script>

<template>
  <div ref="root" class="bk-pro-table">
    <div v-if="slots.toolbar" class="bk-pro-table__toolbar">
      <slot name="toolbar" />
    </div>
    <ElTable
      ref="tableRef"
      v-loading="props.table.loading"
      :data="props.table.list"
      :row-key="props.rowKey as string"
      :empty-text="t('common.empty')"
      :size="props.size"
      :default-sort="defaultSort"
      :header-cell-class-name="headerClass"
      :show-summary="Boolean(props.summary)"
      :summary-method="summaryMethod"
      :tree-props="{ children: props.childrenKey }"
      :default-expand-all="props.defaultExpandAll"
      border
      @selection-change="emit('selection-change', $event)"
      @sort-change="onSortChange"
    >
      <ElTableColumn v-if="props.selection" type="selection" width="48" fixed="left" />
      <ElTableColumn
        v-for="field in shown"
        :key="field.prop"
        :prop="field.prop"
        :label="field.label"
        :width="field.width"
        :min-width="field.minWidth ?? 120"
        :align="field.align"
        :fixed="field.fixed"
        :sortable="field.sortable ? 'custom' : false"
        :sort-orders="['ascending', 'descending', null]"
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
    <div v-if="props.pagination" class="bk-pro-table__pagination">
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
