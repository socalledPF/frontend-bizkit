<script setup lang="ts">
import { computed } from 'vue'
import { ElRadio, ElRadioGroup } from 'element-plus'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'radio')
const value = computed(
  () => (props.modelValue ?? undefined) as string | number | boolean | undefined
)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <ElRadioGroup
    v-else
    v-bind="props.fieldProps"
    :model-value="value"
    :aria-label="props.label"
    :disabled="props.disabled"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <ElRadio
      v-for="option in props.options"
      :key="String(option.value)"
      :value="option.value"
      :disabled="option.disabled"
    >
      {{ option.label }}
    </ElRadio>
  </ElRadioGroup>
</template>
