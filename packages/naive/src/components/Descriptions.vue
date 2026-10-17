<script setup lang="ts">
import { computed } from 'vue'
import { NDescriptions, NDescriptionsItem } from 'naive-ui'
import type { Recordable } from '@bizkit/shared'
import { descriptionsProps, useSchemaView } from '@bizkit/vue'
import { toCssLength } from './labels'
import ValueDisplay from './ValueDisplay.vue'

const props = defineProps(descriptionsProps)
const { fields, display } = useSchemaView(() => props.schema, 'detail')
const data = computed(() => props.data as Recordable)
const labelStyle = computed(() =>
  props.labelWidth === undefined ? undefined : { width: toCssLength(props.labelWidth) }
)
</script>

<template>
  <NDescriptions
    class="bk-descriptions"
    :title="props.title"
    :column="props.columns"
    label-placement="left"
    :label-style="labelStyle"
    bordered
  >
    <NDescriptionsItem
      v-for="field in fields"
      :key="field.prop"
      :label="field.label"
      :span="field.span ?? 1"
    >
      <slot :name="`item-${field.prop}`" v-bind="{ value: data[field.prop], field, data }">
        <ValueDisplay :items="display(field, data)" />
      </slot>
    </NDescriptionsItem>
  </NDescriptions>
</template>
