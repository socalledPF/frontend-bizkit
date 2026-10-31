<script setup lang="ts">
import { computed } from 'vue'
import { NCascader, type CascaderOption } from 'naive-ui'
import { findOptionPath } from '@hotshoe/core'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'cascader')
// Naive's value is the leaf; the contract's is the path to it.
const value = computed(() => {
  const path = props.modelValue as Array<string | number> | null | undefined
  return path?.length ? path[path.length - 1] : null
})
// Naive types node values as string | number; boolean values are not used in trees.
const cascaderOptions = computed(() => props.options as unknown as CascaderOption[])

function update(leaf: string | number | null) {
  const path = leaf === null ? [] : findOptionPath(props.options, leaf)
  emit('update:modelValue', path.length ? path.map((option) => option.value) : null)
}
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <NCascader
    v-else
    clearable
    check-strategy="child"
    separator=" / "
    v-bind="props.fieldProps"
    :value="value"
    :options="cascaderOptions"
    :placeholder="props.placeholder ?? ''"
    :aria-label="props.label"
    :disabled="props.disabled"
    @update:value="update"
  />
</template>
