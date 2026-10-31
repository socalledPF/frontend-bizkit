import { computed, shallowRef, watch } from 'vue'
import type {
  DisplayFormat,
  FieldOption,
  FieldSchema,
  Recordable,
  ValueType
} from '@hotshoe/shared'
import {
  asRow,
  createModel,
  formatDisplay,
  isFieldDisabled,
  isFieldVisible,
  isRequired,
  viewSchema,
  type DisplayItem,
  type ViewField
} from '@hotshoe/core'
import { uuid } from '@hotshoe/utils'
import { useHotshoe } from './context'
import type { FieldRemote } from './contracts'
import { useFieldOptions } from './options'
import { fieldPlaceholder } from './useForm'

/** One column of a sub table, resolved for rendering its header and cells. */
export interface SubTableColumn {
  prop: string
  label: string
  valueType: ValueType
  required: boolean
  width?: number | string
  fieldProps: Recordable
}

/** The `HsField` props of an editable cell. */
export interface SubTableCellBindings {
  valueType: ValueType
  modelValue: unknown
  options: FieldOption[]
  loading: boolean
  placeholder: string
  label: string
  disabled: boolean
  fieldProps: Recordable
  /** The column's backend search, with this row as the model. */
  remote?: FieldRemote
}

/** One cell, ready to bind to `HsField` (editing) or to show as text (read-only). */
export interface SubTableCell {
  prop: string
  /** Accessible name, e.g. 单价（第 2 行）. */
  label: string
  valueType: ValueType
  modelValue: unknown
  options: FieldOption[]
  loading: boolean
  placeholder: string
  disabled: boolean
  fieldProps: Recordable
  error?: string
  /** What the cell reads when read-only. */
  display: DisplayItem[]
  /** Hidden for this row by the column's `visible`. */
  hidden: boolean
  /** `v-bind` these on `HsField`, and listen for `update:modelValue`. */
  bindings: SubTableCellBindings
}

/**
 * Headless state for `subTable` fields, shared by every adapter: rows with stable keys, cells
 * resolved from the row fields (options, placeholders, per-row `visible` / `disabled`, errors
 * from the form) and the edits — add a row, remove one, set a cell — each emitted as a new
 * array so the form revalidates. Row limits come from `fieldProps.minRows` / `maxRows` (also
 * set them as rules to report them); read-only views use the `detail` facet of the columns.
 */
export function useSubTable(
  props: {
    modelValue?: unknown
    columns?: FieldSchema<any>[]
    errors?: Record<string, string>
    fieldProps: Recordable
    disabled: boolean
    readonly: boolean
  },
  emit: (rows: Recordable[]) => void
) {
  const kit = useHotshoe()
  const { t } = kit
  // Editing reads the form facet, read-only views the detail facet (with its format).
  type RowField = ViewField<Recordable, 'form'> & { format?: DisplayFormat }
  const fields = computed(
    () => viewSchema(props.columns ?? [], props.readonly ? 'detail' : 'form') as RowField[]
  )
  // Rows carry no model to drive option loaders; each column loads its options once, from the
  // facet in use (a column may set its options or dict in one facet only).
  const formOptions = useFieldOptions(viewSchema(props.columns ?? [], 'form'), {}, kit)
  const detailOptions = useFieldOptions(viewSchema(props.columns ?? [], 'detail'), {}, kit)
  const optionsOf = (prop: string) => (props.readonly ? detailOptions : formOptions).get(prop)
  // Anything but an object (e.g. a `null` from the backend) reads as an empty row.
  const rows = computed<Recordable[]>(() =>
    Array.isArray(props.modelValue) ? props.modelValue.map(asRow) : []
  )

  // Keys follow the rows through edits; a value of another length from outside starts over.
  const keys = shallowRef<string[]>([])
  watch(
    () => rows.value.length,
    (length) => {
      if (keys.value.length !== length) keys.value = rows.value.map(() => uuid())
    },
    { immediate: true }
  )

  const minRows = computed(() => Number(props.fieldProps.minRows ?? 0))
  const maxRows = computed(() => Number(props.fieldProps.maxRows ?? Infinity))
  const editable = computed(() => !props.disabled && !props.readonly)
  const canAdd = computed(() => editable.value && rows.value.length < maxRows.value)
  const canRemove = computed(() => editable.value && rows.value.length > minRows.value)
  /** Native props for the UI library's table, without the row limits. */
  const passthrough = computed(() => {
    const { minRows: _min, maxRows: _max, ...rest } = props.fieldProps
    return rest
  })

  // A remote column searches with its row as the model. Bound once per row key and column, so
  // a control keeps the same object while its row is edited.
  const remotes = new Map<string, FieldRemote>()
  function remoteOf(field: RowField, index: number): FieldRemote | undefined {
    const { remote } = field
    if (!remote) return undefined
    const key = keys.value[index]
    const id = `${key}:${field.prop}`
    if (!remotes.has(id)) {
      const model = () => rows.value[keys.value.indexOf(key)] ?? {}
      remotes.set(id, {
        search: (keyword, context) => remote.search(keyword, { ...context, model: model() }),
        resolve:
          remote.resolve &&
          ((values, context) => remote.resolve!(values, { ...context, model: model() })),
        debounce: remote.debounce
      })
    }
    return remotes.get(id)
  }
  // Removed rows let go of their bindings.
  watch(keys, (current) => {
    for (const id of remotes.keys()) {
      if (!current.includes(id.slice(0, id.indexOf(':')))) remotes.delete(id)
    }
  })

  const widthOf = (prop: string) => {
    const facet = props.columns?.find((column) => column.prop === prop)?.table
    return typeof facet === 'object' ? facet.width : undefined
  }

  const columns = computed<SubTableColumn[]>(() =>
    fields.value.map((field) => ({
      prop: field.prop,
      label: field.label,
      valueType: field.valueType ?? 'text',
      required: !props.readonly && isRequired(field.rules),
      // A column's width belongs to its table facet, as in HsProTable.
      width: widthOf(field.prop),
      fieldProps: field.fieldProps ?? {}
    }))
  )

  function cells(row: Recordable, index: number): SubTableCell[] {
    return fields.value.map((field) => {
      const valueType = field.valueType ?? 'text'
      const entry = optionsOf(field.prop)
      const bindings: SubTableCellBindings = {
        valueType,
        modelValue: row[field.prop],
        options: entry.options,
        loading: entry.loading,
        placeholder: field.placeholder ?? fieldPlaceholder(valueType, field.label, t),
        label: t('subTable.cell', { label: field.label, row: index + 1 }),
        disabled: !editable.value || isFieldDisabled(field, row),
        fieldProps: field.fieldProps ?? {},
        remote: remoteOf(field, index)
      }
      return {
        prop: field.prop,
        ...bindings,
        bindings,
        error: props.errors?.[`${index}.${field.prop}`],
        display: formatDisplay(row[field.prop], {
          t,
          row,
          valueType,
          options: entry.options,
          format: field.format
        }),
        hidden: !isFieldVisible(field, row)
      }
    })
  }

  function add() {
    if (!canAdd.value) return
    keys.value = [...keys.value, uuid()]
    emit([...rows.value, createModel(viewSchema(props.columns ?? [], 'form'), {})])
  }

  function remove(index: number) {
    if (!canRemove.value) return
    keys.value = keys.value.filter((_, at) => at !== index)
    emit(rows.value.filter((_, at) => at !== index))
  }

  function update(index: number, prop: string, value: unknown) {
    emit(rows.value.map((row, at) => (at === index ? { ...row, [prop]: value } : row)))
  }

  return {
    rows,
    keys,
    columns,
    cells,
    canAdd,
    canRemove,
    editable,
    passthrough,
    add,
    remove,
    update,
    /** Accessible names of the row buttons. */
    labels: {
      add: computed(() => t('subTable.add')),
      remove: (index: number) => t('subTable.remove', { row: index + 1 }),
      row: (index: number) => t('subTable.row', { row: index + 1 }),
      index: computed(() => t('subTable.index'))
    }
  }
}
