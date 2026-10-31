import type { DisplayFormat, FieldOption, OptionTone, Recordable, ValueType } from '@hotshoe/shared'
import { formatDate, formatMoney, formatPercent } from '@hotshoe/utils'
import type { Translator } from './locale'
import { findOption } from './options'
import { isEmptyValue } from './value'

/** What read-only views show for a password that is set; the value itself never appears. */
export const PASSWORD_MASK = '••••••'

const rangeTypes: readonly ValueType[] = ['dateRange', 'datetimeRange']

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
  if (valueType === 'password') return [{ text: PASSWORD_MASK }]
  if (valueType === 'subTable' && Array.isArray(value)) {
    return [{ text: t('table.rowCount', { count: value.length }) }]
  }
  if (valueType === 'upload' && Array.isArray(value)) {
    return value.map((item) => ({ text: String((item as { name?: unknown }).name ?? '') }))
  }
  if (valueType && rangeTypes.includes(valueType) && Array.isArray(value)) {
    return [{ text: value.map((item) => formatScalar(item, t)).join(' ~ ') }]
  }
  const label = (item: unknown) => {
    const option = options.options?.length ? findOption(options.options, item) : undefined
    return option ? { text: option.label, tone: option.tone } : { text: formatScalar(item, t) }
  }
  // A cascader value is one choice spelled as its path, e.g. 广东省 / 深圳市 / 南山区.
  if (valueType === 'cascader' && Array.isArray(value)) {
    return [{ text: value.map((item) => label(item).text).join(' / ') }]
  }
  return (Array.isArray(value) ? value : [value]).map(label)
}

export function displayText<M = Recordable>(
  value: unknown,
  options: DisplayOptions<M> & { emptyText?: string }
): string {
  const items = formatDisplay(value, options)
  return items.length ? items.map((item) => item.text).join(', ') : (options.emptyText ?? '-')
}
