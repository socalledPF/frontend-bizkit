import { defineMetrics } from '@hotshoe/charts-core'

export const screenMetrics = defineMetrics({
  // Digit tiles read best with every digit written out.
  orders: { label: '今日订单', unit: '单', compact: false },
  revenue: { label: '今日销售额', format: 'money', prefix: '¥' },
  devices: { label: '在线设备', unit: '台' },
  conversion: { label: '支付转化率', format: 'percent' },
  load: {
    label: '系统负载',
    format: 'percent',
    thresholds: [
      { from: 0, tone: 'success' },
      { from: 0.75, tone: 'warning', label: '偏高' },
      { from: 0.9, tone: 'danger', label: '过载' }
    ]
  },
  placed: { label: '下单', unit: '单' },
  paid: { label: '支付', unit: '单' },
  regionRevenue: { label: '销售额', format: 'money', prefix: '¥' },
  amount: { label: '金额', format: 'money', prefix: '¥', compact: false }
})
