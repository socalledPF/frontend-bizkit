<script setup lang="ts">
import { computed, ref } from 'vue'
import { Picker, type PickerConfirmEventParams } from 'vant'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'
import PopupField from './PopupField.vue'
import { usePickerProps } from './picker'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'select')
const { fieldAttrs, pickerAttrs } = usePickerProps(props)
const open = ref(false)
const columns = computed(() =>
  props.options.map((option) => ({
    text: option.label,
    value: option.value as string | number,
    disabled: option.disabled
  }))
)
const selected = computed(() =>
  props.modelValue == null ? [] : [props.modelValue as string | number]
)

function confirm({ selectedValues }: PickerConfirmEventParams) {
  open.value = false
  emit('update:modelValue', selectedValues[0] ?? null)
}
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <PopupField
    v-else
    v-model:open="open"
    :text="props.modelValue == null ? '' : text"
    :label="props.label"
    :placeholder="props.placeholder"
    :disabled="props.disabled"
    :loading="props.loading"
    :field-attrs="fieldAttrs"
  >
    <Picker
      v-bind="pickerAttrs"
      :loading="props.loading"
      :title="props.label"
      :columns="columns"
      :model-value="selected"
      @confirm="confirm"
      @cancel="open = false"
    />
  </PopupField>
</template>
