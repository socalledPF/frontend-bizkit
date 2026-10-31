<script setup lang="ts">
import { computed } from 'vue'
import { NDatePicker } from 'naive-ui'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'datetime')
// Naive turns uncontrolled when `value` is undefined, so an empty model maps to null.
const value = computed(() => (props.modelValue ?? null) as string | null)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <NDatePicker
    v-else
    class="hs-field-block"
    type="datetime"
    value-format="yyyy-MM-dd HH:mm:ss"
    clearable
    v-bind="props.fieldProps"
    :formatted-value="value"
    :placeholder="props.placeholder ?? ''"
    :aria-label="props.label"
    :disabled="props.disabled"
    @update:formatted-value="emit('update:modelValue', $event ?? null)"
  />
</template>
