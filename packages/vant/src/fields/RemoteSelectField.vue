<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Picker, Search, type PickerConfirmEventParams } from 'vant'
import { fieldComponentEmits, fieldComponentProps, useHotshoe, useRemoteSelect } from '@hotshoe/vue'
import PopupField from './PopupField.vue'
import { usePickerProps } from './picker'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const { t } = useHotshoe()
const remote = useRemoteSelect(props)
const { fieldAttrs, pickerAttrs } = usePickerProps(props)
const open = ref(false)
const keyword = ref('')
watch(open, (shown) => {
  if (shown) remote.open()
})
const columns = computed(() =>
  remote.options.value.map((option) => ({
    text: option.label,
    value: option.value as string | number,
    disabled: option.disabled
  }))
)
const selected = computed(() =>
  props.modelValue == null ? [] : [props.modelValue as string | number]
)

function search(value: string) {
  keyword.value = value
  remote.search(value)
}

function confirm({ selectedValues }: PickerConfirmEventParams) {
  open.value = false
  emit('update:modelValue', selectedValues[0] ?? null)
}
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ remote.text.value }}</span>
  <PopupField
    v-else
    v-model:open="open"
    :text="props.modelValue == null ? '' : remote.text.value"
    :label="props.label"
    :placeholder="props.placeholder"
    :disabled="props.disabled"
    :loading="remote.loading.value"
    :field-attrs="fieldAttrs"
  >
    <Picker
      v-bind="pickerAttrs"
      :loading="remote.loading.value"
      :title="props.label"
      :columns="columns"
      :model-value="selected"
      @confirm="confirm"
      @cancel="open = false"
    >
      <template #columns-top>
        <Search
          :model-value="keyword"
          :placeholder="t('common.searchPlaceholder')"
          :aria-label="props.label"
          @update:model-value="search"
        />
      </template>
    </Picker>
  </PopupField>
</template>
