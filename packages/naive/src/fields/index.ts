import type { FieldRegistry } from '@bizkit/vue'
import CheckboxField from './CheckboxField.vue'
import DateField from './DateField.vue'
import DateRangeField from './DateRangeField.vue'
import NumberField from './NumberField.vue'
import RadioField from './RadioField.vue'
import SelectField from './SelectField.vue'
import SwitchField from './SwitchField.vue'
import TextareaField from './TextareaField.vue'
import TextField from './TextField.vue'
import UploadField from './UploadField.vue'

export const fields: FieldRegistry = {
  text: TextField,
  textarea: TextareaField,
  number: NumberField,
  switch: SwitchField,
  select: SelectField,
  radio: RadioField,
  checkbox: CheckboxField,
  date: DateField,
  dateRange: DateRangeField,
  upload: UploadField
}
