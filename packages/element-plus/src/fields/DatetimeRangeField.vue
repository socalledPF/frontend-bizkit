<script setup lang="ts">
import { computed } from 'vue'
import { ElDatePicker } from 'element-plus'
import { fieldComponentEmits, fieldComponentProps, useHotshoe, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const { t } = useHotshoe()
const text = useDisplayText(props, 'datetimeRange')
const value = computed(() => (props.modelValue ?? null) as [string, string] | null)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <ElDatePicker
    v-else
    class="hs-field-block"
    type="datetimerange"
    value-format="YYYY-MM-DD HH:mm:ss"
    range-separator="~"
    :start-placeholder="t('common.startTime')"
    :end-placeholder="t('common.endTime')"
    v-bind="props.fieldProps"
    :model-value="value"
    :aria-label="props.label"
    :disabled="props.disabled"
    @update:model-value="emit('update:modelValue', $event ?? null)"
  />
</template>
