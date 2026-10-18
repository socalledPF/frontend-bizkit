<script setup lang="ts">
import { computed } from 'vue'
import { BizChart, BizRankChart } from '@bizkit/charts'
import { createPieOption, type RankItem } from '@bizkit/charts-core'
import { BizCarousel, BizScreenPanel } from '@bizkit/screen'
import { live } from '../live'
import { screenMetrics } from '../metrics'

const regions = live.useTopic<RankItem[]>('regions')
const share = computed(() =>
  createPieOption({ data: regions.data ?? [], metric: screenMetrics.regionRevenue })
)
</script>

<template>
  <BizScreenPanel title="区域排行" variant="glow">
    <BizCarousel :interval="10000" label="区域排行与占比">
      <BizRankChart
        :data="regions.data ?? []"
        :metric="screenMetrics.regionRevenue"
        :others="false"
        :loading="!regions.data"
        aria-label="区域销售额排行"
      />
      <BizChart :option="share" :loading="!regions.data" aria-label="区域销售额占比" />
    </BizCarousel>
  </BizScreenPanel>
</template>
