import type { OptionTone } from '@hotshoe/shared'
import { formatCompact, formatMoney, formatPercent } from '@hotshoe/utils'

/** `percent` values are ratios: 0.125 is shown as 12.5%. */
export type MetricFormat = 'number' | 'money' | 'percent'

export interface MetricThreshold {
  /** Applies from this value upward, until the next threshold. */
  from: number
  tone: OptionTone
  /** Shown beside the value, so a status never relies on color alone. */
  label?: string
}

export interface MetricInput {
  label: string
  /** Default `number`. */
  format?: MetricFormat
  /** Written before the number, e.g. `¥`. */
  prefix?: string
  /** Written after the number, e.g. `单`. */
  unit?: string
  /** Fraction digits; defaults to 2 for money, 1 for percent and compact numbers, else 0. */
  precision?: number
  /** Abbreviate values from 10,000 (1.3万, 12.9K); default true. Ignored for percentages. */
  compact?: boolean
  /** Whether a rise is good news (revenue) or bad news (refunds); default true. */
  positiveIsGood?: boolean
  /** Status bands, e.g. `[{ from: 0.8, tone: 'warning', label: '偏高' }]`. */
  thresholds?: readonly MetricThreshold[]
}

export interface MetricDefinition extends MetricInput {
  readonly key: string
}

/**
 * Declares metrics once, keyed by field name, so cards, chart tooltips and axes format and
 * judge every value the same way.
 */
export function defineMetrics<T extends Record<string, MetricInput>>(
  metrics: T
): { readonly [K in keyof T & string]: T[K] & { readonly key: K } } {
  return Object.fromEntries(
    Object.entries(metrics).map(([key, metric]) => [key, { ...metric, key }])
  ) as never
}

export interface MetricFormatOptions {
  locale?: string
  /**
   * Overrides the metric's `compact` setting: `false` writes values in full (tooltips, tables),
   * `true` abbreviates from the locale's first unit (axis ticks).
   */
  compact?: boolean
  /**
   * Abbreviates by this magnitude rather than the value's own, so labels in one chart share a
   * unit; pass the largest value shown. Values that would read as zero keep their own unit.
   */
  scaleBy?: number
  /** Shown for empty or non-numeric values; default `-`. */
  nullText?: string
}

const toNumber = (value: unknown) => {
  if (value == null || value === '') return undefined
  const number = Number(value)
  return Number.isFinite(number) ? number : undefined
}

/** Formats a value the way its metric describes; without a metric it is a plain number. */
export function formatMetric(
  metric: MetricInput | undefined,
  value: unknown,
  options: MetricFormatOptions = {}
): string {
  const { locale = 'zh-CN', nullText = '-' } = options
  const number = toNumber(value)
  if (number === undefined) return nullText
  const format = metric?.format ?? 'number'
  if (format === 'percent') return formatPercent(number, { precision: metric?.precision ?? 1 })

  // Values read on their own (cards, labels) stay in full below 10,000; axis ticks, which ask
  // for `compact` explicitly, abbreviate from the locale's first unit (1K).
  const compactFrom = options.compact && !locale.toLowerCase().startsWith('zh') ? 1e3 : 1e4
  const compact =
    (options.compact ?? metric?.compact ?? true) &&
    Math.abs(options.scaleBy ?? number) >= compactFrom
  const precision = metric?.precision ?? (compact ? 1 : format === 'money' ? 2 : 0)
  const body = compact
    ? formatCompact(number, { locale, precision, scaleBy: options.scaleBy })
    : format === 'money'
      ? formatMoney(number, { precision })
      : new Intl.NumberFormat(locale, { maximumFractionDigits: precision }).format(number)
  return `${metric?.prefix ?? ''}${body}${metric?.unit ?? ''}`
}

/** The status band a value falls in, if the metric declares thresholds. */
export function metricThreshold(
  metric: MetricInput | undefined,
  value: unknown
): MetricThreshold | undefined {
  const number = toNumber(value)
  if (number === undefined || !metric?.thresholds?.length) return undefined
  return [...metric.thresholds]
    .sort((left, right) => left.from - right.from)
    .filter((threshold) => threshold.from <= number)
    .at(-1)
}

/** Change from `previous` to `current` as a ratio (0.1 is +10%); null when undefined. */
export function growthRate(current: unknown, previous: unknown): number | null {
  const now = toNumber(current)
  const before = toNumber(previous)
  if (now === undefined || before === undefined) return null
  if (before === 0) return now === 0 ? 0 : null
  return (now - before) / Math.abs(before)
}

/** Progress toward `target` as a ratio; null without a positive target. */
export function completionRate(value: unknown, target: unknown): number | null {
  const now = toNumber(value)
  const goal = toNumber(target)
  if (now === undefined || goal === undefined || goal <= 0) return null
  return now / goal
}

export type DeltaDirection = 'up' | 'down' | 'flat'

export const deltaDirection = (rate: number | null | undefined): DeltaDirection =>
  !rate ? 'flat' : rate > 0 ? 'up' : 'down'

/** `success` when the change is good news for this metric, `danger` when bad. */
export function deltaTone(
  metric: MetricInput | undefined,
  rate: number | null | undefined
): 'success' | 'danger' | undefined {
  const direction = deltaDirection(rate)
  if (direction === 'flat') return undefined
  return (direction === 'up') === (metric?.positiveIsGood ?? true) ? 'success' : 'danger'
}

/** A signed percentage such as `+12.5%`; the sign keeps the change readable without color. */
export function formatDelta(rate: number | null | undefined, precision = 1): string {
  if (rate == null || !Number.isFinite(rate)) return '-'
  const text = formatPercent(Math.abs(rate), { precision })
  return deltaDirection(rate) === 'flat' ? text : `${rate > 0 ? '+' : '-'}${text}`
}
