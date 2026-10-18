import { formatMetric, type MetricInput } from './metrics'

/** An ECharts option object; kept structural so this package does not depend on echarts. */
export type ChartOption = Record<string, unknown>
export type ChartRow = Record<string, unknown>

export interface RankItem {
  name: string
  value: number
  /** The source record, or the folded items for an "Others" entry. */
  raw?: unknown
}

// Colors, inks, grid and marker rings come from the ECharts theme (`toEChartsTheme`), so the
// options below only carry structure and mark geometry.
const aria = { enabled: true, decal: { show: false } }
const barWidth = 24
const radius = 4

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

const numberOrNull = (value: unknown) => {
  if (value == null || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

/** Sorts by value, keeps the first `limit` items and sums the rest into one entry. */
export function topNWithOthers(
  items: readonly RankItem[],
  limit: number,
  othersLabel?: string
): RankItem[] {
  const sorted = items
    .filter((item) => Number.isFinite(item.value))
    .sort((left, right) => right.value - left.value)
  const count = Math.max(0, Math.floor(limit))
  if (sorted.length <= count || othersLabel === undefined) return sorted.slice(0, count)
  const hidden = sorted.slice(count)
  return [
    ...sorted.slice(0, count),
    { name: othersLabel, value: hidden.reduce((sum, item) => sum + item.value, 0), raw: hidden }
  ]
}

export interface TrendSeries {
  /** Field of each row holding the series value. */
  key: string
  /** Defaults to the metric's label, then the key. */
  label?: string
  type?: 'line' | 'bar'
  /** Series sharing a stack name are stacked. */
  stack?: string
  /** Fill the area under a line with a light wash. */
  area?: boolean
  smooth?: boolean
}

export interface TrendOptionConfig {
  data: readonly ChartRow[]
  /** Field holding the x-axis category, e.g. a date. */
  dimension: string
  /**
   * Series drawn on one shared value axis; give them the same unit. Two measures of different
   * scale belong in two charts, never on a second axis.
   */
  series: readonly TrendSeries[]
  /** Metrics by series key; formats the axis, tooltip and end labels. */
  metrics?: Readonly<Record<string, MetricInput | undefined>>
  locale?: string
  /** Show a zoom slider past this many points; default 30. */
  zoomFrom?: number
}

/** Lines and columns over a category axis, with one value axis and direct end labels. */
export function createTrendOption(config: TrendOptionConfig): ChartOption {
  const { data, dimension, series, metrics = {}, locale = 'zh-CN', zoomFrom = 30 } = config
  const labelOf = (item: TrendSeries) => item.label ?? metrics[item.key]?.label ?? item.key
  const format = (key: string, value: unknown, compact?: boolean) =>
    formatMetric(metrics[key], value, { locale, compact })
  const legend = series.length > 1
  // Label line ends while they are few enough to stay legible; past that the legend carries it.
  const endLabels = series.length <= 4 && series.some((item) => (item.type ?? 'line') === 'line')
  const zoom = data.length > zoomFrom
  const units = new Set(series.map((item) => metrics[item.key]?.unit ?? ''))
  const axisUnit = units.size === 1 ? [...units][0] : ''
  const axisMetric = metrics[series[0]?.key ?? '']
  // Counts (orders, visitors) have no fractions; ticks at 0.5 would round to repeated labels.
  const whole = series.every((item) => {
    const metric = metrics[item.key]
    return (metric?.format ?? 'number') === 'number' && (metric?.precision ?? 0) === 0
  })
  // A shared unit names the axis once instead of repeating on every tick.
  const tick = (value: number) =>
    formatMetric(axisUnit ? { ...axisMetric!, unit: undefined } : axisMetric, value, {
      locale,
      compact: true
    })

  return {
    aria,
    legend: {
      show: legend,
      type: 'scroll',
      top: 0,
      icon: 'roundRect',
      itemWidth: 12,
      itemHeight: 4
    },
    grid: {
      top: legend ? 36 : 16,
      right: endLabels ? 64 : 16,
      bottom: zoom ? 48 : 8,
      left: 8,
      containLabel: true
    },
    tooltip: {
      trigger: 'axis',
      confine: true,
      formatter: (params: unknown) => {
        const items = (Array.isArray(params) ? params : [params]) as Array<{
          axisValueLabel?: unknown
          marker?: string
          seriesIndex: number
          value?: unknown
        }>
        const lines = items.map((item) => {
          const field = series[item.seriesIndex]
          const value = escapeHtml(format(field.key, item.value, false))
          return `${item.marker ?? ''}${escapeHtml(labelOf(field))}: ${value}`
        })
        return [escapeHtml(items[0]?.axisValueLabel), ...lines].join('<br>')
      }
    },
    xAxis: {
      type: 'category',
      data: data.map((row) => row[dimension]),
      boundaryGap: series.some((item) => item.type === 'bar'),
      axisLabel: { hideOverlap: true }
    },
    yAxis: {
      type: 'value',
      name: axisUnit || undefined,
      splitNumber: 4,
      minInterval: whole ? 1 : undefined,
      axisLabel: { formatter: tick }
    },
    dataZoom: zoom
      ? [
          { type: 'inside', filterMode: 'none' },
          { type: 'slider', height: 16, bottom: 8 }
        ]
      : undefined,
    series: series.map((item) => {
      const bar = item.type === 'bar'
      return {
        id: item.key,
        name: labelOf(item),
        type: bar ? 'bar' : 'line',
        data: data.map((row) => numberOrNull(row[item.key])),
        stack: item.stack,
        smooth: item.smooth ?? false,
        connectNulls: false,
        showSymbol: data.length <= 12,
        barMaxWidth: barWidth,
        // Stacked segments are separated by a surface-colored gap; only free ends are rounded.
        itemStyle: bar
          ? item.stack
            ? { borderWidth: 2 }
            : { borderRadius: [radius, radius, 0, 0] }
          : undefined,
        areaStyle: item.area ? { opacity: 0.1 } : undefined,
        endLabel:
          endLabels && !bar
            ? {
                show: true,
                textBorderWidth: 0,
                formatter: ({ value }: { value?: unknown }) => format(item.key, value, true)
              }
            : undefined
      }
    })
  }
}

export interface RankOptionConfig {
  data: readonly RankItem[]
  metric?: MetricInput
  /** Default 10. */
  topN?: number
  /** Sum the items past `topN` into one entry with this name. */
  othersLabel?: string
  /** Longer category names are cut with an ellipsis; default 12 characters. */
  maxLabelLength?: number
  locale?: string
}

/** Horizontal bars, largest first, each value written at the bar's tip. */
export function createRankOption(config: RankOptionConfig): ChartOption {
  const { metric, locale = 'zh-CN', maxLabelLength = 12 } = config
  const items = topNWithOthers(config.data, config.topN ?? 10, config.othersLabel)
  const truncate = (name: string) =>
    name.length > maxLabelLength ? `${name.slice(0, maxLabelLength)}…` : name
  // One unit for every bar: abbreviated by the largest, so an "Others" total past 10,000 does
  // not leave the rest written in full.
  const scaleBy = Math.max(0, ...items.map((item) => Math.abs(item.value)))

  return {
    aria,
    grid: { top: 8, right: 56, bottom: 8, left: 8, containLabel: true },
    tooltip: {
      trigger: 'item',
      confine: true,
      formatter: ({ name, value, marker }: { name: string; value: unknown; marker?: string }) =>
        `${marker ?? ''}${escapeHtml(name)}: ${escapeHtml(formatMetric(metric, value, { locale, compact: false }))}`
    },
    // Every bar carries its value, so the value axis would only repeat it.
    xAxis: { type: 'value', show: false },
    yAxis: {
      type: 'category',
      inverse: true,
      data: items.map((item) => item.name),
      axisLine: { show: false },
      axisLabel: { formatter: truncate }
    },
    series: [
      {
        type: 'bar',
        name: metric?.label,
        data: items.map((item) => ({ name: item.name, value: item.value })),
        barMaxWidth: 16,
        itemStyle: { borderRadius: [0, radius, radius, 0] },
        label: {
          show: true,
          position: 'right',
          textBorderWidth: 0,
          formatter: ({ value }: { value: unknown }) =>
            formatMetric(metric, value, { locale, scaleBy })
        }
      }
    ]
  }
}

export interface PieOptionConfig {
  data: readonly RankItem[]
  metric?: MetricInput
  /** Slices past this count fold into `othersLabel`; default 6. */
  maxSlices?: number
  othersLabel?: string
  /** Default true: a ring with an empty center. */
  donut?: boolean
  locale?: string
}

/** Part-to-whole at a glance; keep it to a few slices and use bars to compare close values. */
export function createPieOption(config: PieOptionConfig): ChartOption {
  const { metric, locale = 'zh-CN', maxSlices = 6, donut = true } = config
  const items =
    config.data.length > maxSlices && config.othersLabel !== undefined
      ? topNWithOthers(config.data, maxSlices - 1, config.othersLabel)
      : topNWithOthers(config.data, Number.POSITIVE_INFINITY)

  return {
    aria,
    legend: { show: items.length > 1, bottom: 0, type: 'scroll', icon: 'circle', itemWidth: 8 },
    tooltip: {
      trigger: 'item',
      confine: true,
      formatter: ({
        name,
        value,
        percent,
        marker
      }: {
        name: string
        value: unknown
        percent: number
        marker?: string
      }) =>
        `${marker ?? ''}${escapeHtml(name)}: ${escapeHtml(formatMetric(metric, value, { locale, compact: false }))} (${percent}%)`
    },
    series: [
      {
        type: 'pie',
        name: metric?.label,
        radius: donut ? ['52%', '76%'] : ['0%', '76%'],
        center: ['50%', '45%'],
        label: { show: false },
        data: items.map((item) => ({ name: item.name, value: item.value }))
      }
    ]
  }
}

export interface SparklineOptionConfig {
  data: readonly (number | null)[]
  /** Default true: a light wash under the line. */
  area?: boolean
}

/** A bare trend line for stat tiles: no axes, labels or interaction. */
export function createSparklineOption(config: SparklineOptionConfig): ChartOption {
  return {
    animation: false,
    aria,
    grid: { top: 4, right: 2, bottom: 4, left: 2 },
    xAxis: { type: 'category', show: false, boundaryGap: false },
    yAxis: { type: 'value', show: false, scale: true },
    series: [
      {
        type: 'line',
        data: [...config.data],
        showSymbol: false,
        silent: true,
        areaStyle: config.area === false ? undefined : { opacity: 0.1 }
      }
    ]
  }
}

export interface GaugeOptionConfig {
  value: number | null | undefined
  metric?: MetricInput
  min?: number
  /** Default 100, or 1 for percent metrics. */
  max?: number
  /** Fill color; defaults to the theme's first series color. */
  color?: string
  /** Unfilled track; use a lighter step of the fill's hue. */
  trackColor?: string
  locale?: string
}

/** A meter: an arc filled up to the value, with the formatted value in the middle. */
export function createGaugeOption(config: GaugeOptionConfig): ChartOption {
  const { metric, min = 0, locale = 'zh-CN' } = config
  const max = config.max ?? (metric?.format === 'percent' ? 1 : 100)
  const width = 12

  return {
    aria,
    series: [
      {
        type: 'gauge',
        min,
        max,
        startAngle: 210,
        endAngle: -30,
        radius: '90%',
        progress: { show: true, width, roundCap: true },
        itemStyle: config.color ? { color: config.color } : undefined,
        axisLine: {
          roundCap: true,
          lineStyle: { width, color: [[1, config.trackColor ?? 'rgba(128, 128, 128, 0.16)']] }
        },
        pointer: { show: false },
        anchor: { show: false },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { show: false },
        title: { show: Boolean(metric?.label), offsetCenter: [0, '32%'], fontSize: 13 },
        detail: {
          valueAnimation: true,
          offsetCenter: [0, '0%'],
          fontSize: 24,
          fontWeight: 600,
          formatter: (value: number) => formatMetric(metric, value, { locale })
        },
        data: [{ name: metric?.label, value: numberOrNull(config.value) }]
      }
    ]
  }
}
