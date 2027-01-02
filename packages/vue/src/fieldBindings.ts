import type { Recordable } from '@hotshoe/shared'
import type { ReportUploads } from './uploads'
import type { FormController, FormField } from './useForm'

export interface FieldBindingOptions {
  readonly?: boolean
  /** Defaults under the field's own `fieldProps`, e.g. `{ clearable: true }` in query forms. */
  fieldProps?: Recordable
}

/**
 * Every `HsField` prop for one form field, wired to the form. Adapters render fields with
 * `v-bind="fieldBindings(form, field)"`, so contract props added later reach every control.
 */
export function fieldBindings(
  form: FormController<any>,
  field: FormField<any>,
  options: FieldBindingOptions = {}
) {
  const value = (form.model as Recordable)[field.prop]
  // Shown by the text control, as `HsDescriptions` does; a sub table formats its own cells.
  const format = options.readonly && field.valueType !== 'subTable' ? field.format : undefined
  return {
    // An upload still running when the form moves on to another record must not end up in it, so
    // the controls that hold work of their own start over with the record.
    key: ['upload', 'subTable'].includes(field.valueType)
      ? `${field.prop}:${form.generation}`
      : undefined,
    valueType: format ? 'text' : field.valueType,
    modelValue: format ? format(value) : value,
    // The text is final: an option whose value it equals must not replace it.
    options: format ? [] : field.options,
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
    reportUploads: ((source, state) =>
      form.reportUploads(field.prop, source, state)) as ReportUploads,
    'onUpdate:modelValue': (value: unknown) => form.setValue(field.prop, value)
  }
}
