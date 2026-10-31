<script setup lang="ts">
import { computed } from 'vue'
import { NCheckbox, NCheckboxGroup, NSpace } from 'naive-ui'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'checkbox')
// Naive turns uncontrolled when `value` is undefined, so an empty model maps to null.
const value = computed(() => (props.modelValue ?? []) as Array<string | number>)
// NCheckbox values are string | number only.
const choices = computed(() =>
  props.options.map(({ label, value, disabled }) => ({
    label,
    value: value as string | number,
    disabled
  }))
)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <NCheckboxGroup
    v-else
    v-bind="props.fieldProps"
    :value="value"
    :aria-label="props.label"
    :disabled="props.disabled"
    @update:value="emit('update:modelValue', $event)"
  >
    <NSpace>
      <NCheckbox
        v-for="option in choices"
        :key="String(option.value)"
        :value="option.value"
        :label="option.label"
        :disabled="option.disabled"
      />
    </NSpace>
  </NCheckboxGroup>
</template>
