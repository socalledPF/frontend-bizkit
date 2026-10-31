<script setup lang="ts">
import { computed } from 'vue'
import { Field } from 'vant'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'textarea')
const value = computed(() => (props.modelValue ?? '') as string)
// Field only names its <input> through its own label, so the label is visually hidden.
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <Field
    v-else
    type="textarea"
    rows="2"
    autosize
    v-bind="props.fieldProps"
    :model-value="value"
    :placeholder="props.placeholder"
    :label="props.label"
    label-class="hs-sr-only"
    :disabled="props.disabled"
    @update:model-value="emit('update:modelValue', $event)"
  />
</template>
