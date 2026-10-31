import { defineMetrics, type RankItem } from '@hotshoe/charts-core'

export type StatsPeriod = '7d' | '30d'

export const statsMetrics = defineMetrics({
  revenue: { label: '销售额', format: 'money', prefix: '¥' },
  orders: { label: '订单量', unit: '单' },
  visitors: { label: '访客数', unit: '人' },
  refundRate: {
    label: '退款率',
    format: 'percent',
    positiveIsGood: false,
    thresholds: [{ from: 0.05, tone: 'danger', label: '偏高' }]
  },
  newVisitors: { label: '新访客', unit: '人' },
  returningVisitors: { label: '回访客', unit: '人' }
})

export interface StatsCard {
  key: keyof typeof statsMetrics
  value: number
  previous: number
  target?: number
  trend: number[]
}

export interface Stats {
  cards: StatsCard[]
  visitors: Array<{ day: string; newVisitors: number; returningVisitors: number }>
  regions: RankItem[]
  channels: RankItem[]
}

// A small deterministic generator, so screenshots and tests see the same numbers every run.
function random(seed: number) {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}

const day = (offset: number) => {
  const date = new Date(2026, 9, 17 - offset)
  return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

/** What a statistics endpoint would return for the period. */
export function buildStats(period: StatsPeriod): Stats {
  const days = period === '7d' ? 7 : 30
  const next = random(days)
  const series = (base: number, spread: number) =>
    Array.from({ length: days }, () => Math.round(base + next() * spread))
  const revenue = series(42000, 18000)
  const orders = series(380, 160)
  const newVisitors = series(1800, 900)
  const returningVisitors = series(1200, 500)
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
  const scale = days / 7

  return {
    cards: [
      {
        key: 'revenue',
        value: sum(revenue),
        previous: Math.round(sum(revenue) * 0.88),
        target: 360000 * scale,
        trend: revenue
      },
      {
        key: 'orders',
        value: sum(orders),
        previous: Math.round(sum(orders) * 1.04),
        trend: orders
      },
      {
        key: 'visitors',
        value: sum(newVisitors) + sum(returningVisitors),
        previous: Math.round((sum(newVisitors) + sum(returningVisitors)) * 0.95),
        trend: newVisitors.map((value, index) => value + returningVisitors[index])
      },
      {
        key: 'refundRate',
        value: 0.062,
        previous: 0.048,
        // A drift upward, kept off the generator so the other figures stay as they were.
        trend: Array.from(
          { length: days },
          (_, index) => 0.048 + (0.014 * index) / (days - 1) + 0.003 * Math.sin(index * 1.7)
        )
      }
    ],
    visitors: newVisitors.map((value, index) => ({
      day: day(days - 1 - index),
      newVisitors: value,
      returningVisitors: returningVisitors[index]
    })),
    regions: [
      '华东',
      '华南',
      '华北',
      '西南',
      '华中',
      '西北',
      '东北',
      '港澳台',
      '海外',
      '其他地区'
    ].map((name, index) => ({
      name,
      value: Math.round((12 - index) * 18000 * scale * (0.8 + next() * 0.4))
    })),
    channels: ['自营商城', '小程序', '直播', '分销', '线下门店'].map((name, index) => ({
      name,
      value: Math.round((6 - index) * 600 * scale)
    }))
  }
}
