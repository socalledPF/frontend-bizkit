<script setup lang="ts">
import { computed, type PropType } from 'vue'
import { CellGroup, Field } from 'vant'
import type { Recordable } from '@hotshoe/shared'
import { HsField, fieldBindings, type FormController, type FormField } from '@hotshoe/vue'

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
  <CellGroup inset class="hs-mobile-items">
    <Field
      v-for="field in props.fields"
      :key="field.prop"
      class="hs-mobile-item"
      :label="field.label"
      :label-width="props.labelWidth"
      :label-align="field.valueType === 'subTable' ? 'top' : align"
      :required="field.required && !props.readonly"
      :error-message="field.error"
      :data-prop="field.prop"
    >
      <template #input>
        <div class="hs-mobile-item__control">
          <slot :name="`field-${field.prop}`" v-bind="slotProps(field)">
            <HsField
              v-bind="
                fieldBindings(props.form, field, {
                  readonly: props.readonly,
                  fieldProps: props.fieldProps
                })
              "
            />
          </slot>
          <div v-if="field.tooltip && !props.readonly" class="hs-form-tip">
            {{ field.tooltip }}
          </div>
        </div>
      </template>
    </Field>
  </CellGroup>
</template>
