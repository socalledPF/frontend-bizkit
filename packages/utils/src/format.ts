export type DateInput = string | number | Date | null | undefined

export interface MoneyFormatOptions {
  precision?: number
  prefix?: string
  suffix?: string
  thousands?: boolean
  nullText?: string
}

export interface PercentFormatOptions {
  precision?: number
  nullText?: string
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function toDate(input: DateInput): Date | null {
  if (input == null || input === '') {
    return null
  }

  const date = input instanceof Date ? input : new Date(input)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDate(input: DateInput, pattern = 'YYYY-MM-DD HH:mm:ss'): string {
  const date = toDate(input)

  if (!date) {
    return ''
  }

  const tokens: Record<string, string> = {
    YYYY: String(date.getFullYear()),
    MM: pad(date.getMonth() + 1),
    DD: pad(date.getDate()),
    HH: pad(date.getHours()),
    mm: pad(date.getMinutes()),
    ss: pad(date.getSeconds())
  }

  return pattern.replace(/YYYY|MM|DD|HH|mm|ss/g, (token) => tokens[token] ?? token)
}

export function formatMoney(
  value: string | number | null | undefined,
  options: MoneyFormatOptions = {}
): string {
  const { precision = 2, prefix = '', suffix = '', thousands = true, nullText = '' } = options

  if (value == null || value === '') {
    return nullText
  }

  const amount = Number(value)

  if (!Number.isFinite(amount)) {
    return nullText
  }

  const sign = amount < 0 ? '-' : ''
  const fixed = Math.abs(amount).toFixed(precision)
  const [integer = '0', decimal = ''] = fixed.split('.')
  const integerText = thousands ? integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : integer
  const decimalText = precision > 0 ? `.${decimal}` : ''

  return `${sign}${prefix}${integerText}${decimalText}${suffix}`
}

export function formatPercent(
  value: string | number | null | undefined,
  options: PercentFormatOptions = {}
): string {
  const { precision = 2, nullText = '' } = options

  if (value == null || value === '') {
    return nullText
  }

  const amount = Number(value)

  if (!Number.isFinite(amount)) {
    return nullText
  }

  return `${(amount * 100).toFixed(precision)}%`
}

export interface CompactFormatOptions {
  /** `zh-*` uses 万 and 亿; other locales use K, M and B. Defaults to `zh-CN`. */
  locale?: string
  /** Maximum fraction digits; trailing zeros are dropped. */
  precision?: number
  nullText?: string
  /**
   * Picks the unit for this magnitude instead of the value's own, so a set of numbers shares
   * one unit: with `scaleBy: 12_000`, 9,139 is written 0.9万 next to 1.2万.
   */
  scaleBy?: number
}

const compactScales = {
  zh: [
    { value: 1e8, suffix: '亿' },
    { value: 1e4, suffix: '万' }
  ],
  en: [
    { value: 1e9, suffix: 'B' },
    { value: 1e6, suffix: 'M' },
    { value: 1e3, suffix: 'K' }
  ]
}

/** Abbreviates large numbers for axes and stat tiles: 12,900 → `1.29万` or `12.9K`. */
export function formatCompact(
  value: string | number | null | undefined,
  options: CompactFormatOptions = {}
): string {
  const { locale = 'zh-CN', precision = 1, nullText = '', scaleBy } = options

  if (value == null || value === '') {
    return nullText
  }

  const amount = Number(value)

  if (!Number.isFinite(amount)) {
    return nullText
  }

  const scales = locale.toLowerCase().startsWith('zh') ? compactScales.zh : compactScales.en
  const magnitude = Math.abs(scaleBy ?? amount)
  const scale = scales.find((item) => magnitude >= item.value)
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: precision }).format(
    scale ? amount / scale.value : amount
  )

  return scale ? `${number}${scale.suffix}` : number
}
