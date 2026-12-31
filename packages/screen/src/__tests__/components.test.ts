import { defineComponent, h, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerMap } from 'echarts/core'
import { HsChart } from '@hotshoe/charts'
import { defineMetrics } from '@hotshoe/charts-core'
import { chartColors, screenTokens } from '@hotshoe/theme'
import {
  HsCarousel,
  HsClock,
  HsCountUp,
  HsGauge,
  HsGeoMap,
  HsRealtimeBadge,
  HsScreen,
  HsScreenHeader,
  HsScreenLayout,
  HsScreenPanel,
  HsScrollBoard,
  setGeoJsonLoader
} from '../index'
import { charts } from './fake-echarts'

const metrics = defineMetrics({
  orders: { label: '订单量', unit: '单' },
  load: {
    label: '负载',
    format: 'percent',
    thresholds: [
      { from: 0, tone: 'success' },
      { from: 0.9, tone: 'danger', label: '过载' }
    ]
  }
})
const last = () => charts.at(-1)!

function reduceMotion(reduce: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: () => ({ matches: reduce })
  })
}

afterEach(() => {
  charts.splice(0)
  vi.useRealTimers()
  vi.restoreAllMocks()
  reduceMotion(false)
  document.body.innerHTML = ''
})

describe('HsScreen', () => {
  function measure(width: number, height: number) {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(width)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(height)
  }

  it('scales the design canvas, themes its charts and sharpens them on large screens', async () => {
    measure(3840, 2160)
    const wrapper = mount(HsScreen, { slots: { default: () => h(HsChart, { option: {} }) } })
    await nextTick()
    const stage = wrapper.get('.hs-screen__stage')

    expect(stage.attributes('data-scale')).toBe('2.0000')
    expect(stage.attributes('style')).toContain('width: 1920px')
    expect(stage.attributes('style')).toContain('translate(0px, 0px) scale(2, 2)')
    expect(wrapper.attributes('style')).toContain(`--hs-color-bg-page: ${screenTokens.colorBgPage}`)
    expect(wrapper.attributes('style')).toContain('overflow-y: hidden')
    expect(last().options).toEqual({ renderer: 'canvas', devicePixelRatio: 2 })
    expect(last().theme.color).toEqual([...chartColors.dark])
  })

  it('lets one axis scroll in width mode and exposes the layout to its slot', async () => {
    measure(960, 400)
    let scale = 0
    const wrapper = mount(HsScreen, {
      props: { mode: 'width', width: 1920, height: 1080 },
      slots: {
        default: (props: { layout: { scaleX: number } }) => {
          scale = props.layout.scaleX
          return 'content'
        }
      }
    })
    await nextTick()

    expect(scale).toBe(0.5)
    expect(wrapper.attributes('style')).toContain('overflow-y: auto')
    expect(wrapper.get('.hs-screen__spacer').attributes('style')).toBe(
      'width: 960px; height: 540px;'
    )
  })

  it('toggles full screen on its own element', async () => {
    let element: Element | null = null
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => element })
    Object.defineProperty(document, 'exitFullscreen', {
      configurable: true,
      value: vi.fn(async () => {
        element = null
        document.dispatchEvent(new Event('fullscreenchange'))
      })
    })
    Element.prototype.requestFullscreen = vi.fn(async function (this: Element) {
      element = this
      document.dispatchEvent(new Event('fullscreenchange'))
    })
    let fullscreen = false
    const wrapper = mount(HsScreen, {
      slots: {
        default: (props: { fullscreen: boolean }) => {
          fullscreen = props.fullscreen
          return 'x'
        }
      }
    })
    const screen = wrapper.vm as unknown as { toggleFullscreen(): void }

    screen.toggleFullscreen()
    await nextTick()
    await nextTick()
    expect(fullscreen).toBe(true)
    screen.toggleFullscreen()
    await nextTick()
    await nextTick()
    expect(fullscreen).toBe(false)
    wrapper.unmount()
  })
})

describe('HsScreenHeader', () => {
  function measure(width: number, height: number) {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(width)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(height)
  }

  it('frames the title plate from its measured size, keeping the shoulder slope', async () => {
    measure(1872, 88)
    const wrapper = mount(HsScreenHeader, {
      props: { title: '监控中心' },
      slots: { left: () => 'note', right: () => h('button', 'Full screen') }
    })
    await nextTick()

    expect(wrapper.get('h1').text()).toBe('监控中心')
    expect(wrapper.get('.is-left').text()).toBe('note')
    expect(wrapper.get('.is-right button').text()).toBe('Full screen')
    expect(wrapper.attributes('style')).toContain('--hs-title-width: 640px')
    expect(wrapper.attributes('style')).toContain('--hs-wing: 70px')
    const svg = wrapper.get('svg')
    expect(svg.attributes()).toMatchObject({ 'aria-hidden': 'true', viewBox: '0 0 1872 88' })
    expect(wrapper.get('.hs-screen-header__outline').attributes('d')).toBe(
      'M 1 58 V 70 H 616 L 644 86 H 1228 L 1256 70 H 1871 V 58'
    )
    expect(wrapper.get('.hs-screen-header__accent').attributes()).toMatchObject({
      x: '840',
      y: '84',
      width: '192'
    })
    const chevrons = wrapper.findAll('.hs-screen-header__chevron')
    expect(chevrons).toHaveLength(6)
    expect(chevrons[0].attributes('d')).toBe('M 588 61 h -12 l 6 6 h 12 Z')
    expect(chevrons[1].attributes('d')).toBe('M 1284 61 h 12 l -6 6 h -12 Z')
    expect(chevrons.map((chevron) => chevron.attributes('style'))).toContain('opacity: 0.4;')
  })

  it('keeps a minimum plate on narrow headers and waits for a size before drawing', async () => {
    measure(300, 60)
    const narrow = mount(HsScreenHeader, {
      props: { title: 'x', titleWidth: 400 },
      slots: { title: () => h('img', { alt: 'Logo' }) }
    })
    await nextTick()
    expect(narrow.get('.hs-screen-header__outline').attributes('d')).toContain('H 70 L 90 58')
    expect(narrow.find('h1 img').exists()).toBe(true)

    measure(0, 0)
    const hidden = mount(HsScreenHeader, { props: { title: 'x' } })
    await nextTick()
    expect(hidden.find('svg').exists()).toBe(false)
  })
})

describe('HsScreenLayout and HsScreenPanel', () => {
  it('places the slots in named grid areas, adding rows only for used slots', () => {
    const wrapper = mount(HsScreenLayout, {
      props: { columns: '1fr 1fr 1fr', gap: 8 },
      slots: { header: () => 'Title', left: () => 'L', center: () => 'C', right: () => 'R' }
    })
    const style = wrapper.attributes('style')

    expect(style).toContain('grid-template-columns: 1fr 1fr 1fr')
    expect(style).toContain('grid-template-rows: 96px minmax(0, 1fr)')
    expect(style).toContain('grid-template-areas: "header header header" "left center right"')
    expect(wrapper.get('header').text()).toBe('Title')
    expect(wrapper.find('footer').exists()).toBe(false)

    const full = mount(HsScreenLayout, { slots: { footer: () => 'F' } })
    expect(full.attributes('style')).toContain('"left center right" "footer footer footer"')

    const strip = mount(HsScreenLayout, {
      props: { top: '128px' },
      slots: { header: () => 'Title', top: () => 'KPI' }
    })
    expect(strip.attributes('style')).toContain('grid-template-rows: 96px 128px minmax(0, 1fr)')
    expect(strip.attributes('style')).toContain('"header header header" "top top top"')
    expect(strip.get('[style*="grid-area: top"]').text()).toBe('KPI')
  })

  it('cuts the corners of a notch frame from the measured size', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300)
    const notch = mount(HsScreenPanel, { props: { title: '负载', variant: 'notch' } })
    await nextTick()

    expect(notch.get('svg').attributes('aria-hidden')).toBe('true')
    expect(notch.get('.hs-screen-panel__outline').attributes('d')).toBe(
      'M 12 0.5 H 388 L 399.5 12 V 288 L 388 299.5 H 12 L 0.5 288 V 12 Z'
    )
    const accents = notch.findAll('.hs-screen-panel__accent')
    expect(accents).toHaveLength(4)
    expect(accents[0].attributes('d')).toBe('M 1 36 V 12 L 12 1 H 36')
    expect(notch.find('.hs-screen-panel__corner').exists()).toBe(false)
  })

  it('sets the title on a plate in the top edge for the tab frame', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(320)
    const tab = mount(HsScreenPanel, {
      props: { title: '分布', variant: 'tab' },
      slots: { extra: () => 'hint' }
    })
    await nextTick()

    // The plate grows with the title but stays inside the panel.
    expect(tab.get('path[fill^="url(#"]').attributes('d')).toBe('M 20 0 H 580 L 564 34 H 36 Z')
    expect(tab.findAll('.hs-screen-panel__accent').map((accent) => accent.attributes('d'))).toEqual(
      ['M 36 34 H 564', 'M -14 1 H 14', 'M 586 1 H 614']
    )
    expect(tab.get('.hs-screen-panel__extra').text()).toBe('hint')
  })

  it('uses CSS frames for bar, glow and double, with corner brackets where they belong', () => {
    const variants = ['corner', 'line', 'plain', 'bar', 'glow', 'double'] as const
    const corners = variants.map(
      (variant) =>
        mount(HsScreenPanel, { props: { variant } }).findAll('.hs-screen-panel__corner').length
    )
    expect(corners).toEqual([4, 0, 0, 0, 4, 4])
    expect(
      mount(HsScreenPanel, { props: { variant: 'bar' } })
        .find('svg')
        .exists()
    ).toBe(false)
    expect(mount(HsScreenPanel, { props: { variant: 'glow' } }).classes()).toContain(
      'hs-screen-panel--glow'
    )
  })

  it('names the panel by its title and draws the chosen frame', () => {
    const corner = mount(HsScreenPanel, {
      props: { title: '实时订单', grow: 2 },
      slots: { default: () => 'body', extra: () => 'more' }
    })
    expect(corner.attributes('aria-labelledby')).toBe(corner.get('h2').attributes('id'))
    expect(corner.findAll('.hs-screen-panel__corner')).toHaveLength(4)
    expect(corner.attributes('style')).toContain('flex-grow: 2')
    expect(corner.text()).toContain('more')

    const line = mount(HsScreenPanel, { props: { variant: 'line' } })
    expect(line.find('.hs-screen-panel__corner').exists()).toBe(false)
    expect(line.find('header').exists()).toBe(false)
    expect(line.attributes('aria-labelledby')).toBeUndefined()
  })
})

describe('HsCountUp', () => {
  it('counts toward each new value while assistive technology reads the final one', async () => {
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date']
    })
    const wrapper = mount(HsCountUp, { props: { value: 1000, metric: metrics.orders } })
    const shown = () => wrapper.get('[aria-hidden="true"]').text()

    expect(wrapper.get('.hs-visually-hidden').text()).toBe('1,000单')
    vi.advanceTimersByTime(600)
    await nextTick()
    expect(Number(shown().replace(/\D/g, ''))).toBeGreaterThan(500)
    expect(Number(shown().replace(/\D/g, ''))).toBeLessThan(1000)
    vi.advanceTimersByTime(700)
    await nextTick()
    expect(shown()).toBe('1,000单')
    expect(wrapper.get('.hs-count-up__unit').text()).toBe('单')

    await wrapper.setProps({ value: 1200, tiles: true })
    vi.advanceTimersByTime(1300)
    await nextTick()
    expect(wrapper.findAll('.hs-count-up__tile').map((tile) => tile.text())).toEqual([
      '1',
      '2',
      '0',
      '0'
    ])
    expect(wrapper.findAll('.hs-count-up__mark').map((mark) => mark.text())).toEqual([',', '单'])

    await wrapper.setProps({ value: null })
    expect(shown()).toBe('-')
  })

  it('jumps straight to the value when the viewer prefers reduced motion', () => {
    reduceMotion(true)
    const wrapper = mount(HsCountUp, { props: { value: 42 } })
    expect(wrapper.get('[aria-hidden="true"]').text()).toBe('42')
  })
})

describe('HsScrollBoard', () => {
  const rows = Array.from({ length: 8 }, (_, index) => ({
    id: `n${index}`,
    name: `站点${index}`,
    orders: index * 1000
  }))
  const columns = [
    { key: 'name', label: '站点' },
    { key: 'orders', label: '订单', metric: metrics.orders, width: '120px' }
  ]
  const indexes = (wrapper: ReturnType<typeof mount>) =>
    wrapper.findAll('[role="row"][data-index]').map((row) => Number(row.attributes('data-index')))

  it('renders only the visible window and steps through the rows, pausing on hover', async () => {
    vi.useFakeTimers()
    const wrapper = mount(HsScrollBoard, {
      props: { columns, rows, rowKey: 'id', visibleRows: 3, interval: 1000, rank: true }
    })

    expect(indexes(wrapper)).toEqual([0, 1, 2, 3])
    expect(wrapper.attributes('style')).toContain('--hs-columns: 64px 1fr 120px')
    expect(wrapper.findAll('[role="columnheader"]').map((cell) => cell.text())).toEqual([
      '排名',
      '站点',
      '订单'
    ])
    expect(wrapper.findAll('.hs-scroll-board__rank.is-top')).toHaveLength(3)
    const cells = wrapper.findAll('[role="row"][data-index="2"] [role="cell"]')
    expect(cells.at(-1)!.text()).toBe('2,000单')
    expect(cells.at(-1)!.attributes('style')).toContain('text-align: right')

    await vi.advanceTimersByTimeAsync(1000)
    expect(wrapper.get('.hs-scroll-board__track').classes()).toContain('is-sliding')
    await vi.advanceTimersByTimeAsync(480)
    expect(indexes(wrapper)).toEqual([1, 2, 3, 4])

    await wrapper.trigger('mouseenter')
    await vi.advanceTimersByTimeAsync(3000)
    expect(indexes(wrapper)).toEqual([1, 2, 3, 4])
    await wrapper.trigger('mouseleave')
    await vi.advanceTimersByTimeAsync(1480)
    expect(indexes(wrapper)).toEqual([2, 3, 4, 5])

    await wrapper.setProps({ rows: rows.slice(0, 2) })
    expect(indexes(wrapper)).toEqual([0, 1])
    wrapper.unmount()
  })

  it('lets a slot render the cells of a column', () => {
    const wrapper = mount(HsScrollBoard, {
      props: { columns, rows: rows.slice(0, 2) },
      slots: {
        'cell-orders': ({ row, text }: { row: Record<string, unknown>; text: string }) =>
          h('mark', `${String(row.id)}:${text}`)
      }
    })
    expect(wrapper.findAll('mark').map((mark) => mark.text())).toEqual(['n0:0单', 'n1:1,000单'])
  })

  it('steps without sliding under reduced motion and wraps around', async () => {
    vi.useFakeTimers()
    reduceMotion(true)
    const wrapper = mount(HsScrollBoard, {
      props: { columns, rows: rows.slice(0, 3), visibleRows: 2, interval: 500 }
    })
    await vi.advanceTimersByTimeAsync(1500)
    expect(indexes(wrapper)).toEqual([0, 1, 2])
    expect(wrapper.find('.is-sliding').exists()).toBe(false)
    expect(wrapper.findAll('[role="row"][data-index="0"] [role="cell"]')[0].text()).toBe('站点0')
  })
})

describe('HsCarousel', () => {
  it('rotates its children, switches from the dots and pauses on hover', async () => {
    vi.useFakeTimers()
    reduceMotion(true)
    const wrapper = mount(HsCarousel, {
      props: { interval: 1000, label: '排行' },
      slots: { default: () => ['A', 'B', 'C'].map((name) => h('p', name)) }
    })
    const shown = () => wrapper.get('.hs-carousel__item').text()

    expect(wrapper.attributes('aria-label')).toBe('排行')
    expect(shown()).toBe('A')
    await vi.advanceTimersByTimeAsync(1000)
    expect(shown()).toBe('B')
    const dots = wrapper.findAll('.hs-carousel__dot')
    expect(dots.map((dot) => dot.attributes('aria-label'))).toEqual([
      '第 1 页',
      '第 2 页',
      '第 3 页'
    ])
    expect(dots[1].attributes('aria-current')).toBe('true')

    await dots[2].trigger('click')
    expect(shown()).toBe('C')
    await wrapper.trigger('mouseenter')
    await vi.advanceTimersByTimeAsync(3000)
    expect(shown()).toBe('C')
    await wrapper.trigger('mouseleave')
    await vi.advanceTimersByTimeAsync(1000)
    expect(shown()).toBe('A')
    wrapper.unmount()
  })

  it('shows a single child without dots', () => {
    const wrapper = mount(HsCarousel, { slots: { default: () => h('p', 'only') } })
    expect(wrapper.find('.hs-carousel__dots').exists()).toBe(false)
    expect(wrapper.text()).toBe('only')
  })
})

describe('HsClock and HsRealtimeBadge', () => {
  it('ticks on the second with the weekday in the locale', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 9, 17, 9, 30, 15, 400))
    const wrapper = mount(HsClock)
    await nextTick()

    expect(wrapper.text()).toBe('2026-10-17 09:30:15星期六')
    expect(wrapper.get('time').attributes('datetime')).toBe(
      new Date(2026, 9, 17, 9, 30, 15, 400).toISOString()
    )
    await vi.advanceTimersByTimeAsync(600)
    expect(wrapper.text()).toContain('09:30:16')

    const plain = mount(HsClock, { props: { format: 'HH:mm', week: false } })
    await nextTick()
    expect(plain.text()).toBe('09:30')
  })

  it('names the connection state and when data last arrived', () => {
    const badge = (props: InstanceType<typeof HsRealtimeBadge>['$props']) =>
      mount(HsRealtimeBadge, { props })
    const live = badge({ status: 'open', updatedAt: new Date(2026, 9, 17, 9, 5, 0).getTime() })

    expect(live.classes()).toContain('is-success')
    expect(live.get('[role="status"]').text()).toBe('实时')
    expect(live.text()).toContain('更新于 09:05:00')
    expect(badge({ status: 'open', stale: true }).text()).toBe('数据延迟')
    expect(badge({ status: 'reconnecting' }).classes()).toContain('is-warning')
    expect(badge({ status: 'closed' }).classes()).toContain('is-danger')
  })
})

describe('HsGauge', () => {
  it('fills with the status color, with the status written beside it', () => {
    const wrapper = mount(HsGauge, {
      props: { value: 0.95, metric: metrics.load }
    })
    const [series] = last().setOption.mock.calls[0][0].series

    expect(series).toMatchObject({ max: 1, itemStyle: { color: '#dc2626' } })
    expect(wrapper.get('.hs-gauge__status').text()).toBe('过载')
    expect(wrapper.get('[role="img"]').attributes('aria-label')).toBe('负载')

    const calm = mount(HsGauge, { props: { value: 30, ariaLabel: 'CPU' } })
    expect(last().setOption.mock.calls[0][0].series[0].itemStyle.color).toBe('#2563eb')
    expect(calm.find('.hs-gauge__status').exists()).toBe(false)
  })
})

describe('HsScrollBoard without rows', () => {
  it('carries on after its rows disappear during a slide', async () => {
    vi.useFakeTimers()
    const rows = Array.from({ length: 8 }, (_, index) => ({ name: `站点${index}` }))
    const wrapper = mount(HsScrollBoard, {
      props: { columns: [{ key: 'name', label: '站点' }], rows, visibleRows: 3, interval: 1000 }
    })
    const names = () => wrapper.findAll('[data-index]').map((row) => row.text())

    await vi.advanceTimersByTimeAsync(1000)
    await wrapper.setProps({ rows: [] })
    await vi.advanceTimersByTimeAsync(480)
    expect(names()).toEqual([])

    await wrapper.setProps({ rows })
    expect(names()).toEqual(['站点0', '站点1', '站点2', '站点3'])
    wrapper.unmount()
  })
})

describe('HsGeoMap', () => {
  const feature = (name: string) => ({
    type: 'FeatureCollection',
    features: [{ properties: { name } }]
  })
  const flush = () => new Promise((resolve) => setTimeout(resolve))

  it('loads the map once, colors regions by value and drills into a region and back', async () => {
    const loader = vi.fn(async (name: string) => (name === '园区' ? undefined : feature(name)))
    const Host = defineComponent({
      data: () => ({ map: '全国' }),
      render() {
        return h(HsGeoMap, {
          map: this.map,
          'onUpdate:map': (value: string) => (this.map = value),
          data: [
            { name: '华东', value: 120 },
            { name: '华北', value: 80 }
          ],
          metric: metrics.orders,
          loader,
          drillDown: true,
          ariaLabel: '订单分布'
        })
      }
    })
    const wrapper = mount(Host)
    await flush()

    expect(registerMap).toHaveBeenCalledWith('全国', feature('全国'))
    const option = last().setOption.mock.calls.at(-1)![0]
    expect(option.series[0]).toMatchObject({
      type: 'map',
      map: '全国',
      data: [
        { name: '华东', value: 120 },
        { name: '华北', value: 80 }
      ]
    })
    expect(option.visualMap).toMatchObject({ min: 0, max: 120 })
    expect(option.tooltip.formatter({ name: '<华东>', value: 120 })).toBe('&#60;华东&#62;: 120单')
    expect(option.visualMap.text).toEqual(['120单', '0单'])

    last().emit('click', { name: '华东' })
    await flush()
    expect((wrapper.vm as unknown as { map: string }).map).toBe('华东')
    expect(wrapper.findComponent(HsGeoMap).emitted('drill')).toEqual([['华东']])
    expect(wrapper.text()).toContain('全国 / 华东')

    last().emit('click', { name: '园区' })
    await flush()
    expect((wrapper.vm as unknown as { map: string }).map).toBe('华东')

    await wrapper.get('.hs-screen-button').trigger('click')
    await flush()
    expect((wrapper.vm as unknown as { map: string }).map).toBe('全国')
    expect(wrapper.find('.hs-screen-button').exists()).toBe(false)
    expect(loader.mock.calls.filter(([name]) => name === '全国')).toHaveLength(1)
  })

  it('labels the regions and pulses points over them, which do not drill', async () => {
    const loader = vi.fn(async (name: string) => feature(name))
    const Host = defineComponent({
      data: () => ({ map: '全国' }),
      render() {
        return h(HsGeoMap, {
          map: this.map,
          'onUpdate:map': (value: string) => (this.map = value),
          data: [{ name: '华东', value: 120 }],
          metric: metrics.orders,
          loader,
          drillDown: true,
          labels: true,
          points: [{ name: '旗舰店', coord: [120.1, 30.2] }]
        })
      }
    })
    const wrapper = mount(Host)
    await flush()

    const option = last().setOption.mock.calls.at(-1)![0]
    expect(option.geo).toMatchObject({ map: '全国', silent: true })
    expect(option.visualMap).toMatchObject({ orient: 'horizontal', seriesIndex: 0 })
    expect(option.series[0].label.formatter({ name: '华{东}', value: 120 })).toBe(
      '{name|华东}\n{value|120单}'
    )
    expect(option.series[0].label.formatter({ name: '西区', value: Number.NaN })).toBe(
      '{name|西区}'
    )
    expect(option.series[1]).toMatchObject({
      type: 'effectScatter',
      coordinateSystem: 'geo',
      data: [{ name: '旗舰店', value: [120.1, 30.2] }]
    })

    last().emit('click', { name: '旗舰店', seriesType: 'effectScatter' })
    await flush()
    expect((wrapper.vm as unknown as { map: string }).map).toBe('全国')
    expect(loader).not.toHaveBeenCalledWith('旗舰店')

    // Under reduced motion the points hold still.
    reduceMotion(true)
    mount(HsGeoMap, {
      props: { map: '全国', data: [], loader, points: [{ name: '旗舰店', coord: [0, 0] }] }
    })
    await flush()
    expect(last().setOption.mock.calls.at(-1)![0].series[1].type).toBe('scatter')
  })

  it('asks again for a map that had no data or failed the last time', async () => {
    // A loader may resolve to nothing for any response that is not ok, e.g. during a restart.
    const answers = [undefined, new Error('502'), feature('华南')]
    const loader = vi.fn(async () => {
      const answer = answers.shift()
      if (answer instanceof Error) throw answer
      return answer
    })
    const show = async () => {
      const wrapper = mount(HsGeoMap, { props: { map: '华南', data: [], loader } })
      await flush()
      const failed = wrapper.find('[role="alert"]').exists()
      wrapper.unmount()
      return failed
    }

    expect([await show(), await show(), await show(), await show()]).toEqual([
      true,
      true,
      false,
      false
    ])
    expect(loader).toHaveBeenCalledTimes(3)
  })

  it('reports a map that cannot be loaded, and uses the shared loader by default', async () => {
    setGeoJsonLoader(async () => {
      throw new Error('404')
    })
    const failed = mount(HsGeoMap, { props: { map: '缺失', data: [] } })
    await flush()
    expect(failed.get('[role="alert"]').text()).toBe('地图数据加载失败')

    setGeoJsonLoader(undefined)
    const missing = mount(HsGeoMap, { props: { map: '无加载器', data: [], height: 300 } })
    await flush()
    expect(missing.attributes('style')).toBe('height: 300px;')
    expect(missing.text()).toBe('地图数据加载失败')
  })
})
