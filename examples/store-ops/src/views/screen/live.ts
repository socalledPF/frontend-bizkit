import { createRealtimeHub, setGeoJsonLoader } from '@hotshoe/screen'
import { defineMetrics } from '@hotshoe/charts-core'
import { getToken } from '@/utils/auth'

/** The city the stores are in; its map file is served by the project, not the library. */
export const CITY = '滨海市'

setGeoJsonLoader(async (name) => {
  const response = await fetch(`/maps/${encodeURIComponent(name)}.json`)
  return response.ok ? response.json() : undefined
})

// EventSource cannot send an Authorization header, so the token rides in the URL; a function
// reads the current one on every (re)connect.
export const live = createRealtimeHub({
  type: 'sse',
  url: () => `/dev-api/screen/stream?token=${encodeURIComponent(getToken() ?? '')}`
})

export const screenMetrics = defineMetrics({
  orders: { label: '今日订单', unit: '单', compact: false },
  revenue: { label: '今日销售额', format: 'money', prefix: '¥' },
  shopRevenue: { label: '销售额', format: 'money', prefix: '¥' },
  amount: { label: '金额', format: 'money', prefix: '¥', compact: false },
  placed: { label: '下单', unit: '单' },
  paid: { label: '已支付', unit: '单' }
})

export interface ScreenKpi {
  orders: number
  revenue: number
  revenueYesterday: number
  openShops: number
  shops: number
  pending: number
}

export interface ScreenShop {
  name: string
  region: string
  coord: [number, number]
  value: number
}
