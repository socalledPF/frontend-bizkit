<script setup lang="ts">
import { computed, type PropType } from 'vue'
import { CellGroup, Field } from 'vant'
import type { Recordable } from '@bizkit/shared'
import { BizField, type FormController, type FormField } from '@bizkit/vue'

// Mobile form rows: the outer Field is the cell (label, required mark, error); the control
// sits in its input slot, with the nested cell's padding and border removed by style.
const props = defineProps({
  form: { type: Object as PropType<FormController<any>>, required: true },
  fields: { type: Array as PropType<FormField<any>[]>, required: true },
  readonly: { type: Boolean, default: false },
  labelWidth: { type: [String, Number], default: undefined },
  labelAlign: { type: String as PropType<'left' | 'right' | 'top'>, default: 'left' },
  /** Extra props for every control, e.g. `{ clearable: true }` in query forms. */
  fieldProps: { type: Object as PropType<Recordable>, default: () => ({}) }
})
const slotProps = (field: FormField<any>) => ({
  field,
  model: props.form.model,
  value: props.form.model[field.prop],
  setValue: (value: unknown) => props.form.setValue(field.prop, value)
})
const align = computed(() => props.labelAlign)
</script>

<template>
  <CellGroup inset class="bk-mobile-items">
    <Field
      v-for="field in props.fields"
      :key="field.prop"
      class="bk-mobile-item"
      :label="field.label"
      :label-width="props.labelWidth"
      :label-align="align"
      :required="field.required && !props.readonly"
      :error-message="field.error"
      :data-prop="field.prop"
    >
      <template #input>
        <div class="bk-mobile-item__control">
          <slot :name="`field-${field.prop}`" v-bind="slotProps(field)">
            <BizField
              :value-type="field.valueType"
              :model-value="props.form.model[field.prop]"
              :options="field.options"
              :placeholder="field.placeholder"
              :label="field.label"
              :disabled="field.disabled"
              :loading="field.optionsLoading"
              :readonly="props.readonly"
              :field-props="{ ...props.fieldProps, ...field.fieldProps }"
              @update:model-value="props.form.setValue(field.prop, $event)"
            />
          </slot>
          <div v-if="field.tooltip && !props.readonly" class="bk-form-tip">
            {{ field.tooltip }}
          </div>
        </div>
      </template>
    </Field>
  </CellGroup>
</template>
