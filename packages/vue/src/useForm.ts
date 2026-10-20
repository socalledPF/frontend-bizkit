import { computed, inject, reactive, ref, shallowRef, watch } from 'vue'
import {
  OPTION_VALUE_TYPES,
  type FieldOption,
  type FieldSchema,
  type MaybePromise,
  type Recordable,
  type ValueType
} from '@bizkit/shared'
import {
  buildPayload,
  cloneValue,
  createModel,
  createTranslator,
  isEqualValue,
  isFieldDisabled,
  isFieldVisible,
  isRequired,
  validateValue,
  viewSchema,
  type PayloadOptions,
  type ViewField
} from '@bizkit/core'
import { BIZKIT_KEY } from './context'
import type { FieldRemote } from './contracts'
import { useFieldOptions } from './options'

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
}

/** Headless form state. Reactive: read `form.fields` or `form.submitting` directly. */
export interface FormController<M extends object = Recordable> {
  readonly view: 'form' | 'query'
  readonly model: M
  readonly errors: Readonly<Partial<Record<string, string>>>
  readonly fields: FormField<M>[]
  readonly submitting: boolean
  readonly dirty: boolean
  setValue(prop: string, value: unknown): void
  setValues(values: Partial<M>): void
  validate(): Promise<boolean>
  validateField(prop: string): Promise<boolean>
  clearErrors(prop?: string): void
  /** Back to the initial values, or to `values` as the new initial values. */
  reset(values?: Partial<M>): void
  getPayload(options?: PayloadOptions): Recordable
  /** Validates, then calls `handler` with the payload; resolves whether it ran successfully. */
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

export function useForm<M extends object = Recordable>(
  options: UseFormOptions<M>
): FormController<M> {
  const kit = inject(BIZKIT_KEY, null)
  const t = kit?.t ?? createTranslator()
  const view = options.view ?? 'form'
  const schema = viewSchema(options.schema, view) as ViewField<M, 'form'>[]
  let source: Partial<M> = options.initialValues ?? {}
  const initial = shallowRef(createModel<M>(schema, source))
  const model = reactive(cloneValue(initial.value)) as M
  const values = model as Recordable
  const errors = reactive<Record<string, string>>({})
  const submitting = ref(false)
  const touched = new Set<string>()
  const versions = new Map<string, number>()
  const fieldOptions = useFieldOptions(schema, model, kit)
  let syncing = false

  const find = (prop: string) => schema.find((field) => field.prop === prop)
  // Bound once per field so controls see a stable object.
  const remotes = new Map<string, FieldRemote>()
  for (const field of schema) {
    const { remote } = field
    if (!remote) continue
    remotes.set(field.prop, {
      search: (keyword, context) => remote.search(keyword, { ...context, model }),
      resolve:
        remote.resolve && ((values, context) => remote.resolve!(values, { ...context, model })),
      debounce: remote.debounce
    })
  }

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
        if (touched.has(field.prop)) void validateField(field.prop)
      }
    )
    if (field.dependencies?.length) {
      // Sync so programmatic writes (reset/setValues) can keep the dependent value.
      watch(
        () => field.dependencies!.map((prop) => values[prop]),
        () => {
          if (!syncing) values[field.prop] = cloneValue(field.defaultValue)
          fieldOptions.reload(field.prop)
        },
        { flush: 'sync' }
      )
    }
  }

  async function validateField(prop: string) {
    const field = find(prop)
    if (!field || !isFieldVisible(field, model)) {
      delete errors[prop]
      return true
    }
    touched.add(prop)
    const version = (versions.get(prop) ?? 0) + 1
    versions.set(prop, version)
    const error = await validateValue(field.rules, values[prop], { label: field.label, model, t })
    if (versions.get(prop) === version) {
      if (error) errors[prop] = error
      else delete errors[prop]
    }
    return !error
  }

  function clearErrors(prop?: string) {
    for (const key of prop ? [prop] : Object.keys(errors)) delete errors[key]
    if (prop) touched.delete(prop)
    else touched.clear()
  }

  function getPayload(payloadOptions?: PayloadOptions) {
    return buildPayload(schema, model, payloadOptions)
  }

  const fields = computed<FormField<M>[]>(() =>
    schema
      .filter((field) => isFieldVisible(field, model))
      .map((field) => {
        const valueType = field.valueType ?? 'text'
        const entry = fieldOptions.get(field.prop)
        return {
          prop: field.prop,
          label: field.label,
          valueType,
          placeholder:
            field.placeholder ??
            t(
              pickerTypes.includes(valueType)
                ? 'common.selectPlaceholder'
                : 'common.inputPlaceholder',
              {
                label: field.label
              }
            ),
          options: entry.options,
          optionsLoading: entry.loading,
          fieldProps: field.fieldProps ?? {},
          disabled: isFieldDisabled(field, model),
          required: isRequired(field.rules),
          span: field.span ?? 1,
          tooltip: field.tooltip,
          error: errors[field.prop],
          remote: remotes.get(field.prop)
        }
      })
  )

  const controller = reactive({
    view,
    model,
    errors,
    fields,
    submitting,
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
    reset(next?: Partial<M>) {
      if (next) source = next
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
      if (!(await controller.validate())) return false
      submitting.value = true
      try {
        await handler?.(getPayload())
        return true
      } finally {
        submitting.value = false
      }
    }
  })
  return controller as unknown as FormController<M>
}
