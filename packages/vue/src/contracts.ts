import type { PropType } from 'vue'
import type {
  FieldOption,
  FieldOptionValue,
  FieldSchema,
  MaybePromise,
  Recordable
} from '@hotshoe/shared'
import type { FormController } from './useForm'
import type { ListController } from './useList'
import type { TableController } from './useTable'

/** A `remoteSelect` field's backend search, with the form's model already bound. */
export interface FieldRemote {
  search(keyword: string, context: { signal: AbortSignal }): MaybePromise<FieldOption[]>
  resolve?(
    values: FieldOptionValue[],
    context: { signal: AbortSignal }
  ): MaybePromise<FieldOption[]>
  debounce?: number
}

/**
 * The props every registered field component accepts, on every adapter. Adapters declare
 * them with `defineProps(fieldComponentProps)` so the contract cannot drift per UI library.
 */
export const fieldComponentProps = {
  // `type: null` accepts any value: its shape depends on the valueType, not on the contract.
  modelValue: { type: null, default: undefined },
  options: { type: Array as PropType<FieldOption[]>, default: () => [] },
  placeholder: { type: String, default: undefined },
  /** Accessible name of the native control; each adapter wires it the way its library allows. */
  label: { type: String, default: undefined },
  disabled: { type: Boolean, default: false },
  /** Options are still loading; option-backed controls show a loading state. */
  loading: { type: Boolean, default: false },
  /** Non-editable presentation (text for inputs); reused by detail and view modes. */
  readonly: { type: Boolean, default: false },
  /** Passed through untouched to the native UI component. */
  fieldProps: { type: Object as PropType<Recordable>, default: () => ({}) },
  /** Backend search of `remoteSelect` fields; other types ignore it. */
  remote: { type: Object as PropType<FieldRemote>, default: undefined },
  /** The row fields of a `subTable`; other types ignore it. */
  columns: { type: Array as PropType<FieldSchema<any>[]>, default: undefined },
  /** Cell errors of a `subTable`, keyed `<row index>.<prop>`; other types ignore it. */
  errors: { type: Object as PropType<Record<string, string>>, default: () => ({}) }
} as const

export const fieldComponentEmits = {
  'update:modelValue': (_value: unknown) => true
}

export interface FieldComponentProps {
  modelValue?: unknown
  options?: FieldOption[]
  placeholder?: string
  label?: string
  disabled?: boolean
  loading?: boolean
  readonly?: boolean
  fieldProps?: Recordable
  remote?: FieldRemote
  columns?: FieldSchema<any>[]
  errors?: Record<string, string>
}

/**
 * The adapter's native button, so UI-agnostic composites (CRUD page, import dialog) can
 * render actions. Clicks are not emitted while disabled or loading; loading keeps the label.
 */
export const buttonProps = {
  type: { type: String as PropType<'default' | 'primary' | 'danger'>, default: 'default' },
  /** `text` renders a link-like button, e.g. for row actions. */
  variant: { type: String as PropType<'solid' | 'text'>, default: 'solid' },
  size: { type: String as PropType<'default' | 'small'>, default: 'default' },
  loading: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  nativeType: { type: String as PropType<'button' | 'submit' | 'reset'>, default: 'button' },
  /** Full width, e.g. in mobile sheets. */
  block: { type: Boolean, default: false }
} as const

export const buttonEmits = {
  click: (_event: MouseEvent) => true
}

/**
 * A button that opens a panel next to it, e.g. a table's column settings. The adapter renders
 * the trigger (named by `label`, with `aria-expanded`) and a `role="dialog"` panel named by
 * `title`; the default slot is the panel's content. Escape and clicks outside close it.
 */
export const popoverProps = {
  open: { type: Boolean, default: false },
  label: { type: String, required: true },
  /** Accessible name of the panel; defaults to `label`. */
  title: { type: String, default: undefined },
  placement: {
    type: String as PropType<'bottom-start' | 'bottom-end' | 'top-start' | 'top-end'>,
    default: 'bottom-end'
  },
  width: { type: [String, Number] as PropType<string | number>, default: 240 },
  /** Trigger appearance, as on `Button`. */
  variant: { type: String as PropType<'solid' | 'text'>, default: 'solid' },
  size: { type: String as PropType<'default' | 'small'>, default: 'default' }
} as const

export const popoverEmits = {
  'update:open': (_open: boolean) => true
}

type AnyForm = FormController<any>
type AnySchema = FieldSchema<any>[]
type LabelWidth = PropType<string | number>

/**
 * Schema form bound to a `useForm` controller. Slots: `field-<prop>` replaces a control and
 * receives field, model, value and setValue; `actions` renders below the fields.
 */
export const proFormProps = {
  form: { type: Object as PropType<AnyForm>, required: true },
  columns: { type: Number, default: 1 },
  labelWidth: { type: [String, Number] as LabelWidth, default: undefined },
  labelPosition: { type: String as PropType<'left' | 'right' | 'top'>, default: 'right' },
  readonly: { type: Boolean, default: false }
} as const

/** Search form bound to a `useForm({ view: 'query' })` controller. */
export const queryFormProps = {
  form: { type: Object as PropType<AnyForm>, required: true },
  columns: { type: Number, default: 4 },
  collapsedRows: { type: Number, default: 1 },
  labelWidth: { type: [String, Number] as LabelWidth, default: undefined },
  loading: { type: Boolean, default: false }
} as const

export const queryFormEmits = {
  /** Payload without empty values. */
  search: (_payload: Recordable) => true,
  /** Fired after the form returned to its initial values. */
  reset: (_payload: Recordable) => true
}

/**
 * Paginated table bound to a `useTable` controller. Slots: `cell-<prop>` receives row, value,
 * field and index; `actions` receives row and index and adds an actions column; `toolbar`
 * sits above the table.
 */
export const proTableProps = {
  table: { type: Object as PropType<TableController<any>>, required: true },
  schema: { type: Array as PropType<AnySchema>, required: true },
  rowKey: {
    type: [String, Function] as PropType<string | ((row: Recordable) => string | number)>,
    default: 'id'
  },
  selection: { type: Boolean, default: false },
  pagination: { type: Boolean, default: true },
  pageSizes: { type: Array as PropType<number[]>, default: () => [10, 20, 50, 100] },
  actionsWidth: { type: [String, Number] as LabelWidth, default: 160 },
  /** Props of the columns to show, in order; defaults to every field of the table view. */
  columns: { type: Array as PropType<string[]>, default: undefined },
  size: { type: String as PropType<TableSize>, default: 'default' },
  /**
   * Values of a summary row under the data, keyed by prop and shown like cells of their
   * column; the first column without a value reads `table.summary`.
   */
  summary: {
    type: Function as PropType<(rows: Recordable[]) => Recordable>,
    default: undefined
  },
  /** Rows with an array under this key show it as expandable child rows. */
  childrenKey: { type: String, default: 'children' },
  defaultExpandAll: { type: Boolean, default: false }
} as const

/** Row density of a table. */
export type TableSize = 'small' | 'default' | 'large'

/**
 * Infinite card list for mobile, bound to a `useList` controller: pull to refresh, load more
 * on scroll. Slots: `item` replaces a card's body and receives row and index; `cell-<prop>`
 * receives row, value, field and index; `actions` receives row and index; `toolbar` sits above.
 */
export const proListProps = {
  list: { type: Object as PropType<ListController<any>>, required: true },
  schema: { type: Array as PropType<AnySchema>, required: true },
  rowKey: {
    type: [String, Function] as PropType<string | ((row: Recordable) => string | number)>,
    default: 'id'
  },
  /** Field shown as each card's title; defaults to the first field of the list view. */
  titleProp: { type: String, default: undefined }
} as const

export const proTableEmits = {
  'selection-change': (_rows: Recordable[]) => true
}

/** Read-only detail view of one record. Slot `item-<prop>` receives value, field and data. */
export const descriptionsProps = {
  schema: { type: Array as PropType<AnySchema>, required: true },
  // `object` so interfaces without an index signature (e.g. `User`) are accepted.
  data: { type: Object as PropType<object>, required: true },
  columns: { type: Number, default: 2 },
  title: { type: String, default: undefined },
  labelWidth: { type: [String, Number] as LabelWidth, default: undefined }
} as const

/**
 * A form in a dialog, or a drawer from the right with `placement: 'drawer'` (a bottom sheet on
 * mobile either way). `submit` receives the validated payload; it closes when that resolves and
 * stays open when it throws.
 */
export const modalFormProps = {
  open: { type: Boolean, default: false },
  title: { type: String, default: undefined },
  /** PC: a centred dialog, or a drawer from the right edge (`width` is its width). */
  placement: { type: String as PropType<'dialog' | 'drawer'>, default: 'dialog' },
  form: { type: Object as PropType<AnyForm>, required: true },
  submit: {
    type: Function as PropType<(payload: Recordable) => MaybePromise<unknown>>,
    default: undefined
  },
  readonly: { type: Boolean, default: false },
  width: { type: [String, Number] as LabelWidth, default: 560 },
  columns: { type: Number, default: 1 },
  labelWidth: { type: [String, Number] as LabelWidth, default: undefined },
  submitText: { type: String, default: undefined },
  cancelText: { type: String, default: undefined }
} as const

export const modalFormEmits = {
  'update:open': (_open: boolean) => true,
  success: (_payload: Recordable) => true
}
