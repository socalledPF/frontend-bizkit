<script setup lang="ts">
import { computed } from 'vue'
import { NTreeSelect, type TreeSelectOption } from 'naive-ui'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'treeSelect')
// Naive turns uncontrolled when `value` is undefined, so an empty model maps to null.
const value = computed(() => (props.modelValue ?? null) as string | number | null)
// Naive types node keys as string | number; boolean values are not used in trees.
const treeOptions = computed(() => props.options as unknown as TreeSelectOption[])
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <NTreeSelect
    v-else
    clearable
    key-field="value"
    v-bind="props.fieldProps"
    :value="value"
    :options="treeOptions"
    :placeholder="props.placeholder ?? ''"
    :aria-label="props.label"
    :disabled="props.disabled"
    :loading="props.loading"
    @update:value="emit('update:modelValue', $event ?? null)"
  />
</template>
