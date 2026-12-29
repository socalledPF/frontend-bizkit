<script setup lang="ts">
import { computed } from 'vue'
import { ElOption, ElSelect } from 'element-plus'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'select')
const value = computed(
  () => (props.modelValue ?? undefined) as string | number | boolean | undefined
)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <ElSelect
    v-else
    class="hs-field-block"
    clearable
    v-bind="props.fieldProps"
    :model-value="value"
    :placeholder="props.placeholder"
    :aria-label="props.label"
    :disabled="props.disabled"
    :loading="props.loading"
    @update:model-value="emit('update:modelValue', $event ?? null)"
  >
    <ElOption
      v-for="option in props.options"
      :key="String(option.value)"
      :label="option.label"
      :value="option.value"
      :disabled="option.disabled"
    />
  </ElSelect>
</template>
