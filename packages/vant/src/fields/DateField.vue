<script setup lang="ts">
import { computed, ref } from 'vue'
import { DatePicker, type PickerConfirmEventParams } from 'vant'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'
import PopupField from './PopupField.vue'
import { dateBounds, fromYmd, usePickerProps } from './picker'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'date')
const { fieldAttrs, pickerAttrs } = usePickerProps(props)
const open = ref(false)
const parts = computed(() =>
  typeof props.modelValue === 'string' && props.modelValue ? props.modelValue.split('-') : []
)
const bounds = computed(() => dateBounds([fromYmd(props.modelValue)]))

function confirm({ selectedValues }: PickerConfirmEventParams) {
  open.value = false
  emit('update:modelValue', selectedValues.join('-'))
}
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <PopupField
    v-else
    v-model:open="open"
    :text="parts.length ? text : ''"
    :label="props.label"
    :placeholder="props.placeholder"
    :disabled="props.disabled"
    :field-attrs="fieldAttrs"
  >
    <DatePicker
      :min-date="bounds.minDate"
      :max-date="bounds.maxDate"
      v-bind="pickerAttrs"
      :title="props.label"
      :model-value="parts"
      @confirm="confirm"
      @cancel="open = false"
    />
  </PopupField>
</template>
