<script setup lang="ts">
import { computed } from 'vue'
import { ElSwitch } from 'element-plus'
import { fieldComponentEmits, fieldComponentProps } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
// ElSwitch writes `inactiveValue` back on mount for a null model (common from JSON APIs).
const value = computed(() => (props.modelValue ?? false) as boolean)
</script>

<template>
  <ElSwitch
    v-bind="props.fieldProps"
    :model-value="value"
    :aria-label="props.label"
    :disabled="props.disabled || props.readonly"
    @update:model-value="emit('update:modelValue', $event)"
  />
</template>
