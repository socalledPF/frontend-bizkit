<script setup lang="ts">
import { computed } from 'vue'
import { Switch } from 'vant'
import { fieldComponentEmits, fieldComponentProps } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const value = computed(() => (props.modelValue ?? false) as boolean)

// Vant's switch is focusable but ignores the keyboard; Space activates it like a native
// switch, reusing Vant's own click handling for disabled state and custom values.
function activate(event: KeyboardEvent) {
  ;(event.currentTarget as HTMLElement).click()
}
</script>

<template>
  <Switch
    v-bind="props.fieldProps"
    :model-value="value"
    :aria-label="props.label"
    :disabled="props.disabled || props.readonly"
    @keydown.space.prevent
    @keyup.space="activate"
    @update:model-value="emit('update:modelValue', $event)"
  />
</template>
