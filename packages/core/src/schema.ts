import type {
  ColumnFacet,
  DetailFacet,
  FieldFlag,
  FieldSchema,
  FormFacet,
  ListFacet,
  QueryFacet,
  Recordable,
  SchemaView
} from '@hotshoe/shared'
import { isPlainObject } from '@hotshoe/utils'
import { asRow, cloneValue, isEmptyValue } from './value'

/** Identity helper that pins the model type so `prop` is checked against it. */
export function defineSchema<M extends object>(schema: FieldSchema<M>[]): FieldSchema<M>[] {
  return schema
}

export function resolveFlag<M>(flag: FieldFlag<M> | undefined, model: M, fallback: boolean) {
  if (flag === undefined) return fallback
  return typeof flag === 'function' ? flag(model) : flag
}

export function isFieldVisible<M extends object>(field: { visible?: FieldFlag<M> }, model: M) {
  return resolveFlag(field.visible, model, true)
}

export function isFieldDisabled<M extends object>(field: { disabled?: FieldFlag<M> }, model: M) {
  return resolveFlag(field.disabled, model, false)
}

interface FacetMap<M> {
  query: QueryFacet<M>
  table: ColumnFacet<M>
  list: ColumnFacet<M> & ListFacet<M>
  form: FormFacet<M>
  detail: DetailFacet<M>
}

/** A schema field with one view's facet merged in. */
export type ViewField<M extends object, V extends SchemaView> = Omit<FieldSchema<M>, SchemaView> &
  FacetMap<M>[V]

const viewKeys: SchemaView[] = ['query', 'table', 'list', 'form', 'detail']

/**
 * Projects a schema onto one view: picks the fields included in it, merges the view's facet
 * over the shared settings and sorts by `order`. Queries are opt-in and carry no rules or
 * defaults from the form; lists inherit the table facet (inclusion and settings) and apply
 * their own facet on top; the other views include every field not set to `false`.
 */
export function viewSchema<M extends object, V extends SchemaView>(
  schema: FieldSchema<M>[],
  view: V
): ViewField<M, V>[] {
  const fields: Array<ViewField<M, V> & { order?: number }> = []
  const asObject = (facet: unknown) => (typeof facet === 'object' ? facet : {}) as Recordable
  for (const field of schema) {
    const facet = field[view]
    const included =
      view === 'query'
        ? Boolean(facet)
        : view === 'list' && facet === undefined
          ? field.table !== false
          : facet !== false
    if (!included) continue
    const overrides =
      view === 'list' ? { ...asObject(field.table), ...asObject(facet) } : asObject(facet)
    const base = Object.fromEntries(
      Object.entries(field).filter(([key]) => !viewKeys.includes(key as SchemaView))
    ) as Recordable
    if (view === 'query') {
      delete base.rules
      delete base.disabled
      delete base.defaultValue
    }
    fields.push({
      ...base,
      ...overrides,
      fieldProps: { ...(base.fieldProps as Recordable), ...(overrides.fieldProps as Recordable) }
    } as ViewField<M, V>)
  }
  return fields
    .map((field, index) => ({ field, index }))
    .sort((a, b) => (a.field.order ?? 0) - (b.field.order ?? 0) || a.index - b.index)
    .map(({ field }) => field)
}

/**
 * Builds a fresh model: a deep copy of `source` (keeping keys outside the schema, such as ids)
 * with schema defaults filled in wherever `source` lacks the key. When `source` is a record,
 * fields with `parse` read their value from it.
 */
export function createModel<M extends object = Recordable>(
  fields: Array<Pick<FieldSchema<M>, 'prop' | 'defaultValue' | 'parse' | 'columns'>>,
  source: Partial<NoInfer<M>> = {}
): M {
  const model = cloneValue(source) as Recordable
  const fromRecord = Object.keys(source).length > 0
  for (const field of fields) {
    const parsed = fromRecord && field.parse ? field.parse(source as Recordable) : undefined
    if (parsed !== undefined) model[field.prop] = cloneValue(parsed)
    else if (!Object.hasOwn(model, field.prop)) model[field.prop] = cloneValue(field.defaultValue)
    // Rows of a sub table get their own defaults and `parse`, like the record around them.
    const rows = model[field.prop]
    if (field.columns && Array.isArray(rows)) {
      const columns = viewSchema(field.columns, 'form')
      model[field.prop] = rows.map((row: unknown) => createModel(columns, asRow(row)))
    }
  }
  return model as M
}

const mergeValues = (current: unknown, next: unknown): unknown =>
  isPlainObject(current) && isPlainObject(next)
    ? {
        ...current,
        ...Object.fromEntries(
          Object.entries(next).map(([key, value]) => [key, mergeValues(current[key], value)])
        )
      }
    : next

export interface PayloadOptions {
  /** Drop empty values, e.g. for query parameters. */
  omitEmpty?: boolean
}

/**
 * The values to submit: every model key, with hidden fields removed and `transform` applied
 * (a transformed field is replaced by the keys it returns), in sub table rows too.
 */
export function buildPayload<M extends object>(
  fields: Array<Pick<FieldSchema<M>, 'prop' | 'visible' | 'transform' | 'columns'>>,
  model: M,
  options: PayloadOptions = {}
): Recordable {
  const payload = cloneValue(model) as Recordable
  // Transforms that write into the same object (RuoYi's date ranges all go into `params`) add
  // their keys to what an earlier one wrote. The model's own value they replace: keys a transform
  // leaves out of it are left out on purpose.
  const written = new Set<string>()
  for (const field of fields) {
    // Each row of a sub table drops its hidden cells and transforms the others.
    if (field.columns && Array.isArray(payload[field.prop])) {
      const columns = viewSchema(field.columns, 'form')
      payload[field.prop] = (payload[field.prop] as unknown[]).map((row) =>
        buildPayload(columns, asRow(row))
      )
    }
    const value = payload[field.prop]
    if (!isFieldVisible(field, model)) {
      delete payload[field.prop]
    } else if (field.transform) {
      delete payload[field.prop]
      // A transform without a return value (JavaScript hosts) adds nothing.
      for (const [key, next] of Object.entries(field.transform(value, model) ?? {})) {
        payload[key] = written.has(key) ? mergeValues(payload[key], next) : next
        written.add(key)
      }
    }
  }
  if (options.omitEmpty) {
    for (const [key, value] of Object.entries(payload)) {
      if (isEmptyValue(value)) delete payload[key]
    }
  }
  return payload
}
