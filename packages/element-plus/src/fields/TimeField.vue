<script setup lang="ts">
import { computed } from 'vue'
import { ElTimePicker } from 'element-plus'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'time')
const value = computed(() => (props.modelValue ?? null) as string | null)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <ElTimePicker
    v-else
    class="hs-field-block"
    value-format="HH:mm:ss"
    v-bind="props.fieldProps"
    :model-value="value"
    :placeholder="props.placeholder"
    :aria-label="props.label"
    :disabled="props.disabled"
    @update:model-value="emit('update:modelValue', $event ?? null)"
  />
</template>
