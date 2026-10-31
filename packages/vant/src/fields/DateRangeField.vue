<script setup lang="ts">
import { computed, ref } from 'vue'
import { Calendar } from 'vant'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'
import PopupField from './PopupField.vue'
import { fromYmd, toYmd, usePickerProps } from './picker'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'dateRange')
const { fieldAttrs, pickerAttrs } = usePickerProps(props)
const open = ref(false)
const range = computed(() => {
  const [start, end] = Array.isArray(props.modelValue) ? props.modelValue.map(fromYmd) : []
  return start && end ? [start, end] : null
})
// Vant's calendar starts today and renders every month in range. Admin filters look back,
// so default to the last year through next quarter, widened to include the current value.
const today = new Date()
const minDate = computed(() => {
  const yearAgo = new Date(today.getFullYear() - 1, today.getMonth(), 1)
  return range.value && range.value[0] < yearAgo ? range.value[0] : yearAgo
})
const maxDate = computed(() => {
  const nextQuarter = new Date(today.getFullYear(), today.getMonth() + 4, 0)
  return range.value && range.value[1] > nextQuarter ? range.value[1] : nextQuarter
})

function confirm(dates: Date[]) {
  open.value = false
  emit('update:modelValue', dates.map(toYmd))
}
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <PopupField
    v-else
    v-model:open="open"
    :popup="false"
    :text="range ? text : ''"
    :label="props.label"
    :placeholder="props.placeholder"
    :disabled="props.disabled"
    :field-attrs="fieldAttrs"
  >
    <Calendar
      v-model:show="open"
      type="range"
      allow-same-day
      teleport="body"
      :title="props.label"
      :min-date="minDate"
      :max-date="maxDate"
      v-bind="pickerAttrs"
      :default-date="range"
      @confirm="confirm"
    />
  </PopupField>
</template>
