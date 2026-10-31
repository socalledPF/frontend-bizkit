<script setup lang="ts">
import { computed } from 'vue'
import { NSelect } from 'naive-ui'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'multiSelect')
const value = computed(() => (props.modelValue ?? []) as Array<string | number>)
// NSelect option values are string | number only.
const selectOptions = computed(() =>
  props.options.map(({ label, value, disabled }) => ({
    label,
    value: value as string | number,
    disabled
  }))
)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <NSelect
    v-else
    multiple
    clearable
    v-bind="props.fieldProps"
    :value="value"
    :options="selectOptions"
    :placeholder="props.placeholder ?? ''"
    :aria-label="props.label"
    :disabled="props.disabled"
    :loading="props.loading"
    @update:value="emit('update:modelValue', $event ?? [])"
  />
</template>
