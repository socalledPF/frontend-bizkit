<script setup lang="ts">
import { computed } from 'vue'
import { NSwitch } from 'naive-ui'
import { fieldComponentEmits, fieldComponentProps } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const value = computed(() => (props.modelValue ?? false) as boolean)
</script>

<template>
  <NSwitch
    v-bind="props.fieldProps"
    :value="value"
    :aria-label="props.label"
    :disabled="props.disabled || props.readonly"
    @update:value="emit('update:modelValue', $event)"
  />
</template>
