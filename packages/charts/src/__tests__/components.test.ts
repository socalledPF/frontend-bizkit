import { defineComponent, h, nextTick, ref, type Component } from 'vue'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { init } from 'echarts/core'
import { defineMetrics, trendTable } from '@bizkit/charts-core'
import { chartColors, darkTokens, lightTokens } from '@bizkit/theme'
import {
  buttonProps,
  createBizKit,
  defineAdapter,
  proListProps,
  proTableProps,
  type BizKitOptions
} from '@bizkit/vue'
import {
  BizChart,
  BizChartPanel,
  BizMetricCard,
  BizRankChart,
  BizTrendChart,
  provideChartInit,
  provideChartTheme,
  registerCharts
} from '../index'
import { charts } from './fake-echarts'

const metrics = defineMetrics({
  revenue: { label: 'Revenue', format: 'money', prefix: '$' },
  refunds: {
    label: 'Refund rate',
    format: 'percent',
    positiveIsGood: false,
    thresholds: [{ from: 0.05, tone: 'danger', label: 'High' }]
  }
})

// Minimal adapter components: the panel only needs buttons and the table or list.
const Button = defineComponent({
  props: buttonProps,
  emits: ['click'],
  setup:
    (props, { emit, slots }) =>
    () =>
      h(
        'button',
        { disabled: props.loading, onClick: (e: MouseEvent) => emit('click', e) },
        slots.default?.()
      )
})
const ProTable = defineComponent({
  props: proTableProps,
  setup: (props) => () =>
    h('table', [
      h(
        'tr',
        props.schema.map((field) => h('th', field.label))
      ),
      ...props.table.list.map((row) =>
        h(
          'tr',
          props.schema.map((field) => h('td', String(row[field.prop])))
        )
      )
    ])
})
const ProList = defineComponent({
  props: proListProps,
  setup: (props) => () =>
    h(
      'ul',
      props.list.list.map((row) => h('li', String(row.day)))
    )
})

function kit(options: Partial<BizKitOptions> = {}, platform: 'pc' | 'mobile' = 'pc') {
  return createBizKit({
    adapter: defineAdapter({
      name: 'stub',
      contract: 5,
      platform,
      fields: {},
      feedback: { message: vi.fn(), confirm: vi.fn() },
      components: { Button, ProTable, ProList }
    }),
    locale: { locale: 'en-US' },
    ...options
  })
}

const flush = () => new Promise((resolve) => setTimeout(resolve))
const last = () => charts.at(-1)!

afterEach(() => {
  charts.splice(0)
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('BizChart', () => {
  it('draws the option with a theme from the tokens and works without a kit', async () => {
    const option = { series: [] }
    const wrapper = mount(BizChart, { props: { option, ariaLabel: 'Sales', height: 200 } })

    expect(last().theme.color).toEqual([...chartColors.light])
    expect(last().options).toEqual({ renderer: 'canvas' })
    expect(last().setOption).toHaveBeenCalledWith(
      { series: [], aria: { enabled: true, label: { description: 'Sales' } } },
      { notMerge: false }
    )
    expect(wrapper.attributes('style')).toContain('height: 200px')
    expect(wrapper.get('[role="img"]').attributes('aria-label')).toBe('Sales')

    const next = { series: [{ type: 'line' }], aria: { label: { general: { withTitle: 'x' } } } }
    await wrapper.setProps({ option: next, ariaLabel: undefined })
    expect(last().setOption).toHaveBeenLastCalledWith(next, { notMerge: false })
    await wrapper.setProps({ ariaLabel: 'Visits' })
    expect(last().setOption.mock.calls.at(-1)![0].aria).toEqual({
      enabled: true,
      label: { general: { withTitle: 'x' }, description: 'Visits' }
    })
    wrapper.unmount()
    expect(last().dispose).toHaveBeenCalled()
  })

  it('shows the first load, then dims instead of flashing on reloads', async () => {
    const wrapper = mount(BizChart, {
      props: { option: {}, loading: true, empty: true },
      global: { plugins: [kit()] }
    })
    expect(wrapper.text()).toBe('Loading...')
    expect(last().clear).toHaveBeenCalled()

    await wrapper.setProps({ loading: false })
    expect(wrapper.text()).toBe('No data')
    await wrapper.setProps({ empty: false, loading: true })
    expect(wrapper.text()).toBe('')
    expect(wrapper.classes()).toContain('bk-chart--busy')

    await wrapper.setProps({ loading: false, error: new Error('500') })
    expect(wrapper.get('[role="alert"]').text()).toBe('Failed to load the chart')
    await wrapper.setProps({ error: 'Quota exceeded' })
    expect(wrapper.text()).toBe('Quota exceeded')
  })

  it('follows the kit theme, a local override and theme switches', async () => {
    mount(BizChart, { props: { option: {} }, global: { plugins: [kit({ theme: darkTokens })] } })
    expect(last().theme.color).toEqual([...chartColors.dark])

    const tokens = ref(lightTokens)
    const host = mount(
      defineComponent({
        setup() {
          provideChartTheme(tokens)
          return () => h(BizChart, { option: {}, renderer: 'svg' })
        }
      })
    )
    const first = last()
    expect(first.options).toEqual({ renderer: 'svg' })
    tokens.value = darkTokens
    await nextTick()
    expect(first.dispose).toHaveBeenCalled()
    expect(last()).not.toBe(first)
    expect(last().theme.tooltip.backgroundColor).toBe(darkTokens.colorBgContainer)
    host.unmount()
  })

  it('takes init options from its container and recreates the chart when they change', async () => {
    const ratio = ref(2)
    mount(
      defineComponent({
        setup() {
          provideChartInit(() => ({ devicePixelRatio: ratio.value }))
          return () => h(BizChart, { option: {} })
        }
      })
    )
    const first = last()
    expect(first.options).toEqual({ renderer: 'canvas', devicePixelRatio: 2 })
    ratio.value = 3
    await nextTick()
    expect(first.dispose).toHaveBeenCalled()
    expect(last().options).toEqual({ renderer: 'canvas', devicePixelRatio: 3 })
  })

  it('re-emits clicks, exposes a PNG on the surface color and lets apps register modules', () => {
    const wrapper = mount(BizChart, { props: { option: {} } })
    last().emit('click', { name: 'Mon' })
    expect(wrapper.emitted('click')).toEqual([[{ name: 'Mon' }]])
    expect(wrapper.emitted('ready')).toHaveLength(1)
    expect((wrapper.vm as unknown as { toDataURL(): string }).toDataURL()).toContain('data:image')
    expect(last().getDataURL).toHaveBeenCalledWith({
      type: 'png',
      pixelRatio: 2,
      backgroundColor: lightTokens.colorBgContainer
    })
    expect(() => registerCharts()).not.toThrow()
    expect(init).toHaveBeenCalled()
  })
})

describe('BizChart observers', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('waits until the chart is visible, then follows its size', async () => {
    let reveal!: IntersectionObserverCallback
    let resized!: ResizeObserverCallback
    const disconnect = vi.fn()
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: IntersectionObserverCallback) {
          reveal = callback
        }
        observe() {}
        disconnect = disconnect
      }
    )
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: ResizeObserverCallback) {
          resized = callback
        }
        observe() {}
        disconnect = disconnect
      }
    )
    const wrapper = mount(BizChart, { props: { option: {} } })
    expect(charts).toHaveLength(0)

    reveal([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver)
    expect(charts).toHaveLength(0)
    reveal([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)
    expect(charts).toHaveLength(1)

    resized([], {} as ResizeObserver)
    await new Promise(requestAnimationFrame)
    expect(last().resize).toHaveBeenCalled()
    wrapper.unmount()
    expect(disconnect).toHaveBeenCalledTimes(3)
  })
})

describe('BizMetricCard', () => {
  it('formats the value, the change and the progress toward the target', () => {
    const wrapper = mount(BizMetricCard, {
      props: {
        metric: metrics.revenue,
        value: 1250,
        previous: 1000,
        period: 'vs last week',
        target: 2500,
        trend: [1, 2, 3]
      },
      global: { plugins: [kit()] }
    })

    expect(wrapper.get('h3').text()).toBe('Revenue')
    expect(wrapper.get('.bk-metric__value').text()).toBe('$1,250.00')
    expect(wrapper.find('.bk-metric__unit').exists()).toBe(false)
    const change = wrapper.get('.bk-metric__change')
    expect(change.classes()).toContain('is-success')
    expect(change.text()).toBe('up +25.0%')
    expect(wrapper.get('.bk-metric__delta .bk-metric__period').text()).toBe('vs last week')
    const progress = wrapper.get('[role="progressbar"]')
    expect(progress.attributes()).toMatchObject({
      'aria-label': 'Revenue Completion',
      'aria-valuenow': '50'
    })
    expect(wrapper.findAll('.bk-metric__goal span').map((span) => span.text())).toEqual([
      'Target $2,500.00',
      '50%'
    ])
    expect(last().setOption).toHaveBeenCalled()
  })

  it('treats a rise as bad news when the metric says so and shows its status', () => {
    const wrapper = mount(BizMetricCard, {
      props: { metric: metrics.refunds, label: 'Refunds', value: 0.08, rate: 0.6 },
      global: { plugins: [kit()] }
    })

    expect(wrapper.get('h3').text()).toBe('Refunds')
    expect(wrapper.get('.bk-metric__status').text()).toBe('High')
    expect(wrapper.get('.bk-metric__status').classes()).toContain('is-danger')
    // The unit is split off the figure so it can be set smaller.
    expect(wrapper.get('.bk-metric__value').text()).toBe('8.0%')
    expect(wrapper.get('.bk-metric__unit').text()).toBe('%')
    expect(wrapper.get('.bk-metric__change').classes()).toContain('is-danger')
    expect(wrapper.find('[role="progressbar"]').exists()).toBe(false)
    expect(charts).toHaveLength(0)
  })

  it('reports failures and marks reloads as busy', () => {
    const failed = mount(BizMetricCard, {
      props: { metric: metrics.revenue, error: new Error('x') }
    })
    expect(failed.get('[role="alert"]').text()).toBe('图表加载失败')
    expect(failed.find('.bk-metric__delta').exists()).toBe(false)

    const busy = mount(BizMetricCard, { props: { metric: metrics.revenue, loading: true } })
    expect(busy.attributes('aria-busy')).toBe('true')
    expect(busy.get('.bk-metric__value').text()).toBe('-')
  })
})

describe('BizTrendChart and BizRankChart', () => {
  it('builds the trend option in the kit locale and reports empty data', async () => {
    const wrapper = mount(BizTrendChart, {
      props: {
        data: [{ day: 'Mon', revenue: 12000 }],
        dimension: 'day',
        series: [{ key: 'revenue' }],
        metrics
      },
      global: { plugins: [kit()] }
    })
    const [option, opts] = last().setOption.mock.calls[0]
    expect(opts).toEqual({ notMerge: true })
    expect(option.series[0]).toMatchObject({ name: 'Revenue', data: [12000] })
    expect(option.series[0].endLabel.formatter({ value: 12000 })).toBe('$12K')

    await wrapper.setProps({ data: [] })
    expect(wrapper.text()).toBe('No data')
  })

  it('sizes the rank chart to its bars and folds the rest into Others', () => {
    const data = Array.from({ length: 5 }, (_, index) => ({ name: `r${index}`, value: index }))
    const wrapper = mount(BizRankChart, {
      props: { data, topN: 3 },
      global: { plugins: [kit()] }
    })
    expect(wrapper.attributes('style')).toContain('height: 144px')
    expect(last().setOption.mock.calls[0][0].yAxis.data).toEqual(['r4', 'r3', 'r2', 'Others'])

    const plain = mount(BizRankChart, { props: { data: [], others: false, height: 90 } })
    expect(plain.attributes('style')).toContain('height: 90px')
    expect(plain.text()).toBe('暂无数据')
  })
})

describe('BizChartPanel', () => {
  const data = [
    { day: 'Mon', revenue: 1200 },
    { day: 'Tue', revenue: 1500 }
  ]
  const table = trendTable({ data, dimension: 'day', series: [{ key: 'revenue' }], metrics }, 'Day')

  function mountPanel(props: Record<string, unknown> = {}, platform: 'pc' | 'mobile' = 'pc') {
    return mount(BizChartPanel as Component, {
      props: { title: 'Revenue trend', table, ...props },
      slots: { default: () => h(BizChart, { option: {} }) },
      attachTo: document.body,
      global: { plugins: [kit({}, platform)] }
    })
  }
  // Text buttons are named by their text, icon buttons by aria-label.
  const button = (wrapper: ReturnType<typeof mountPanel>, name: string) =>
    wrapper
      .findAll('button')
      .find((item) => (item.text() || item.attributes('aria-label')) === name)

  it('switches to the table twin built by the adapter and back', async () => {
    const wrapper = mountPanel()
    expect(wrapper.get('section').attributes('aria-labelledby')).toBe(
      wrapper.get('h3').attributes('id')
    )

    expect(button(wrapper, 'Chart')!.attributes('aria-pressed')).toBe('true')
    await button(wrapper, 'Table')!.trigger('click')
    await flush()
    expect(button(wrapper, 'Table')!.attributes('aria-pressed')).toBe('true')
    expect(wrapper.findAll('th').map((th) => th.text())).toEqual(['Day', 'Revenue'])
    expect(wrapper.findAll('td').map((td) => td.text())).toEqual(['Mon', '1200', 'Tue', '1500'])
    expect(button(wrapper, 'Download image')).toBeUndefined()
    expect(wrapper.emitted('update:view')).toEqual([['table']])

    await wrapper.setProps({ table: { ...table, rows: data.slice(0, 1) } })
    await flush()
    expect(wrapper.findAll('td')).toHaveLength(2)
    await button(wrapper, 'Chart')!.trigger('click')
    expect(wrapper.find('table').exists()).toBe(false)
  })

  it('uses the card list on mobile', async () => {
    const wrapper = mountPanel({ view: 'table' }, 'mobile')
    await flush()
    expect(wrapper.findAll('li').map((li) => li.text())).toEqual(['Mon', 'Tue'])
  })

  it('downloads the chart, refreshes and shows when data was loaded', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const updatedAt = new Date(2026, 9, 17, 9, 5, 7)
    const wrapper = mountPanel({
      refreshable: true,
      loading: true,
      updatedAt,
      description: 'Daily'
    })

    expect(wrapper.text()).toContain('Updated 09:05:07')
    expect(wrapper.text()).toContain('Daily')
    expect(button(wrapper, 'Refresh')!.attributes('disabled')).toBeDefined()
    await wrapper.setProps({ loading: false })
    await button(wrapper, 'Refresh')!.trigger('click')
    expect(wrapper.emitted('refresh')).toHaveLength(1)

    await button(wrapper, 'Download image')!.trigger('click')
    const anchor = click.mock.contexts[0] as HTMLAnchorElement
    expect(anchor.download).toBe('Revenue trend.png')
    expect(anchor.href).toBe('data:image/png;base64,AAAA')
  })

  it('toggles full screen where the browser allows it', async () => {
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true })
    let fullscreenElement: Element | null = null
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => fullscreenElement
    })
    const exit = vi.fn(async () => {
      fullscreenElement = null
      document.dispatchEvent(new Event('fullscreenchange'))
    })
    Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exit })
    Element.prototype.requestFullscreen = vi.fn(async function (this: Element) {
      fullscreenElement = this
      document.dispatchEvent(new Event('fullscreenchange'))
    })

    const wrapper = mountPanel({ downloadable: false })
    await nextTick()
    await button(wrapper, 'Full screen')!.trigger('click')
    await flush()
    expect(button(wrapper, 'Exit full screen')).toBeDefined()
    await button(wrapper, 'Exit full screen')!.trigger('click')
    await flush()
    expect(exit).toHaveBeenCalled()
    expect(button(wrapper, 'Full screen')).toBeDefined()
    wrapper.unmount()
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: undefined })
  })
})
