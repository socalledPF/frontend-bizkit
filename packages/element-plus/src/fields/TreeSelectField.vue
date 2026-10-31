<script setup lang="ts">
import { computed } from 'vue'
import { ElTreeSelect } from 'element-plus'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'treeSelect')
const value = computed(() => (props.modelValue ?? undefined) as string | number | undefined)
// Every node can be picked (check-strictly), and nodes render up front so a nested value
// shows its label before its branch is expanded.
const treeProps = { label: 'label', children: 'children', disabled: 'disabled' }
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <ElTreeSelect
    v-else
    class="hs-field-block"
    check-strictly
    clearable
    node-key="value"
    :render-after-expand="false"
    v-bind="props.fieldProps"
    :model-value="value"
    :data="props.options"
    :props="treeProps"
    :placeholder="props.placeholder"
    :aria-label="props.label"
    :disabled="props.disabled"
    :loading="props.loading"
    @update:model-value="emit('update:modelValue', $event ?? null)"
  />
</template>
