<script setup lang="ts">
import { ElDescriptions, ElDescriptionsItem } from 'element-plus'
import { computed } from 'vue'
import type { Recordable } from '@bizkit/shared'
import { BizField, descriptionsProps, useSchemaView } from '@bizkit/vue'
import ValueDisplay from './ValueDisplay.vue'

const props = defineProps(descriptionsProps)
const { fields, display } = useSchemaView(() => props.schema, 'detail')
const data = computed(() => props.data as Recordable)
</script>

<template>
  <ElDescriptions
    class="bk-descriptions"
    :title="props.title"
    :column="props.columns"
    :label-width="props.labelWidth"
    border
  >
    <!-- A sub table takes the whole row and shows its rows as a read-only table. -->
    <ElDescriptionsItem
      v-for="field in fields"
      :key="field.prop"
      :label="field.label"
      :span="field.valueType === 'subTable' ? props.columns : (field.span ?? 1)"
    >
      <slot :name="`item-${field.prop}`" v-bind="{ value: data[field.prop], field, data }">
        <BizField
          v-if="field.valueType === 'subTable'"
          value-type="subTable"
          readonly
          :model-value="data[field.prop]"
          :columns="field.columns"
          :label="field.label"
        />
        <ValueDisplay v-else :items="display(field, data)" />
      </slot>
    </ElDescriptionsItem>
  </ElDescriptions>
</template>
