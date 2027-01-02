import { computed, inject, reactive, ref, shallowReactive, shallowRef, watch } from 'vue'
import {
  OPTION_VALUE_TYPES,
  type FieldOption,
  type FieldSchema,
  type MaybePromise,
  type Recordable,
  type ValueType
} from '@hotshoe/shared'
import {
  buildPayload,
  cloneValue,
  createModel,
  createTranslator,
  displayText,
  isEqualValue,
  isFieldDisabled,
  isFieldVisible,
  asRow,
  isRequired,
  validateRow,
  validateValue,
  viewSchema,
  type PayloadOptions,
  type Translator,
  type ViewField
} from '@hotshoe/core'
import { HOTSHOE_KEY } from './context'
import type { FieldRemote } from './contracts'
import { useFieldOptions } from './options'
import type { UnfinishedUploads } from './uploads'

/** A field resolved for rendering: flags evaluated, options loaded, placeholder localized. */
export interface FormField<M extends object = Recordable> {
  prop: Extract<keyof M, string>
  label: string
  valueType: ValueType
  placeholder: string
  options: FieldOption[]
  optionsLoading: boolean
  fieldProps: Recordable
  disabled: boolean
  required: boolean
  span: number
  tooltip?: string
  error?: string
  /** Backend search of `remoteSelect` fields, bound to the form's model. */
  remote?: FieldRemote
  /** The row fields of a `subTable`. */
  columns?: FieldSchema<any>[]
  /** Errors of a `subTable`'s cells, keyed `<row index>.<prop>`. */
  cellErrors: Record<string, string>
  /** The value as read-only forms show it, when the schema formats it (`detail.format`). */
  format?: (value: unknown) => string
}

/** Headless form state. Reactive: read `form.fields` or `form.submitting` directly. */
export interface FormController<M extends object = Recordable> {
  readonly view: 'form' | 'query'
  readonly model: M
  readonly errors: Readonly<Partial<Record<string, string>>>
  readonly fields: FormField<M>[]
  readonly submitting: boolean
  readonly dirty: boolean
  /** Counts the calls of `reset`, i.e. tells apart the records the form has held. */
  readonly generation: number
  setValue(prop: string, value: unknown): void
  setValues(values: Partial<M>): void
  validate(): Promise<boolean>
  validateField(prop: string): Promise<boolean>
  clearErrors(prop?: string): void
  /**
   * For controls: `source` holds files that are not in the value of `prop`, or none any more. The
   * form does not validate while there are any, since they would be left out of the payload.
   */
  reportUploads(prop: string, source: object, state?: UnfinishedUploads): void
  /** Back to the initial values, or to `values` as the new initial values. */
  reset(values?: Partial<M>): void
  getPayload(options?: PayloadOptions): Recordable
  /**
   * Validates, then calls `handler` with the payload; resolves whether it ran successfully. The
   * payload holds the values at the time of the call, and nothing is submitted when the form was
   * reset before the validation finished.
   */
  submit(handler?: (payload: Recordable) => MaybePromise<unknown>): Promise<boolean>
}

export interface UseFormOptions<M extends object> {
  schema: FieldSchema<M>[]
  /** Which facet to read; query forms skip rules and form defaults. Defaults to `form`. */
  view?: 'form' | 'query'
  initialValues?: Partial<M>
}

const pickerTypes: readonly ValueType[] = [
  ...OPTION_VALUE_TYPES,
  'date',
  'dateRange',
  'datetime',
  'datetimeRange',
  'time'
]

/** The localized `请输入…` / `请选择…` text a field shows when its schema sets no placeholder. */
export function fieldPlaceholder(valueType: ValueType, label: string, t: Translator) {
  return t(
    pickerTypes.includes(valueType) ? 'common.selectPlaceholder' : 'common.inputPlaceholder',
    {
      label
    }
  )
}

export function useForm<M extends object = Recordable>(
  options: UseFormOptions<M>
): FormController<M> {
  const kit = inject(HOTSHOE_KEY, null)
  const t = kit?.t ?? createTranslator()
  const view = options.view ?? 'form'
  const schema = viewSchema(options.schema, view) as ViewField<M, 'form'>[]
  let source: Partial<M> = options.initialValues ?? {}
  const initial = shallowRef(createModel<M>(schema, source))
  const model = reactive(cloneValue(initial.value)) as M
  const values = model as Recordable
  const errors = reactive<Record<string, string>>({})
  const submitting = ref(false)
  const generation = ref(0)
  const touched = new Set<string>()
  const versions = new Map<string, number>()
  const fieldOptions = useFieldOptions(schema, model, kit)
  let syncing = false

  const find = (prop: string) => schema.find((field) => field.prop === prop)
  // Bound once per field so controls see a stable object, and bound again when the field's
  // dependencies change: a new object tells the control its earlier results are stale.
  const remotes = shallowReactive(new Map<string, FieldRemote>())
  const bindRemote = (field: ViewField<M, 'form'>) => {
    const { remote } = field
    if (!remote) return
    remotes.set(field.prop, {
      search: (keyword, context) => remote.search(keyword, { ...context, model }),
      resolve:
        remote.resolve && ((values, context) => remote.resolve!(values, { ...context, model })),
      debounce: remote.debounce
    })
  }
  for (const field of schema) bindRemote(field)
  // Sub tables: the row fields of each, and each row's last errors by row object. Rows are
  // replaced, not mutated, when a cell changes, so live revalidation re-checks only those.
  const rowFields = new Map<string, ViewField<Recordable, 'form'>[]>(
    schema.flatMap((field) =>
      field.columns ? [[field.prop, viewSchema(field.columns, 'form')] as const] : []
    )
  )

  const rowErrors = new Map<string, WeakMap<object, Record<string, string>>>()
  const uploads = new Map<string, Map<object, UnfinishedUploads>>()

  function silently(update: () => void) {
    syncing = true
    try {
      update()
    } finally {
      syncing = false
    }
  }

  for (const field of schema) {
    // Revalidate eagerly once a field has been validated (lazy first, then live).
    watch(
      () => values[field.prop],
      () => {
        if (touched.has(field.prop)) void check(field.prop, true)
      }
    )
    const read = field.rules?.flatMap((rule) => rule.revalidateOn ?? [])
    if (read?.length) {
      watch(
        () => read.map((prop) => values[prop]),
        () => {
          if (touched.has(field.prop)) void check(field.prop, true)
        }
      )
    }
    if (field.dependencies?.length) {
      // Sync so programmatic writes (reset/setValues) can keep the dependent value.
      watch(
        () => field.dependencies!.map((prop) => values[prop]),
        () => {
          if (!syncing) values[field.prop] = cloneValue(field.defaultValue)
          fieldOptions.reload(field.prop)
          bindRemote(field)
        },
        { flush: 'sync' }
      )
    }
  }

  /** The field's own error and, for sub tables, its cells' (`<prop>.<row>.<column>`). */
  const ownKeys = (prop: string) =>
    Object.keys(errors).filter((key) => key === prop || key.startsWith(`${prop}.`))

  /** Every visible cell's errors, keyed `<row>.<prop>`; `live` reuses those of untouched rows. */
  async function checkRows(prop: string, rows: unknown[], live: boolean) {
    const fields = rowFields.get(prop)!
    const cache = rowErrors.get(prop) ?? new WeakMap<object, Record<string, string>>()
    rowErrors.set(prop, cache)
    const perRow = await Promise.all(
      rows.map(async (value) => {
        const row = asRow(value)
        const errors = (live && cache.get(row)) || (await validateRow(fields, row, t))
        cache.set(row, errors)
        return errors
      })
    )
    return Object.fromEntries(
      perRow.flatMap((errors, index) =>
        Object.entries(errors).map(([cell, message]) => [`${index}.${cell}`, message])
      )
    )
  }

  /** Makes a check that is still running drop its result. */
  function supersede(prop: string) {
    const version = (versions.get(prop) ?? 0) + 1
    versions.set(prop, version)
    return version
  }

  /** Why files the user picked for the field are not in its value. */
  function uploadError(prop: string) {
    const states = [...(uploads.get(prop)?.values() ?? [])]
    if (!states.length) return undefined
    return t(states.includes('uploading') ? 'upload.pending' : 'upload.unresolved')
  }

  // `live` is the revalidation after a change; explicit validation always checks every cell,
  // since async rules may answer differently by now.
  async function check(prop: string, live: boolean) {
    const field = find(prop)
    if (!field || !isFieldVisible(field, model)) {
      supersede(prop)
      for (const key of ownKeys(prop)) delete errors[key]
      return true
    }
    touched.add(prop)
    const version = supersede(prop)
    const value = values[prop]
    const valueType = field.valueType
    const [error, cells] = await Promise.all([
      uploadError(prop) ??
        validateValue(field.rules, value, { label: field.label, model, t, valueType }),
      rowFields.has(prop) && Array.isArray(value)
        ? checkRows(prop, value, live)
        : Promise.resolve<Record<string, string>>({})
    ])
    if (versions.get(prop) === version) {
      for (const key of ownKeys(prop)) delete errors[key]
      if (error) errors[prop] = error
      for (const [cell, message] of Object.entries(cells)) errors[`${prop}.${cell}`] = message
    }
    return !error && !Object.keys(cells).length
  }

  const validateField = (prop: string) => check(prop, false)

  function clearErrors(prop?: string) {
    for (const key of prop ? ownKeys(prop) : Object.keys(errors)) delete errors[key]
    for (const key of prop ? [prop] : versions.keys()) supersede(key)
    if (prop) touched.delete(prop)
    else touched.clear()
  }

  const cellErrorsOf = (prop: string) =>
    Object.fromEntries(
      Object.entries(errors)
        .filter(([key]) => key.startsWith(`${prop}.`))
        .map(([key, message]) => [key.slice(prop.length + 1), message as string])
    )

  function getPayload(payloadOptions?: PayloadOptions) {
    return buildPayload(schema, model, payloadOptions)
  }

  const fields = computed<FormField<M>[]>(() =>
    schema
      .filter((field) => isFieldVisible(field, model))
      .map((field) => {
        const valueType = field.valueType ?? 'text'
        const entry = fieldOptions.get(field.prop)
        // Only the detail facet has a `format`: read-only forms are built from that projection.
        const { format } = field as ViewField<M, 'detail'>
        return {
          prop: field.prop,
          label: field.label,
          valueType,
          placeholder: field.placeholder ?? fieldPlaceholder(valueType, field.label, t),
          options: entry.options,
          optionsLoading: entry.loading,
          fieldProps: field.fieldProps ?? {},
          disabled: isFieldDisabled(field, model),
          required: isRequired(field.rules),
          // A sub table takes the whole row of the grid unless its span says otherwise.
          span: field.span ?? (valueType === 'subTable' ? 24 : 1),
          tooltip: field.tooltip,
          error: errors[field.prop],
          remote: remotes.get(field.prop),
          columns: field.columns,
          cellErrors: field.columns ? cellErrorsOf(field.prop) : {},
          format:
            format && ((value) => displayText(value, { t, format, row: model as M, emptyText: '' }))
        }
      })
  )

  const controller = reactive({
    view,
    model,
    errors,
    fields,
    submitting,
    generation,
    dirty: computed(() => !isEqualValue(model, initial.value)),
    setValue(prop: string, value: unknown) {
      values[prop] = value
    },
    setValues(next: Partial<M>) {
      silently(() => Object.assign(values, cloneValue(next)))
    },
    async validate() {
      const results = await Promise.all(schema.map((field) => validateField(field.prop)))
      return results.every(Boolean)
    },
    validateField,
    clearErrors,
    reportUploads(prop: string, source: object, state?: UnfinishedUploads) {
      const held = uploads.get(prop) ?? new Map<object, UnfinishedUploads>()
      uploads.set(prop, held)
      if (state) held.set(source, state)
      else held.delete(source)
      if (touched.has(prop)) void check(prop, true)
    },
    reset(next?: Partial<M>) {
      if (next) source = next
      generation.value++
      uploads.clear()
      initial.value = createModel<M>(schema, source)
      silently(() => {
        for (const key of Object.keys(values)) {
          if (!Object.hasOwn(initial.value, key)) delete values[key]
        }
        Object.assign(values, cloneValue(initial.value))
      })
      clearErrors()
    },
    getPayload,
    async submit(handler?: (payload: Recordable) => MaybePromise<unknown>) {
      if (submitting.value) return false
      // Set before validating: a second click while an async rule runs must not pass the guard.
      submitting.value = true
      // What the user submits: while an async rule runs they may go on typing, which nothing
      // validates, or open another record in the same form.
      const submitted = cloneValue(model)
      const current = generation.value
      try {
        if (!(await controller.validate()) || current !== generation.value) return false
        await handler?.(buildPayload(schema, submitted))
        return true
      } finally {
        submitting.value = false
      }
    }
  })
  return controller as unknown as FormController<M>
}
