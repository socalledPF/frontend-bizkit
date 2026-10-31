import type { FieldRule, Recordable, ValueType } from '@hotshoe/shared'
import type { MessageKey, Translator } from './locale'
import { isFieldVisible } from './schema'
import { asRow, isEmptyValue } from './value'

const formats = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  mobile: /^1[3-9]\d{9}$/,
  url: /^https?:\/\/[^\s/$.?#].\S*$/i
}

export interface ValidationContext<M> {
  label: string
  model: M
  t: Translator
  /** Lets bounds read as rows for `subTable` values. */
  valueType?: ValueType
}

export function isRequired<M>(rules: FieldRule<M>[] | undefined): boolean {
  return Boolean(rules?.some((rule) => rule.required))
}

type Fail = (key: MessageKey, params?: Recordable) => string

function checkBounds(
  min: number | undefined,
  max: number | undefined,
  value: unknown,
  fail: Fail,
  valueType?: ValueType
) {
  if (min === undefined && max === undefined) return undefined
  const [size, kind]: [number, 'Value' | 'Items' | 'Rows' | 'Length'] =
    typeof value === 'number'
      ? [value, 'Value']
      : Array.isArray(value)
        ? [value.length, valueType === 'subTable' ? 'Rows' : 'Items']
        : [String(value).length, 'Length']
  if (min !== undefined && size < min) return fail(`validation.min${kind}`, { min })
  if (max !== undefined && size > max) return fail(`validation.max${kind}`, { max })
  return undefined
}

async function checkRule<M>(rule: FieldRule<M>, value: unknown, context: ValidationContext<M>) {
  const { label, model, t } = context
  const fail: Fail = (key, params) => rule.message ?? t(key, { label, ...params })

  if (isEmptyValue(value)) {
    if (rule.required) return fail('validation.required')
  } else {
    const bounds = checkBounds(rule.min, rule.max, value, fail, context.valueType)
    if (bounds) return bounds
    if (rule.pattern) {
      rule.pattern.lastIndex = 0
      if (!rule.pattern.test(String(value))) return fail('validation.pattern')
    }
    if (rule.format && !formats[rule.format].test(String(value))) {
      return fail(`validation.${rule.format}`)
    }
  }

  if (rule.validator) {
    const result = await rule.validator(value, model)
    if (result === false) return fail('validation.invalid')
    if (typeof result === 'string') return result
  }
  return undefined
}

/** Runs rules in order and resolves the first error message, or `undefined` when valid. */
export async function validateValue<M>(
  rules: FieldRule<M>[] | undefined,
  value: unknown,
  context: ValidationContext<M>
): Promise<string | undefined> {
  for (const rule of rules ?? []) {
    const error = await checkRule(rule, value, context)
    if (error) return error
  }
  return undefined
}

/** A row field of a `subTable`, as its `form` facet projects it. */
export interface RowField {
  prop: string
  label: string
  rules?: FieldRule<any>[]
  visible?: boolean | ((row: any) => boolean)
}

/** The errors of one row of a `subTable`, keyed by prop; a cell's rules see the row as the model. */
export async function validateRow(
  fields: RowField[],
  row: Recordable,
  t: Translator
): Promise<Record<string, string>> {
  const errors: Record<string, string> = {}
  await Promise.all(
    fields
      .filter((field) => field.rules?.length && isFieldVisible(field, row))
      .map(async (field) => {
        const error = await validateValue(field.rules, row[field.prop], {
          label: field.label,
          model: row,
          t
        })
        if (error) errors[field.prop] = error
      })
  )
  return errors
}

/**
 * Validates every cell of a `subTable` against its row fields and resolves the errors keyed
 * `<row index>.<prop>`, e.g. `{ '0.price': '单价不能为空' }`. Fields hidden for a row are skipped;
 * a cell's rules see its row as the model.
 */
export async function validateRows(
  fields: RowField[],
  rows: readonly Recordable[],
  t: Translator
): Promise<Record<string, string>> {
  const perRow = await Promise.all(rows.map((row) => validateRow(fields, asRow(row), t)))
  return Object.fromEntries(
    perRow.flatMap((errors, index) =>
      Object.entries(errors).map(([prop, message]) => [`${index}.${prop}`, message])
    )
  )
}
