<script setup lang="ts">
import { computed } from 'vue'
import { Cell, CellGroup } from 'vant'
import type { Recordable } from '@hotshoe/shared'
import { HsField, descriptionsProps, useSchemaView } from '@hotshoe/vue'
import ValueDisplay from './ValueDisplay.vue'

// Mobile details are single-column; `columns` and field spans do not apply.
const props = defineProps(descriptionsProps)
const data = computed(() => props.data as Recordable)
const { fields, display } = useSchemaView(
  () => props.schema,
  'detail',
  () => data.value
)
const titleStyle = computed(() =>
  props.labelWidth === undefined
    ? undefined
    : {
        flex: 'none',
        width: typeof props.labelWidth === 'number' ? `${props.labelWidth}px` : props.labelWidth
      }
)
</script>

<template>
  <CellGroup class="hs-descriptions" :title="props.title" inset>
    <template v-for="field in fields" :key="field.prop">
      <!-- A sub table is too wide for the value column: its rows follow the title as cards. -->
      <div
        v-if="field.valueType === 'subTable'"
        class="hs-descriptions__block"
        :data-prop="field.prop"
      >
        <div class="hs-descriptions__block-title">{{ field.label }}</div>
        <slot :name="`item-${field.prop}`" v-bind="{ value: data[field.prop], field, data }">
          <HsField
            value-type="subTable"
            readonly
            :model-value="data[field.prop]"
            :columns="field.columns"
            :label="field.label"
          />
        </slot>
      </div>
      <Cell v-else :title="field.label" :title-style="titleStyle" :data-prop="field.prop">
        <template #value>
          <slot :name="`item-${field.prop}`" v-bind="{ value: data[field.prop], field, data }">
            <HsField
              v-if="field.valueType === 'upload' && !field.format"
              value-type="upload"
              readonly
              :model-value="data[field.prop]"
              :field-props="field.fieldProps"
              :label="field.label"
            />
            <ValueDisplay v-else :items="display(field, data)" />
          </slot>
        </template>
      </Cell>
    </template>
  </CellGroup>
</template>
