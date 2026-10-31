<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Cell, CellGroup, Checkbox, CheckboxGroup } from 'vant'
import type { FieldOption, FieldOptionValue } from '@hotshoe/shared'
import { fieldComponentEmits, fieldComponentProps, useDisplayText } from '@hotshoe/vue'
import PopupField from './PopupField.vue'
import SheetToolbar from './SheetToolbar.vue'
import { usePickerProps } from './picker'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const text = useDisplayText(props, 'multiSelect')
const { fieldAttrs } = usePickerProps(props)
const open = ref(false)
const value = computed(() => (props.modelValue ?? []) as FieldOptionValue[])
// Picks stay in the sheet until confirmed, like the single-value picker.
const draft = ref<FieldOptionValue[]>([])
watch(open, (shown) => {
  if (shown) draft.value = [...value.value]
})

function toggle(option: FieldOption) {
  if (option.disabled) return
  draft.value = draft.value.includes(option.value)
    ? draft.value.filter((item) => item !== option.value)
    : [...draft.value, option.value]
}

function confirm() {
  open.value = false
  emit('update:modelValue', [...draft.value])
}
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <PopupField
    v-else
    v-model:open="open"
    :text="value.length ? text : ''"
    :label="props.label"
    :placeholder="props.placeholder"
    :disabled="props.disabled"
    :loading="props.loading"
    :field-attrs="fieldAttrs"
  >
    <SheetToolbar :title="props.label" @cancel="open = false" @confirm="confirm" />
    <CheckboxGroup v-model="draft" :aria-label="props.label" class="hs-option-sheet">
      <CellGroup>
        <Cell
          v-for="option in props.options"
          :key="String(option.value)"
          :title="option.label"
          clickable
          @click="toggle(option)"
        >
          <template #right-icon>
            <Checkbox :name="option.value" shape="square" :disabled="option.disabled" @click.stop />
          </template>
        </Cell>
      </CellGroup>
    </CheckboxGroup>
  </PopupField>
</template>
