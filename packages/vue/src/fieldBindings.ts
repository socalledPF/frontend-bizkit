import type { Recordable } from '@bizkit/shared'
import type { FormController, FormField } from './useForm'

export interface FieldBindingOptions {
  readonly?: boolean
  /** Defaults under the field's own `fieldProps`, e.g. `{ clearable: true }` in query forms. */
  fieldProps?: Recordable
}

/**
 * Every `BizField` prop for one form field, wired to the form. Adapters render fields with
 * `v-bind="fieldBindings(form, field)"`, so contract props added later reach every control.
 */
export function fieldBindings(
  form: FormController<any>,
  field: FormField<any>,
  options: FieldBindingOptions = {}
) {
  return {
    valueType: field.valueType,
    modelValue: (form.model as Recordable)[field.prop],
    options: field.options,
    placeholder: field.placeholder,
    label: field.label,
    disabled: field.disabled,
    loading: field.optionsLoading,
    readonly: options.readonly ?? false,
    fieldProps: options.fieldProps
      ? { ...options.fieldProps, ...field.fieldProps }
      : field.fieldProps,
    remote: field.remote,
    columns: field.columns,
    errors: field.cellErrors,
    'onUpdate:modelValue': (value: unknown) => form.setValue(field.prop, value)
  }
}
