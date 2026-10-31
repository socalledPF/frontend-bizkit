<script setup lang="ts">
import type { ChartRow, TrendSeries } from '@hotshoe/charts-core'
import { HsTrendChart } from '@hotshoe/charts'
import { HsScreenPanel } from '@hotshoe/screen'
import { live } from '../live'
import { screenMetrics } from '../metrics'

const trend = live.useTopic<ChartRow[]>('trend')
const series: TrendSeries[] = [{ key: 'placed', area: true }, { key: 'paid' }]
</script>

<template>
  <HsScreenPanel title="近 24 小时订单" variant="bar" class="trend" :grow="0">
    <template #extra>
      <span class="trend-unit">单位：单</span>
    </template>
    <HsTrendChart
      :data="trend.data ?? []"
      dimension="hour"
      :series="series"
      :metrics="screenMetrics"
      :loading="!trend.data"
      aria-label="近 24 小时每小时下单与支付订单"
    />
  </HsScreenPanel>
</template>

<style scoped>
.trend {
  flex: 0 0 340px;
}

.trend-unit {
  color: var(--hs-color-text-secondary);
  font-size: 14px;
}
</style>
