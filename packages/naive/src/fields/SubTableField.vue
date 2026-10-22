<script setup lang="ts">
import { computed, h } from 'vue'
import { NButton, NDataTable, type DataTableColumns } from 'naive-ui'
import {
  BizField,
  fieldComponentEmits,
  fieldComponentProps,
  useBizKit,
  useSubTable,
  type SubTableCell
} from '@bizkit/vue'
import ValueDisplay from '../components/ValueDisplay.vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const { t } = useBizKit()
const table = useSubTable(props, (rows) => emit('update:modelValue', rows))

interface Row {
  key: string
  index: number
  cells: SubTableCell[]
}
const data = computed<Row[]>(() =>
  table.rows.value.map((row, index) => ({
    key: table.keys.value[index],
    index,
    cells: table.cells(row, index)
  }))
)

function cell(row: Row, at: number, prop: string) {
  const resolved = row.cells[at]
  if (resolved.hidden) return null
  if (props.readonly) return h(ValueDisplay, { items: resolved.display })
  return [
    h(BizField, {
      ...resolved.bindings,
      'onUpdate:modelValue': (value: unknown) => table.update(row.index, prop, value)
    }),
    resolved.error
      ? h('div', { class: 'bk-sub-table__error', role: 'alert' }, resolved.error)
      : null
  ]
}

const toPixels = (value: string | number | undefined, fallback: number) =>
  typeof value === 'number' ? value : Number.parseFloat(value ?? '') || fallback
// Naive scrolls sideways only when it knows the full width, as in ProTable.
const scrollX = computed(
  () =>
    64 +
    table.columns.value.reduce((sum, column) => sum + toPixels(column.width, 140), 0) +
    (table.editable.value ? 80 : 0)
)

// Naive renders cells through column render functions.
const columns = computed<DataTableColumns<Row>>(() => [
  {
    key: '__index',
    title: table.labels.index.value,
    width: 64,
    align: 'center',
    render: (row) => row.index + 1
  },
  ...table.columns.value.map((column, at) => ({
    key: column.prop,
    width: column.width,
    minWidth: 140,
    title: () => [
      column.required
        ? h('span', { class: 'bk-sub-table__required', 'aria-hidden': 'true' }, '*')
        : null,
      column.label
    ],
    render: (row: Row) => cell(row, at, column.prop)
  })),
  ...(table.editable.value
    ? [
        {
          key: '__actions',
          title: t('common.actions'),
          width: 80,
          render: (row: Row) =>
            h(
              NButton,
              {
                text: true,
                type: 'error',
                'aria-label': table.labels.remove(row.index),
                disabled: !table.canRemove.value,
                onClick: () => table.remove(row.index)
              },
              () => t('common.delete')
            )
        }
      ]
    : [])
])
</script>

<template>
  <div class="bk-sub-table bk-field-block" role="group" :aria-label="props.label">
    <NDataTable
      v-bind="table.passthrough.value"
      :columns="columns"
      :data="data"
      :row-key="(row: Row) => row.key"
      :scroll-x="scrollX"
      size="small"
      :bordered="true"
    >
      <template #empty>{{ t('common.empty') }}</template>
    </NDataTable>
    <NButton
      v-if="table.editable.value"
      class="bk-sub-table__add"
      dashed
      :disabled="!table.canAdd.value"
      @click="table.add()"
    >
      {{ table.labels.add.value }}
    </NButton>
  </div>
</template>
