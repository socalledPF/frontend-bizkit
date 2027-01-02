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

  const date = input instanceof Date ? input : parseDate(input)
  return Number.isNaN(date.getTime()) ? null : date
}

// `new Date('2024-01-01')` is UTC midnight, the previous day west of UTC; a date without a time
// means that day where it is read. Strings with a time are already parsed as local time.
function parseDate(input: string | number): Date {
  const day = typeof input === 'string' ? /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(input) : null
  if (!day) return new Date(input)
  const [year, month, date] = [Number(day[1]), Number(day[2] ?? 1) - 1, Number(day[3] ?? 1)]
  // Not `new Date(year, month, date)`, which reads the years 0 to 99 as 1900 to 1999.
  const local = new Date(2000, 0, 1)
  local.setFullYear(year, month, date)
  // Out-of-range parts such as month 13 roll over instead of failing like `new Date` does.
  return local.getMonth() === month && local.getDate() === date ? local : new Date(NaN)
}

export function formatDate(input: DateInput, pattern = 'YYYY-MM-DD HH:mm:ss'): string {
  const date = toDate(input)

  if (!date) {
    return ''
  }

  const tokens: Record<string, string> = {
    YYYY: String(date.getFullYear()).padStart(4, '0'),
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

  const fixed = Math.abs(amount).toFixed(precision)
  // The sign follows the rounded amount: -0.001 is 0.00, not -0.00.
  const sign = amount < 0 && Number(fixed) !== 0 ? '-' : ''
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

  const percent = (amount * 100).toFixed(precision)
  return `${Number(percent) === 0 ? (0).toFixed(precision) : percent}%`
}

export interface CompactFormatOptions {
  /** `zh-*` uses 万 and 亿; other locales use K, M and B. Defaults to `zh-CN`. */
  locale?: string
  /** Maximum fraction digits; trailing zeros are dropped. */
  precision?: number
  nullText?: string
  /**
   * Picks the unit for this magnitude instead of the value's own, so a set of numbers shares
   * one unit: with `scaleBy: 12_000`, 9,139 is written 0.9万 next to 1.2万. A value too small
   * for it keeps its own: 320, not 0万.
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
  const units = [{ value: 1, suffix: '' }, ...[...scales].reverse()]
  const factor = 10 ** precision
  const round = (number: number) => Math.round(number * factor) / factor
  const unitOf = (magnitude: number) => {
    let index = 0
    while (index + 1 < units.length && magnitude >= units[index + 1]!.value) index++
    // Rounding can carry into the next unit: 99,999,999 is 1亿, not 10,000万.
    const next = units[index + 1]
    if (next && round(magnitude / units[index]!.value) * units[index]!.value >= next.value) index++
    return units[index]!
  }
  const size = Math.abs(amount)
  const shared = unitOf(Math.abs(scaleBy ?? amount))
  const unit = round(size / shared.value) === 0 ? unitOf(size) : shared
  const scaled = amount / unit.value
  // A value that rounds to zero has no sign: -0.01 is 0, not -0. Rounded without its sign, since
  // `Math.round` takes -0.5 to 0 but 0.5 to 1.
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: precision }).format(
    round(Math.abs(scaled)) === 0 ? 0 : scaled
  )

  return `${number}${unit.suffix}`
}
