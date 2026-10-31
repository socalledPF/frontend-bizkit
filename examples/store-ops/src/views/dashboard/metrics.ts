import { defineMetrics } from '@hotshoe/charts-core'

export const metrics = defineMetrics({
  revenue: { label: '销售额', format: 'money', prefix: '¥' },
  orders: { label: '订单量', unit: '单' },
  customers: { label: '下单客户', unit: '人' },
  refundRate: {
    label: '取消率',
    format: 'percent',
    positiveIsGood: false,
    thresholds: [{ from: 0.2, tone: 'danger', label: '偏高' }]
  },
  placed: { label: '下单', unit: '单' },
  paid: { label: '已支付', unit: '单' }
})

export type MetricKey = keyof typeof metrics
