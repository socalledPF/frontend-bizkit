<script setup lang="ts">
import { computed } from 'vue'
import { Cell, CellGroup } from 'vant'
import type { Recordable } from '@bizkit/shared'
import { descriptionsProps, useSchemaView } from '@bizkit/vue'
import ValueDisplay from './ValueDisplay.vue'

// Mobile details are single-column; `columns` and field spans do not apply.
const props = defineProps(descriptionsProps)
const { fields, display } = useSchemaView(() => props.schema, 'detail')
const data = computed(() => props.data as Recordable)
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
  <CellGroup class="bk-descriptions" :title="props.title" inset>
    <Cell
      v-for="field in fields"
      :key="field.prop"
      :title="field.label"
      :title-style="titleStyle"
      :data-prop="field.prop"
    >
      <template #value>
        <slot :name="`item-${field.prop}`" v-bind="{ value: data[field.prop], field, data }">
          <ValueDisplay :items="display(field, data)" />
        </slot>
      </template>
    </Cell>
  </CellGroup>
</template>
