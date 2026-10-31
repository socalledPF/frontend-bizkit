<script setup lang="ts">
import { Radio, RadioGroup } from 'vant'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'radio')
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <RadioGroup
    v-else
    direction="horizontal"
    v-bind="props.fieldProps"
    :model-value="props.modelValue"
    :aria-label="props.label"
    :disabled="props.disabled"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <Radio
      v-for="option in props.options"
      :key="String(option.value)"
      :name="option.value"
      :disabled="option.disabled"
    >
      {{ option.label }}
    </Radio>
  </RadioGroup>
</template>
