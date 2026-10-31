<script setup lang="ts">
import { computed } from 'vue'
import { ElInput } from 'element-plus'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'textarea')
const value = computed(() => (props.modelValue ?? '') as string)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <ElInput
    v-else
    type="textarea"
    :rows="3"
    v-bind="props.fieldProps"
    :model-value="value"
    :placeholder="props.placeholder"
    :aria-label="props.label"
    :disabled="props.disabled"
    @update:model-value="emit('update:modelValue', $event)"
  />
</template>
