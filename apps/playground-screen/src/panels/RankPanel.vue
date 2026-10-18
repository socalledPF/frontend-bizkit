<script setup lang="ts">
import { computed } from 'vue'
import { BizChart } from '@bizkit/charts'
import { createPieOption, formatMetric, type RankItem } from '@bizkit/charts-core'
import { BizCarousel, BizScreenPanel } from '@bizkit/screen'
import { live } from '../live'
import { screenMetrics } from '../metrics'

const regions = live.useTopic<RankItem[]>('regions')
const ranked = computed(() => {
  const items = [...(regions.data ?? [])].sort((a, b) => b.value - a.value)
  const max = Math.max(1, ...items.map((item) => item.value))
  return items.map((item) => ({
    ...item,
    width: `${(item.value / max) * 100}%`,
    text: formatMetric(screenMetrics.regionRevenue, item.value)
  }))
})
const share = computed(() =>
  createPieOption({ data: regions.data ?? [], metric: screenMetrics.regionRevenue })
)
</script>

<template>
  <BizScreenPanel title="区域排行" variant="glow">
    <template #extra>
      <span class="rank-note">今日销售额</span>
    </template>
    <BizCarousel :interval="10000" label="区域排行与占比">
      <ol class="rank" aria-label="区域销售额排行">
        <li v-for="(item, index) in ranked" :key="item.name" class="rank__row">
          <span class="rank__badge" :class="{ 'is-top': index < 3 }">{{ index + 1 }}</span>
          <span class="rank__name">{{ item.name }}</span>
          <span class="rank__track" aria-hidden="true">
            <span :style="{ width: item.width }" />
          </span>
          <span class="rank__value">{{ item.text }}</span>
        </li>
      </ol>
      <BizChart :option="share" :loading="!regions.data" aria-label="区域销售额占比" />
    </BizCarousel>
  </BizScreenPanel>
</template>

<style scoped>
.rank-note {
  color: var(--bk-color-text-secondary);
  font-size: 14px;
}

.rank {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: space-around;
  margin: 0;
  padding: 4px 0;
  list-style: none;
}

.rank__row {
  display: grid;
  grid-template-columns: 24px 56px minmax(0, 1fr) 80px;
  align-items: center;
  gap: 12px;
  font-size: 15px;
}

.rank__badge {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 24px;
  color: var(--bk-color-text-secondary);
  font-size: 14px;
  font-weight: 600;
  border: 1px solid color-mix(in srgb, var(--bk-color-primary) 40%, transparent);
  border-radius: 3px;
}

.rank__badge.is-top {
  color: var(--bk-color-bg-page);
  background: var(--bk-color-primary);
  border-color: var(--bk-color-primary);
}

.rank__name {
  color: color-mix(in srgb, var(--bk-color-text) 85%, var(--bk-color-text-secondary));
}

.rank__track {
  height: 10px;
  background: color-mix(in srgb, var(--bk-color-primary) 12%, transparent);
  border-radius: 0 4px 4px 0;
}

.rank__track > span {
  display: block;
  height: 100%;
  background: var(--bk-color-primary);
  border-radius: 0 4px 4px 0;
}

.rank__value {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  text-align: right;
}
</style>
