<script setup lang="ts">
import { computed } from 'vue'
import { NSelect } from 'naive-ui'
import { fieldComponentEmits, fieldComponentProps, useRemoteSelect } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const remote = useRemoteSelect(props)
// Naive turns uncontrolled when `value` is undefined, so an empty model maps to null.
const value = computed(() => (props.modelValue ?? null) as string | number | null)
// The search input of a filterable NSelect is a separate, unnamed <input>; it gets the label too.
// NSelect option values are string | number only.
const selectOptions = computed(() =>
  remote.options.value.map(({ label, value, disabled }) => ({
    label,
    value: value as string | number,
    disabled
  }))
)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ remote.text.value }}</span>
  <NSelect
    v-else
    filterable
    remote
    clearable
    v-bind="props.fieldProps"
    :value="value"
    :options="selectOptions"
    :placeholder="props.placeholder ?? ''"
    :aria-label="props.label"
    :input-props="{ 'aria-label': props.label }"
    :disabled="props.disabled"
    :loading="remote.loading.value"
    @search="remote.search"
    @update:show="$event && remote.open()"
    @update:value="emit('update:modelValue', $event)"
  />
</template>
