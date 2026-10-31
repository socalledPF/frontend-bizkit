<script setup lang="ts">
import { computed } from 'vue'
import { ElDatePicker } from 'element-plus'
import { fieldComponentEmits, fieldComponentProps, useHotshoe, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const { t } = useHotshoe()
const text = useDisplayText(props, 'dateRange')
const value = computed(() => (props.modelValue ?? null) as [string, string] | null)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <ElDatePicker
    v-else
    class="hs-field-block"
    type="daterange"
    value-format="YYYY-MM-DD"
    range-separator="~"
    :start-placeholder="t('common.startDate')"
    :end-placeholder="t('common.endDate')"
    v-bind="props.fieldProps"
    :model-value="value"
    :aria-label="props.label"
    :disabled="props.disabled"
    @update:model-value="emit('update:modelValue', $event ?? null)"
  />
</template>
