<script setup lang="ts">
import { computed, ref } from 'vue'
import { DatePicker, PickerGroup, TimePicker, type PickerConfirmEventParams } from 'vant'
import { fieldComponentEmits, fieldComponentProps, useBizKit, useDisplayText } from '@bizkit/vue'
import PopupField from './PopupField.vue'
import { splitDatetime, usePickerProps } from './picker'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const { t } = useBizKit()
const text = useDisplayText(props, 'datetime')
const { fieldAttrs, pickerAttrs } = usePickerProps(props)
const open = ref(false)
const parts = computed(() => splitDatetime(props.modelValue))
const seconds = ['hour', 'minute', 'second'] as const

function confirm([date, time]: PickerConfirmEventParams[]) {
  open.value = false
  emit('update:modelValue', `${date.selectedValues.join('-')} ${time.selectedValues.join(':')}`)
}
</script>

<template>
  <span v-if="props.readonly" class="bk-field-readonly">{{ text }}</span>
  <PopupField
    v-else
    v-model:open="open"
    :text="parts ? text : ''"
    :label="props.label"
    :placeholder="props.placeholder"
    :disabled="props.disabled"
    :field-attrs="fieldAttrs"
  >
    <PickerGroup
      :title="props.label"
      :tabs="[t('common.date'), t('common.time')]"
      v-bind="pickerAttrs"
      @confirm="confirm"
      @cancel="open = false"
    >
      <DatePicker :model-value="parts?.date ?? []" />
      <TimePicker :model-value="parts?.time ?? []" :columns-type="[...seconds]" />
    </PickerGroup>
  </PopupField>
</template>
