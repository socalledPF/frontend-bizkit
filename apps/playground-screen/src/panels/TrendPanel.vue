<script setup lang="ts">
import type { ChartRow, TrendSeries } from '@bizkit/charts-core'
import { BizTrendChart } from '@bizkit/charts'
import { BizScreenPanel } from '@bizkit/screen'
import { live } from '../live'
import { screenMetrics } from '../metrics'

const trend = live.useTopic<ChartRow[]>('trend')
const series: TrendSeries[] = [{ key: 'placed', area: true }, { key: 'paid' }]
</script>

<template>
  <BizScreenPanel title="今日订单趋势" variant="bar">
    <BizTrendChart
      :data="trend.data ?? []"
      dimension="hour"
      :series="series"
      :metrics="screenMetrics"
      :loading="!trend.data"
      aria-label="今日每小时下单与支付订单"
    />
  </BizScreenPanel>
</template>
