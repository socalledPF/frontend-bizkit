<script setup lang="ts">
import { computed } from 'vue'
import { NDatePicker } from 'naive-ui'
import { fieldComponentEmits, fieldComponentProps, useHotshoe, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const { t } = useHotshoe()
const text = useDisplayText(props, 'dateRange')
const value = computed(() => (props.modelValue ?? null) as [string, string] | null)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <NDatePicker
    v-else
    class="hs-field-block"
    type="daterange"
    value-format="yyyy-MM-dd"
    separator="~"
    clearable
    :start-placeholder="t('common.startDate')"
    :end-placeholder="t('common.endDate')"
    v-bind="props.fieldProps"
    :formatted-value="value"
    :aria-label="props.label"
    :disabled="props.disabled"
    @update:formatted-value="emit('update:modelValue', $event ?? null)"
  />
</template>
