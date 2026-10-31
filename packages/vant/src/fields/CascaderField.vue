<script setup lang="ts">
import { computed, ref } from 'vue'
import { Cascader, type CascaderOption } from 'vant'
import type { FieldOption } from '@hotshoe/shared'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'
import PopupField from './PopupField.vue'
import { usePickerProps } from './picker'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'cascader')
const { fieldAttrs, pickerAttrs } = usePickerProps(props)
const open = ref(false)
const path = computed(() => (Array.isArray(props.modelValue) ? props.modelValue : []))
// Vant's value is the leaf; the contract's is the path to it.
const leaf = computed(() => path.value.at(-1) as string | number | undefined)
const fieldNames = { text: 'label', value: 'value', children: 'children' }
const cascaderOptions = computed(() => props.options as unknown as CascaderOption[])

function finish({ selectedOptions }: { selectedOptions: CascaderOption[] }) {
  open.value = false
  emit(
    'update:modelValue',
    (selectedOptions as unknown as FieldOption[]).map((option) => option.value)
  )
}
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <PopupField
    v-else
    v-model:open="open"
    :text="path.length ? text : ''"
    :label="props.label"
    :placeholder="props.placeholder"
    :disabled="props.disabled"
    :loading="props.loading"
    :field-attrs="fieldAttrs"
  >
    <Cascader
      v-bind="pickerAttrs"
      :model-value="leaf"
      :title="props.label"
      :options="cascaderOptions"
      :field-names="fieldNames"
      @close="open = false"
      @finish="finish"
    />
  </PopupField>
</template>
