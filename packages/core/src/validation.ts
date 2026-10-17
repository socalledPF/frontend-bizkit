import type { FieldRule, Recordable } from '@bizkit/shared'
import type { MessageKey, Translator } from './locale'
import { isEmptyValue } from './value'

const formats = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  mobile: /^1[3-9]\d{9}$/,
  url: /^https?:\/\/[^\s/$.?#].\S*$/i
}

export interface ValidationContext<M> {
  label: string
  model: M
  t: Translator
}

export function isRequired<M>(rules: FieldRule<M>[] | undefined): boolean {
  return Boolean(rules?.some((rule) => rule.required))
}

type Fail = (key: MessageKey, params?: Recordable) => string

function checkBounds(min: number | undefined, max: number | undefined, value: unknown, fail: Fail) {
  if (min === undefined && max === undefined) return undefined
  const [size, kind]: [number, 'Value' | 'Items' | 'Length'] =
    typeof value === 'number'
      ? [value, 'Value']
      : Array.isArray(value)
        ? [value.length, 'Items']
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
    const bounds = checkBounds(rule.min, rule.max, value, fail)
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
