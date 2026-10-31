<script setup lang="ts">
import { computed } from 'vue'
import { NRadio, NRadioGroup, NSpace } from 'naive-ui'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'radio')
// Naive turns uncontrolled when `value` is undefined, so an empty model maps to null.
const value = computed(() => (props.modelValue ?? null) as string | number | boolean | null)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <NRadioGroup
    v-else
    v-bind="props.fieldProps"
    :value="value"
    :aria-label="props.label"
    :disabled="props.disabled"
    @update:value="emit('update:modelValue', $event)"
  >
    <NSpace>
      <NRadio
        v-for="option in props.options"
        :key="String(option.value)"
        :value="option.value"
        :label="option.label"
        :disabled="option.disabled"
      />
    </NSpace>
  </NRadioGroup>
</template>
