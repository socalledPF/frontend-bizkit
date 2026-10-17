import type { DisplayFormat, FieldOption, OptionTone, Recordable, ValueType } from '@bizkit/shared'
import { formatDate, formatMoney, formatPercent } from '@bizkit/utils'
import type { Translator } from './locale'
import { isEmptyValue } from './value'

export interface DisplayItem {
  text: string
  tone?: OptionTone
}

export interface DisplayOptions<M = Recordable> {
  t: Translator
  valueType?: ValueType
  options?: FieldOption[]
  format?: DisplayFormat<M>
  row?: M
}

function formatScalar(value: unknown, t: Translator): string {
  if (typeof value === 'boolean') return t(value ? 'common.yes' : 'common.no')
  if (value instanceof Date) return formatDate(value)
  return String(value)
}

/**
 * How a value reads in tables, descriptions and read-only fields. Option-backed values map to
 * their labels (and tones, so adapters can render tags); everything else becomes text.
 */
export function formatDisplay<M = Recordable>(
  value: unknown,
  options: DisplayOptions<M>
): DisplayItem[] {
  const { t, format, valueType, row } = options
  if (typeof format === 'function') return [{ text: format(value, (row ?? {}) as M) }]
  if (isEmptyValue(value)) return []
  if (format === 'money') return [{ text: formatMoney(value as number) }]
  if (format === 'percent') return [{ text: formatPercent(value as number) }]
  if (format === 'datetime') return [{ text: formatDate(value as string) }]
  if (valueType === 'upload' && Array.isArray(value)) {
    return value.map((item) => ({ text: String((item as { name?: unknown }).name ?? '') }))
  }
  if (valueType === 'dateRange' && Array.isArray(value)) {
    return [{ text: value.map((item) => formatScalar(item, t)).join(' ~ ') }]
  }
  const values = Array.isArray(value) ? value : [value]
  if (options.options?.length) {
    return values.map((item) => {
      const option = options.options!.find((candidate) => candidate.value === item)
      return option ? { text: option.label, tone: option.tone } : { text: formatScalar(item, t) }
    })
  }
  return values.map((item) => ({ text: formatScalar(item, t) }))
}

export function displayText<M = Recordable>(
  value: unknown,
  options: DisplayOptions<M> & { emptyText?: string }
): string {
  const items = formatDisplay(value, options)
  return items.length ? items.map((item) => item.text).join(', ') : (options.emptyText ?? '-')
}
