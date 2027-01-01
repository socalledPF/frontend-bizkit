<script setup lang="ts">
import { computed } from 'vue'
import { NDescriptions, NDescriptionsItem } from 'naive-ui'
import type { Recordable } from '@hotshoe/shared'
import { HsField, descriptionsProps, useSchemaView } from '@hotshoe/vue'
import { toCssLength } from './labels'
import ValueDisplay from './ValueDisplay.vue'

const props = defineProps(descriptionsProps)
const data = computed(() => props.data as Recordable)
const { fields, display } = useSchemaView(
  () => props.schema,
  'detail',
  () => data.value
)
const labelStyle = computed(() =>
  props.labelWidth === undefined ? undefined : { width: toCssLength(props.labelWidth) }
)
</script>

<template>
  <NDescriptions
    class="hs-descriptions"
    :title="props.title"
    :column="props.columns"
    label-placement="left"
    :label-style="labelStyle"
    bordered
  >
    <!-- A sub table takes the whole row and shows its rows as a read-only table. -->
    <NDescriptionsItem
      v-for="field in fields"
      :key="field.prop"
      :label="field.label"
      :span="field.valueType === 'subTable' ? props.columns : (field.span ?? 1)"
    >
      <slot :name="`item-${field.prop}`" v-bind="{ value: data[field.prop], field, data }">
        <HsField
          v-if="field.valueType === 'subTable'"
          value-type="subTable"
          readonly
          :model-value="data[field.prop]"
          :columns="field.columns"
          :label="field.label"
        />
        <HsField
          v-else-if="field.valueType === 'upload' && !field.format"
          value-type="upload"
          readonly
          :model-value="data[field.prop]"
          :field-props="field.fieldProps"
          :label="field.label"
        />
        <ValueDisplay v-else :items="display(field, data)" />
      </slot>
    </NDescriptionsItem>
  </NDescriptions>
</template>
