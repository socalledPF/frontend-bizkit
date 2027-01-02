<script setup lang="ts">
import { computed } from 'vue'
import { ElDescriptions, ElDescriptionsItem } from 'element-plus'
import { formatDisplay, type DisplayItem } from '@hotshoe/core'
import { HsField, fieldBindings, proFormProps, useHotshoe, type FormField } from '@hotshoe/vue'
import ValueDisplay from './ValueDisplay.vue'

/** The read-only `ProForm`: its fields in a bordered table, as `Descriptions` shows a record. */
const props = defineProps(proFormProps)
const { t } = useHotshoe()

/** Options with a colour, e.g. from a dictionary, as tables show them. */
function tags(field: FormField): DisplayItem[] | undefined {
  if (field.format) return undefined
  const { valueType, options } = field
  const items = formatDisplay(props.form.model[field.prop], { t, valueType, options })
  return items.some((item) => item.tone) ? items : undefined
}

// Element Plus squeezes a field that is too wide for the rest of its row. Widen the one before it
// instead, so the field starts a row of its own as it does in the editable form.
const cells = computed(() => {
  const cells: { field: FormField; span: number; tags?: DisplayItem[] }[] = []
  let left = props.columns
  for (const field of props.form.fields as FormField[]) {
    const span = Math.min(field.span, props.columns)
    if (span > left) {
      cells[cells.length - 1].span += left
      left = props.columns
    }
    cells.push({ field, span, tags: tags(field) })
    left = left - span || props.columns
  }
  return cells
})
</script>

<template>
  <div
    class="hs-pro-form hs-pro-form--readonly"
    :class="{ 'hs-pro-form--auto-label': props.labelWidth === undefined }"
  >
    <ElDescriptions
      :column="props.columns"
      :label-width="props.labelWidth"
      :direction="props.labelPosition === 'top' ? 'vertical' : 'horizontal'"
      border
    >
      <ElDescriptionsItem
        v-for="{ field, span, tags: items } in cells"
        :key="field.prop"
        :label="field.label"
        :span="span"
      >
        <div :data-prop="field.prop">
          <slot
            :name="`field-${field.prop}`"
            v-bind="{
              field,
              model: props.form.model,
              value: props.form.model[field.prop],
              setValue: (value: unknown) => props.form.setValue(field.prop, value)
            }"
          >
            <ValueDisplay v-if="items" :items="items" />
            <HsField v-else v-bind="fieldBindings(props.form, field, { readonly: true })" />
          </slot>
        </div>
      </ElDescriptionsItem>
    </ElDescriptions>
    <slot name="actions" />
  </div>
</template>
