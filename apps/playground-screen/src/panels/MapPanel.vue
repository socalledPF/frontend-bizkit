<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import type { RankItem } from '@bizkit/charts-core'
import { BizGeoMap, BizScreenPanel } from '@bizkit/screen'
import { live } from '../live'
import { screenMetrics } from '../metrics'

const map = shallowRef('演示城市')
const regions = live.useTopic<RankItem[]>('regions')
const districts = live.useTopic<Record<string, RankItem[]>>('districts')
const data = computed(() =>
  map.value === '演示城市' ? (regions.data ?? []) : (districts.data?.[map.value] ?? [])
)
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
      drill-down
      aria-label="区域销售分布地图"
    />
  </BizScreenPanel>
</template>

<style scoped>
.map-hint {
  color: var(--bk-color-text-secondary);
  font-size: 14px;
}
</style>
