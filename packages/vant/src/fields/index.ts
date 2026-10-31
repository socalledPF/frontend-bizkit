import type { FieldRegistry } from '@hotshoe/vue'
import CascaderField from './CascaderField.vue'
import CheckboxField from './CheckboxField.vue'
import DateField from './DateField.vue'
import DateRangeField from './DateRangeField.vue'
import DatetimeField from './DatetimeField.vue'
import DatetimeRangeField from './DatetimeRangeField.vue'
import MultiSelectField from './MultiSelectField.vue'
import NumberField from './NumberField.vue'
import PasswordField from './PasswordField.vue'
import RadioField from './RadioField.vue'
import RemoteSelectField from './RemoteSelectField.vue'
import SelectField from './SelectField.vue'
import SubTableField from './SubTableField.vue'
import SwitchField from './SwitchField.vue'
import TextareaField from './TextareaField.vue'
import TextField from './TextField.vue'
import TimeField from './TimeField.vue'
import TreeSelectField from './TreeSelectField.vue'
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
  upload: UploadField,
  password: PasswordField,
  multiSelect: MultiSelectField,
  datetime: DatetimeField,
  datetimeRange: DatetimeRangeField,
  time: TimeField,
  treeSelect: TreeSelectField,
  cascader: CascaderField,
  remoteSelect: RemoteSelectField,
  subTable: SubTableField
}
