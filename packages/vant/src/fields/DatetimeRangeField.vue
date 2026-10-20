<script setup lang="ts">
import { computed, ref } from 'vue'
import { DatePicker, PickerGroup, TimePicker, type PickerConfirmEventParams } from 'vant'
import { fieldComponentEmits, fieldComponentProps, useBizKit, useDisplayText } from '@bizkit/vue'
import PopupField from './PopupField.vue'
import { splitDatetime, usePickerProps } from './picker'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const { t } = useBizKit()
const text = useDisplayText(props, 'datetimeRange')
const { fieldAttrs, pickerAttrs } = usePickerProps(props)
const open = ref(false)
const ends = computed(() => {
  const [start, end] = Array.isArray(props.modelValue) ? props.modelValue.map(splitDatetime) : []
  return start && end ? { start, end } : undefined
})
const seconds = ['hour', 'minute', 'second'] as const
const tabs = computed(() => [
  t('common.startDate'),
  t('common.startTime'),
  t('common.endDate'),
  t('common.endTime')
])

function confirm(params: PickerConfirmEventParams[]) {
  open.value = false
  const [startDate, startTime, endDate, endTime] = params.map((param) => param.selectedValues)
  const start = `${startDate.join('-')} ${startTime.join(':')}`
  const end = `${endDate.join('-')} ${endTime.join(':')}`
  // The format sorts as text; an end before its start is taken as the two swapped.
  emit('update:modelValue', start <= end ? [start, end] : [end, start])
}
</script>

<template>
  <span v-if="props.readonly" class="bk-field-readonly">{{ text }}</span>
  <PopupField
    v-else
    v-model:open="open"
    :text="ends ? text : ''"
    :label="props.label"
    :placeholder="props.placeholder"
    :disabled="props.disabled"
    :field-attrs="fieldAttrs"
  >
    <PickerGroup
      :title="props.label"
      :tabs="tabs"
      v-bind="pickerAttrs"
      @confirm="confirm"
      @cancel="open = false"
    >
      <DatePicker :model-value="ends?.start.date ?? []" />
      <TimePicker :model-value="ends?.start.time ?? []" :columns-type="[...seconds]" />
      <DatePicker :model-value="ends?.end.date ?? []" />
      <TimePicker :model-value="ends?.end.time ?? []" :columns-type="[...seconds]" />
    </PickerGroup>
  </PopupField>
</template>
