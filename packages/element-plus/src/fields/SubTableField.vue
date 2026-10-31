<script setup lang="ts">
import { computed } from 'vue'
import { ElButton, ElTable, ElTableColumn } from 'element-plus'
import {
  HsField,
  fieldComponentEmits,
  fieldComponentProps,
  useHotshoe,
  useSubTable
} from '@hotshoe/vue'
import ValueDisplay from '../components/ValueDisplay.vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const { t } = useHotshoe()
const table = useSubTable(props, (rows) => emit('update:modelValue', rows))
// ElTable needs a key per row; the cells are resolved once per render.
const data = computed(() =>
  table.rows.value.map((row, index) => ({
    key: table.keys.value[index],
    index,
    cells: table.cells(row, index)
  }))
)
</script>

<template>
  <div class="hs-sub-table hs-field-block" role="group" :aria-label="props.label">
    <ElTable
      v-bind="table.passthrough.value"
      :data="data"
      row-key="key"
      border
      size="small"
      :empty-text="t('common.empty')"
    >
      <ElTableColumn :label="table.labels.index.value" width="64" align="center">
        <template #default="{ row }">{{ row.index + 1 }}</template>
      </ElTableColumn>
      <ElTableColumn
        v-for="(column, at) in table.columns.value"
        :key="column.prop"
        :width="column.width"
        :min-width="140"
      >
        <template #header>
          <span v-if="column.required" class="hs-sub-table__required" aria-hidden="true">*</span>
          {{ column.label }}
        </template>
        <template #default="{ row }">
          <template v-if="!row.cells[at].hidden">
            <ValueDisplay v-if="props.readonly" :items="row.cells[at].display" />
            <template v-else>
              <HsField
                v-bind="row.cells[at].bindings"
                @update:model-value="table.update(row.index, column.prop, $event)"
              />
              <div v-if="row.cells[at].error" class="hs-sub-table__error" role="alert">
                {{ row.cells[at].error }}
              </div>
            </template>
          </template>
        </template>
      </ElTableColumn>
      <ElTableColumn v-if="table.editable.value" :label="t('common.actions')" width="80">
        <template #default="{ row }">
          <ElButton
            link
            type="danger"
            :aria-label="table.labels.remove(row.index)"
            :disabled="!table.canRemove.value"
            @click="table.remove(row.index)"
          >
            {{ t('common.delete') }}
          </ElButton>
        </template>
      </ElTableColumn>
    </ElTable>
    <ElButton
      v-if="table.editable.value"
      class="hs-sub-table__add"
      :disabled="!table.canAdd.value"
      @click="table.add()"
    >
      {{ table.labels.add.value }}
    </ElButton>
  </div>
</template>
