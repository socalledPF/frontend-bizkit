<script setup lang="ts">
import { computed } from 'vue'
import { ElInputNumber } from 'element-plus'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'number')
const value = computed(() => (props.modelValue ?? null) as number | null)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <ElInputNumber
    v-else
    class="hs-field-block"
    controls-position="right"
    v-bind="props.fieldProps"
    :model-value="value"
    :placeholder="props.placeholder"
    :aria-label="props.label"
    :disabled="props.disabled"
    @update:model-value="emit('update:modelValue', $event ?? null)"
  />
</template>
