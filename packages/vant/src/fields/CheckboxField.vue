<script setup lang="ts">
import { computed } from 'vue'
import { Checkbox, CheckboxGroup } from 'vant'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'checkbox')
const value = computed(() => (props.modelValue ?? []) as unknown[])
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <CheckboxGroup
    v-else
    direction="horizontal"
    v-bind="props.fieldProps"
    :model-value="value"
    :aria-label="props.label"
    :disabled="props.disabled"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <Checkbox
      v-for="option in props.options"
      :key="String(option.value)"
      :name="option.value"
      shape="square"
      :disabled="option.disabled"
    >
      {{ option.label }}
    </Checkbox>
  </CheckboxGroup>
</template>
