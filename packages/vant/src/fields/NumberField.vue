<script setup lang="ts">
import { computed } from 'vue'
import { Field } from 'vant'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'number')
const value = computed(() => (props.modelValue == null ? '' : String(props.modelValue)))

// Field type="number" yields strings; the contract carries numbers, or null when cleared.
function update(input: string) {
  const number = Number(input)
  emit('update:modelValue', input === '' || Number.isNaN(number) ? null : number)
}
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <Field
    v-else
    type="number"
    v-bind="props.fieldProps"
    :model-value="value"
    :placeholder="props.placeholder"
    :label="props.label"
    label-class="hs-sr-only"
    :disabled="props.disabled"
    @update:model-value="update"
  />
</template>
