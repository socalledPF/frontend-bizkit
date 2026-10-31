<script setup lang="ts">
import { computed, ref } from 'vue'
import { DatePicker, PickerGroup, TimePicker, type PickerConfirmEventParams } from 'vant'
import { fieldComponentEmits, fieldComponentProps, useHotshoe, useDisplayText } from '@hotshoe/vue'
import PopupField from './PopupField.vue'
import { columnsDate, dateBounds, splitDatetime, usePickerProps } from './picker'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const { t } = useHotshoe()
const text = useDisplayText(props, 'datetimeRange')
const { fieldAttrs, pickerAttrs } = usePickerProps(props)
const open = ref(false)
const ends = computed(() => {
  const [start, end] = Array.isArray(props.modelValue) ? props.modelValue.map(splitDatetime) : []
  return start && end ? { start, end } : undefined
})
const bounds = computed(() =>
  dateBounds(
    ends.value ? [columnsDate(ends.value.start.date), columnsDate(ends.value.end.date)] : []
  )
)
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
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <PopupField
    v-else
    v-model:open="open"
    :text="ends ? text : ''"
    :label="props.label"
    :placeholder="props.placeholder"
    :disabled="props.disabled"
    :field-attrs="fieldAttrs"
  >
    <!-- `fieldProps.picker` configures both date pickers, e.g. their minDate and maxDate. -->
    <PickerGroup :title="props.label" :tabs="tabs" @confirm="confirm" @cancel="open = false">
      <DatePicker
        :min-date="bounds.minDate"
        :max-date="bounds.maxDate"
        v-bind="pickerAttrs"
        :model-value="ends?.start.date ?? []"
      />
      <TimePicker :model-value="ends?.start.time ?? []" :columns-type="[...seconds]" />
      <DatePicker
        :min-date="bounds.minDate"
        :max-date="bounds.maxDate"
        v-bind="pickerAttrs"
        :model-value="ends?.end.date ?? []"
      />
      <TimePicker :model-value="ends?.end.time ?? []" :columns-type="[...seconds]" />
    </PickerGroup>
  </PopupField>
</template>
