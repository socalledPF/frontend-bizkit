<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import type { RankItem } from '@bizkit/charts-core'
import { BizGeoMap, BizScreenPanel, type MapPoint } from '@bizkit/screen'
import { chartColors } from '@bizkit/theme'
import { live } from '../live'
import { screenMetrics } from '../metrics'

interface Order {
  site: string
  region: string
  coord: [number, number]
}

const city = '演示城市'
const map = shallowRef(city)
const regions = live.useTopic<RankItem[]>('regions')
const districts = live.useTopic<Record<string, RankItem[]>>('districts')
const orders = live.useTopic<Order[]>('orders')
const data = computed(() =>
  map.value === city ? (regions.data ?? []) : (districts.data?.[map.value] ?? [])
)
// Stores with an order in the latest push, limited to the region on screen.
const points = computed(() => {
  const seen = new Map<string, MapPoint>()
  for (const order of orders.data ?? []) {
    if (map.value !== city && order.region !== map.value) continue
    seen.set(order.site, { name: order.site, coord: order.coord })
  }
  return [...seen.values()]
})
// The color BizGeoMap gives the points on a dark surface.
const pointColor = chartColors.dark[3]
</script>

<template>
  <BizScreenPanel title="区域销售分布" variant="tab">
    <template #extra>
      <span class="map-hint">点击区域查看片区</span>
    </template>
    <BizGeoMap
      v-model:map="map"
      :data="data"
      :metric="screenMetrics.regionRevenue"
      :points="points"
      labels
      drill-down
      aria-label="区域销售分布地图"
    />
    <p class="map-points">
      <span class="map-points__dot" :style="{ background: pointColor }" aria-hidden="true" />
      最近成交门店
    </p>
  </BizScreenPanel>
</template>

<style scoped>
.map-hint {
  color: var(--bk-color-text-secondary);
  font-size: 14px;
}

.map-points {
  position: absolute;
  right: 16px;
  bottom: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  color: var(--bk-color-text-secondary);
  font-size: 13px;
  pointer-events: none;
}

.map-points__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
</style>
