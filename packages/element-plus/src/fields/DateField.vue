<script setup lang="ts">
import { computed } from 'vue'
import { ElDatePicker } from 'element-plus'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'date')
const value = computed(() => (props.modelValue ?? null) as string | null)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <ElDatePicker
    v-else
    class="hs-field-block"
    type="date"
    value-format="YYYY-MM-DD"
    v-bind="props.fieldProps"
    :model-value="value"
    :placeholder="props.placeholder"
    :aria-label="props.label"
    :disabled="props.disabled"
    @update:model-value="emit('update:modelValue', $event ?? null)"
  />
</template>
