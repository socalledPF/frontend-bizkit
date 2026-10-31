<script setup lang="ts">
import { computed, ref } from 'vue'
import { DatePicker, PickerGroup, TimePicker, type PickerConfirmEventParams } from 'vant'
import { fieldComponentEmits, fieldComponentProps, useHotshoe, useDisplayText } from '@hotshoe/vue'
import PopupField from './PopupField.vue'
import { columnsDate, dateBounds, splitDatetime, usePickerProps } from './picker'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const { t } = useHotshoe()
const text = useDisplayText(props, 'datetime')
const { fieldAttrs, pickerAttrs } = usePickerProps(props)
const open = ref(false)
const parts = computed(() => splitDatetime(props.modelValue))
const bounds = computed(() => dateBounds([parts.value && columnsDate(parts.value.date)]))
const seconds = ['hour', 'minute', 'second'] as const

function confirm([date, time]: PickerConfirmEventParams[]) {
  open.value = false
  emit('update:modelValue', `${date.selectedValues.join('-')} ${time.selectedValues.join(':')}`)
}
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <PopupField
    v-else
    v-model:open="open"
    :text="parts ? text : ''"
    :label="props.label"
    :placeholder="props.placeholder"
    :disabled="props.disabled"
    :field-attrs="fieldAttrs"
  >
    <!-- `fieldProps.picker` configures the date picker, e.g. its minDate and maxDate. -->
    <PickerGroup
      :title="props.label"
      :tabs="[t('common.date'), t('common.time')]"
      @confirm="confirm"
      @cancel="open = false"
    >
      <DatePicker
        :min-date="bounds.minDate"
        :max-date="bounds.maxDate"
        v-bind="pickerAttrs"
        :model-value="parts?.date ?? []"
      />
      <TimePicker :model-value="parts?.time ?? []" :columns-type="[...seconds]" />
    </PickerGroup>
  </PopupField>
</template>
