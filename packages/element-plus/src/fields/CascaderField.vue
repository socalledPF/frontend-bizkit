<script setup lang="ts">
import { computed, onMounted, onUpdated, ref } from 'vue'
import { ElCascader, type CascaderOption } from 'element-plus'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'cascader')
const value = computed(() => (props.modelValue ?? []) as Array<string | number>)
const cascaderProps = { value: 'value', label: 'label', children: 'children', disabled: 'disabled' }
// Element Plus types node values as string | number; boolean values are not used in trees.
const cascaderOptions = computed(() => props.options as CascaderOption[])

// ElCascader forwards no ARIA attributes to its input; name it directly.
const root = ref<HTMLElement>()
function nameInput() {
  const input = root.value?.querySelector('input')
  if (input && props.label) input.setAttribute('aria-label', props.label)
}
onMounted(nameInput)
onUpdated(nameInput)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <div v-else ref="root" class="hs-field-block">
    <ElCascader
      class="hs-field-block"
      clearable
      separator=" / "
      v-bind="props.fieldProps"
      :model-value="value"
      :options="cascaderOptions"
      :props="cascaderProps"
      :placeholder="props.placeholder"
      :disabled="props.disabled"
      @update:model-value="emit('update:modelValue', $event ?? null)"
    />
  </div>
</template>
