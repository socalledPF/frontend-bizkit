<script setup lang="ts">
import { Button } from 'vant'
import {
  BizField,
  fieldComponentEmits,
  fieldComponentProps,
  useBizKit,
  useSubTable
} from '@bizkit/vue'
import ValueDisplay from '../components/ValueDisplay.vue'

// On a phone every row is a card of label / control pairs instead of a wide table.
const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const { t } = useBizKit()
const table = useSubTable(props, (rows) => emit('update:modelValue', rows))
</script>

<template>
  <div class="bk-sub-table" role="group" :aria-label="props.label">
    <p v-if="!table.rows.value.length" class="bk-sub-table__empty">{{ t('common.empty') }}</p>
    <section
      v-for="(row, index) in table.rows.value"
      :key="table.keys.value[index]"
      class="bk-sub-table__card"
      :aria-label="table.labels.row(index)"
    >
      <header class="bk-sub-table__head">
        <span>{{ table.labels.row(index) }}</span>
        <button
          v-if="table.editable.value"
          type="button"
          class="bk-sub-table__remove"
          :aria-label="table.labels.remove(index)"
          :disabled="!table.canRemove.value"
          @click="table.remove(index)"
        >
          {{ t('common.delete') }}
        </button>
      </header>
      <template v-for="(cell, at) in table.cells(row, index)" :key="cell.prop">
        <div v-if="!cell.hidden" class="bk-sub-table__cell">
          <span class="bk-sub-table__label">
            <span
              v-if="table.columns.value[at].required"
              class="bk-sub-table__required"
              aria-hidden="true"
              >*</span
            >{{ table.columns.value[at].label }}
          </span>
          <ValueDisplay v-if="props.readonly" :items="cell.display" />
          <div v-else class="bk-sub-table__control">
            <BizField
              v-bind="cell.bindings"
              @update:model-value="table.update(index, cell.prop, $event)"
            />
            <div v-if="cell.error" class="bk-sub-table__error" role="alert">{{ cell.error }}</div>
          </div>
        </div>
      </template>
    </section>
    <Button
      v-if="table.editable.value"
      class="bk-sub-table__add"
      size="small"
      plain
      block
      icon="plus"
      :disabled="!table.canAdd.value"
      @click="table.add()"
    >
      {{ table.labels.add.value }}
    </Button>
  </div>
</template>
