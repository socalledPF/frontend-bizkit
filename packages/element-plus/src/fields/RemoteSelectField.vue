<script setup lang="ts">
import { computed } from 'vue'
import { ElOption, ElSelect } from 'element-plus'
import { fieldComponentEmits, fieldComponentProps, useRemoteSelect } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
// useRemoteSelect debounces the search, so Element Plus passes keystrokes straight through.
const remote = useRemoteSelect(props)
const value = computed(
  () => (props.modelValue ?? undefined) as string | number | boolean | undefined
)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ remote.text.value }}</span>
  <ElSelect
    v-else
    class="hs-field-block"
    filterable
    remote
    clearable
    remote-show-suffix
    :debounce="0"
    v-bind="props.fieldProps"
    :model-value="value"
    :remote-method="remote.search"
    :placeholder="props.placeholder"
    :aria-label="props.label"
    :disabled="props.disabled"
    :loading="remote.loading.value"
    @visible-change="$event && remote.open()"
    @update:model-value="emit('update:modelValue', $event ?? null)"
  >
    <ElOption
      v-for="option in remote.options.value"
      :key="String(option.value)"
      :label="option.label"
      :value="option.value"
      :disabled="option.disabled"
    />
  </ElSelect>
</template>
