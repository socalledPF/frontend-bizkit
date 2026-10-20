<script setup lang="ts">
import { computed, type InputHTMLAttributes } from 'vue'
import { NInput } from 'naive-ui'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@bizkit/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'password')
// NInput turns uncontrolled when `value` is undefined, so an empty model maps to null.
const value = computed(() => (props.modelValue ?? null) as string | null)
// Native attributes only reach the <input> through `inputProps`.
const inputProps = computed<InputHTMLAttributes>(() => ({
  autocomplete: 'new-password',
  ...(props.fieldProps.inputProps as InputHTMLAttributes | undefined),
  'aria-label': props.label
}))
</script>

<template>
  <span v-if="props.readonly" class="bk-field-readonly">{{ text }}</span>
  <NInput
    v-else
    type="password"
    show-password-on="click"
    v-bind="props.fieldProps"
    :value="value"
    :placeholder="props.placeholder ?? ''"
    :disabled="props.disabled"
    :input-props="inputProps"
    @update:value="emit('update:modelValue', $event)"
  />
</template>
