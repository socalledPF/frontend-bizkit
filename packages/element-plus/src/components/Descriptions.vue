<script setup lang="ts">
import { ElDescriptions, ElDescriptionsItem } from 'element-plus'
import { computed } from 'vue'
import type { Recordable } from '@bizkit/shared'
import { descriptionsProps, useSchemaView } from '@bizkit/vue'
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
    <ElDescriptionsItem
      v-for="field in fields"
      :key="field.prop"
      :label="field.label"
      :span="field.span ?? 1"
    >
      <slot :name="`item-${field.prop}`" v-bind="{ value: data[field.prop], field, data }">
        <ValueDisplay :items="display(field, data)" />
      </slot>
    </ElDescriptionsItem>
  </ElDescriptions>
</template>
