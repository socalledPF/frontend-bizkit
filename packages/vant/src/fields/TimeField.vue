<script setup lang="ts">
import { computed, ref } from 'vue'
import { TimePicker, type PickerConfirmEventParams } from 'vant'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'
import PopupField from './PopupField.vue'
import { usePickerProps } from './picker'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'time')
const { fieldAttrs, pickerAttrs } = usePickerProps(props)
const open = ref(false)
const parts = computed(() =>
  typeof props.modelValue === 'string' && props.modelValue ? props.modelValue.split(':') : []
)
const seconds = ['hour', 'minute', 'second'] as const

function confirm({ selectedValues }: PickerConfirmEventParams) {
  open.value = false
  emit('update:modelValue', selectedValues.join(':'))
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
    <TimePicker
      :columns-type="[...seconds]"
      v-bind="pickerAttrs"
      :title="props.label"
      :model-value="parts"
      @confirm="confirm"
      @cancel="open = false"
    />
  </PopupField>
</template>
