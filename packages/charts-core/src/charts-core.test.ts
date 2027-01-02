import { describe, expect, it } from 'vitest'
import {
  completionRate,
  createGaugeOption,
  createPieOption,
  createRankOption,
  createSparklineOption,
  createTrendOption,
  defineMetrics,
  deltaDirection,
  deltaTone,
  formatDelta,
  formatMetric,
  growthRate,
  metricThreshold,
  rankTable,
  topNWithOthers,
  trendTable
} from './index'

const metrics = defineMetrics({
  revenue: { label: '营收', format: 'money', prefix: '¥' },
  orders: { label: '订单', unit: '单' },
  refundRate: {
    label: '退款率',
    format: 'percent',
    positiveIsGood: false,
    thresholds: [
      { from: 0.05, tone: 'danger', label: '偏高' },
      { from: 0, tone: 'success' },
      { from: 0.03, tone: 'warning' }
    ]
  }
})

// Option callbacks receive ECharts params; the tests call them the way ECharts does.
const call = (fn: unknown, ...args: unknown[]) => (fn as (...rest: unknown[]) => string)(...args)

describe('metrics', () => {
  it('keys every definition by its field', () => {
    expect(metrics.revenue.key).toBe('revenue')
    expect(metrics.orders).toEqual({ key: 'orders', label: '订单', unit: '单' })
  })

  it('formats money, numbers and ratios, compacting large values per locale', () => {
    expect(formatMetric(metrics.revenue, 1234.5)).toBe('¥1,234.50')
    expect(formatMetric(metrics.revenue, 1_234_500)).toBe('¥123.5万')
    expect(formatMetric(metrics.revenue, 1_234_500, { compact: false })).toBe('¥1,234,500.00')
    expect(formatMetric(metrics.orders, 12_900, { locale: 'en-US' })).toBe('12.9K单')
    expect(formatMetric(metrics.orders, 987.6)).toBe('988单')
    expect(formatMetric(metrics.orders, 1284, { locale: 'en-US' })).toBe('1,284单')
    expect(formatMetric(metrics.orders, 1284, { locale: 'en-US', compact: true })).toBe('1.3K单')
    expect(formatMetric(metrics.refundRate, 0.0312)).toBe('3.1%')
    expect(formatMetric(undefined, 42)).toBe('42')
    expect(formatMetric(metrics.orders, '')).toBe('-')
    expect(formatMetric(metrics.orders, 'n/a', { nullText: '--' })).toBe('--')
  })

  it('finds the threshold band a value falls in', () => {
    expect(metricThreshold(metrics.refundRate, 0.01)?.tone).toBe('success')
    expect(metricThreshold(metrics.refundRate, 0.04)?.tone).toBe('warning')
    expect(metricThreshold(metrics.refundRate, 0.08)).toMatchObject({
      tone: 'danger',
      label: '偏高'
    })
    expect(metricThreshold(metrics.refundRate, -1)).toBeUndefined()
    expect(metricThreshold(metrics.orders, 5)).toBeUndefined()
    expect(metricThreshold(metrics.refundRate, null)).toBeUndefined()
  })

  it('computes growth and completion as ratios', () => {
    expect(growthRate(120, 100)).toBeCloseTo(0.2)
    expect(growthRate(80, -100)).toBeCloseTo(1.8)
    expect(growthRate(0, 0)).toBe(0)
    expect(growthRate(5, 0)).toBeNull()
    expect(growthRate(5, undefined)).toBeNull()
    expect(completionRate(45, 60)).toBeCloseTo(0.75)
    expect(completionRate(45, 0)).toBeNull()
  })

  it('judges and writes deltas so direction is readable without color', () => {
    expect(deltaDirection(0.1)).toBe('up')
    expect(deltaDirection(-0.1)).toBe('down')
    expect(deltaDirection(null)).toBe('flat')
    expect(deltaTone(metrics.revenue, 0.1)).toBe('success')
    expect(deltaTone(metrics.refundRate, 0.1)).toBe('danger')
    expect(deltaTone(metrics.refundRate, -0.1)).toBe('success')
    expect(deltaTone(metrics.revenue, 0)).toBeUndefined()
    expect(formatDelta(0.125)).toBe('+12.5%')
    expect(formatDelta(-0.03, 2)).toBe('-3.00%')
    expect(formatDelta(0)).toBe('0.0%')
    expect(formatDelta(null)).toBe('-')
  })
})

describe('topNWithOthers', () => {
  const items = [
    { name: 'a', value: 1 },
    { name: 'b', value: 5 },
    { name: 'c', value: Number.NaN },
    { name: 'd', value: 3 },
    { name: 'e', value: 2 }
  ]

  it('keeps the largest items and folds the rest when asked', () => {
    expect(topNWithOthers(items, 2).map((item) => item.name)).toEqual(['b', 'd'])
    const folded = topNWithOthers(items, 2, 'others')
    expect(folded.at(-1)).toMatchObject({ name: 'others', value: 3 })
    expect(topNWithOthers(items, 9, 'others')).toHaveLength(4)
  })
})

describe('createTrendOption', () => {
  const data = [
    { day: '10-01', revenue: 1200, orders: 10 },
    { day: '10-02', revenue: '', orders: 12 },
    { day: '10-03', revenue: 30000, orders: null }
  ]

  it('draws one value axis with formatted ticks, end labels and no legend for one series', () => {
    const option = createTrendOption({
      data,
      dimension: 'day',
      series: [{ key: 'revenue', area: true }],
      metrics
    })
    const [series] = option.series as Array<Record<string, any>>

    expect(option.legend).toMatchObject({ show: false })
    expect(option.xAxis).toMatchObject({ data: ['10-01', '10-02', '10-03'], boundaryGap: false })
    expect(series).toMatchObject({
      name: '营收',
      type: 'line',
      data: [1200, null, 30000],
      areaStyle: { opacity: 0.1 },
      showSymbol: true
    })
    expect(call(series.endLabel.formatter, { value: 30000 })).toBe('¥3万')
    expect(call((option.yAxis as any).axisLabel.formatter, 20000)).toBe('¥2万')
    expect(option.dataZoom).toBeUndefined()
  })

  it('stacks bars with surface gaps, shows a legend and formats the tooltip', () => {
    const option = createTrendOption({
      data,
      dimension: 'day',
      series: [
        { key: 'orders', label: 'Orders <b>', type: 'bar', stack: 'all' },
        { key: 'revenue', type: 'bar' }
      ],
      metrics,
      zoomFrom: 2
    })
    const series = option.series as Array<Record<string, any>>

    expect(option.legend).toMatchObject({ show: true })
    expect(option.xAxis).toMatchObject({ boundaryGap: true })
    // Money allows fractions, so the mixed axis keeps fractional ticks.
    expect(option.yAxis).toMatchObject({ name: undefined, minInterval: undefined })
    expect(series[0].itemStyle).toEqual({ borderWidth: 2 })
    expect(series[1].itemStyle).toEqual({ borderRadius: [4, 4, 0, 0] })
    expect(series[0].endLabel).toBeUndefined()
    expect(option.dataZoom).toHaveLength(2)
    const tooltip = call((option.tooltip as any).formatter, [
      { axisValueLabel: '10-01', marker: '•', seriesIndex: 0, value: 10 },
      { axisValueLabel: '10-01', seriesIndex: 1, value: 1200 }
    ])
    expect(tooltip).toBe('10-01<br>•Orders &lt;b&gt;: 10单<br>营收: ¥1,200.00')
  })

  it('names the axis by the shared unit', () => {
    const option = createTrendOption({
      data,
      dimension: 'day',
      series: [{ key: 'orders' }],
      metrics
    })
    // Order counts are whole numbers: no 0.5 ticks that would round to repeated labels.
    expect(option.yAxis).toMatchObject({ name: '单', minInterval: 1 })
    expect(call((option.yAxis as any).axisLabel.formatter, 3000)).toBe('3,000')
    expect(call((option.yAxis as any).axisLabel.formatter, 30000)).toBe('3万')
    expect(call((option.tooltip as any).formatter, { seriesIndex: 0, value: 3 })).toBe(
      '<br>订单: 3单'
    )
  })
})

describe('createRankOption', () => {
  it('lists the top items largest first with values at the tips', () => {
    const option = createRankOption({
      data: [
        { name: '华东大区第一销售中心', value: 120 },
        { name: '华北', value: 90 },
        { name: '西南', value: 30 }
      ],
      metric: metrics.orders,
      topN: 2,
      othersLabel: '其他',
      maxLabelLength: 4
    })
    const [series] = option.series as Array<Record<string, any>>

    expect(option.yAxis).toMatchObject({
      inverse: true,
      data: ['华东大区第一销售中心', '华北', '其他']
    })
    expect(call((option.yAxis as any).axisLabel.formatter, '华东大区第一销售中心')).toBe(
      '华东大区…'
    )
    expect(series.itemStyle).toEqual({ borderRadius: [0, 4, 4, 0] })
    expect(call(series.label.formatter, { value: 120 })).toBe('120单')
    expect(call((option.tooltip as any).formatter, { name: '<x>', value: 3 })).toBe(
      '&lt;x&gt;: 3单'
    )
  })

  it('writes every label in the unit of the largest bar', () => {
    const option = createRankOption({
      data: [
        { name: '旗舰店', value: 9_139 },
        { name: '机场店', value: 5_478 },
        { name: '老城店', value: 4_000 },
        { name: '港口店', value: 3_500 }
      ],
      metric: metrics.revenue,
      topN: 1,
      othersLabel: '其他'
    })
    const [series] = option.series as Array<Record<string, any>>

    // "Others" sums to 12,978, so the 9,139 bar is written in 万 as well.
    expect(call(series.label.formatter, { value: 12_978 })).toBe('¥1.3万')
    expect(call(series.label.formatter, { value: 9_139 })).toBe('¥0.9万')
    // Tooltips keep the exact figure.
    expect(call((option.tooltip as any).formatter, { name: '旗舰店', value: 9_139 })).toBe(
      '旗舰店: ¥9,139.00'
    )
  })

  it('does not write a small bar as zero beside a large one', () => {
    const option = createRankOption({
      data: [
        { name: 'get', value: 48_210 },
        { name: 'set', value: 6_105 },
        { name: 'del', value: 320 },
        { name: 'eval', value: 0 }
      ],
      metric: metrics.orders
    })
    const [series] = option.series as Array<Record<string, any>>
    const label = (value: number) => call(series.label.formatter, { value })

    expect([48_210, 6_105, 320, 0].map(label)).toEqual(['4.8万单', '0.6万单', '320单', '0单'])
  })
})

describe('createPieOption', () => {
  const data = Array.from({ length: 8 }, (_, index) => ({ name: `c${index}`, value: index + 1 }))

  it('folds small slices and keeps labels in the legend and tooltip', () => {
    const option = createPieOption({
      data,
      maxSlices: 4,
      othersLabel: '其他',
      metric: metrics.orders
    })
    const [series] = option.series as Array<Record<string, any>>

    expect(series.data.map((item: { name: string }) => item.name)).toEqual([
      'c7',
      'c6',
      'c5',
      '其他'
    ])
    expect(series.radius).toEqual(['52%', '76%'])
    expect(series.label).toEqual({ show: false })
    expect(call((option.tooltip as any).formatter, { name: 'c7', value: 8, percent: 22.2 })).toBe(
      'c7: 8单 (22.2%)'
    )
  })

  it('keeps every slice without an others label and can draw a full pie', () => {
    const option = createPieOption({ data: data.slice(0, 1), donut: false })
    expect(option.legend).toMatchObject({ show: false })
    expect((option.series as any)[0].radius).toEqual(['0%', '76%'])
  })
})

describe('createSparklineOption and createGaugeOption', () => {
  it('draws a bare line', () => {
    const option = createSparklineOption({ data: [1, null, 3], area: false })
    expect(option.series).toEqual([
      { type: 'line', data: [1, null, 3], showSymbol: false, silent: true, areaStyle: undefined }
    ])
  })

  it('fills a meter to the value with the formatted value in the middle', () => {
    const percent = createGaugeOption({ value: 0.82, metric: metrics.refundRate, color: '#d03b3b' })
    const [series] = percent.series as Array<Record<string, any>>

    expect(series).toMatchObject({ min: 0, max: 1, itemStyle: { color: '#d03b3b' } })
    expect(series.data).toEqual([{ name: '退款率', value: 0.82 }])
    expect(call(series.detail.formatter, 0.82)).toBe('82.0%')
    const plain = (createGaugeOption({ value: undefined }).series as Array<Record<string, any>>)[0]
    expect(plain).toMatchObject({ max: 100, title: { show: false } })
    expect(plain.data[0].value).toBeNull()
  })
})

describe('chart tables', () => {
  it('turns a trend into rows with fully written values', () => {
    const table = trendTable(
      {
        data: [{ day: '10-01', revenue: 123456, orders: 3 }],
        dimension: 'day',
        series: [{ key: 'revenue' }, { key: 'orders', label: 'Orders' }],
        metrics
      },
      '日期'
    )
    expect(table.schema.map((field) => [field.prop, field.label])).toEqual([
      ['day', '日期'],
      ['revenue', '营收'],
      ['orders', 'Orders']
    ])
    const format = (table.schema[1].table as { format: (value: unknown) => string }).format
    expect(format(123456)).toBe('¥123,456.00')
    expect(table.rows).toEqual([{ day: '10-01', revenue: 123456, orders: 3 }])
  })

  it('lists ranked items in chart order', () => {
    const table = rankTable(
      [
        { name: 'a', value: 1 },
        { name: 'b', value: 3 },
        { name: 'c', value: 2 }
      ],
      { nameLabel: '区域', metric: metrics.orders, topN: 1, othersLabel: '其他' }
    )
    expect(table.schema[1].label).toBe('订单')
    expect(table.rows).toEqual([
      { name: 'b', value: 3 },
      { name: '其他', value: 3 }
    ])
    expect(rankTable([{ name: 'a', value: 1 }], { nameLabel: 'n' }).schema[1].label).toBe('')
  })
})
