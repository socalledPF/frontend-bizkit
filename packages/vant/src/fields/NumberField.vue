<script setup lang="ts">
import { ref, watch } from 'vue'
import { Field } from 'vant'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'number')

// Field type="number" yields strings; the contract carries numbers, or null when cleared.
const format = (value: unknown) => (value == null ? '' : String(value))
const parse = (input: string) => {
  const number = Number(input)
  return input === '' || Number.isNaN(number) ? null : number
}
// What the user has typed so far: `1.` and `1.0` are the number 1 on the way to 1.7, so the
// model only replaces the text when it holds another number.
const draft = ref(format(props.modelValue))
watch(
  () => props.modelValue,
  (value) => {
    if (parse(draft.value) !== parse(format(value))) draft.value = format(value)
  }
)

function update(input: string) {
  draft.value = input
  emit('update:modelValue', parse(input))
}
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <Field
    v-else
    type="number"
    v-bind="props.fieldProps"
    :model-value="draft"
    :placeholder="props.placeholder"
    :label="props.label"
    label-class="hs-sr-only"
    :disabled="props.disabled"
    @update:model-value="update"
    @blur="draft = format(parse(draft))"
  />
</template>
