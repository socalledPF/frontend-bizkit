<script setup lang="ts">
import { computed } from 'vue'
import { ElCheckbox, ElCheckboxGroup } from 'element-plus'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'checkbox')
const value = computed(() => (props.modelValue ?? []) as Array<string | number>)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <ElCheckboxGroup
    v-else
    v-bind="props.fieldProps"
    :model-value="value"
    :aria-label="props.label"
    :disabled="props.disabled"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <ElCheckbox
      v-for="option in props.options"
      :key="String(option.value)"
      :value="option.value"
      :disabled="option.disabled"
    >
      {{ option.label }}
    </ElCheckbox>
  </ElCheckboxGroup>
</template>
