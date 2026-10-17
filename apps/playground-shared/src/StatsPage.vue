<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import {
  BizChart,
  BizChartPanel,
  BizMetricCard,
  BizRankChart,
  BizTrendChart,
  useChartData
} from '@bizkit/charts'
import { createPieOption, rankTable, trendTable, type TrendSeries } from '@bizkit/charts-core'
import { BizButton } from '@bizkit/vue'
import { mockApi } from './mock'
import { statsMetrics, type StatsPeriod } from './stats'

const periods = [
  { value: '7d', label: '近 7 天', compare: '较前 7 天' },
  { value: '30d', label: '近 30 天', compare: '较前 30 天' }
] as const
const period = shallowRef<StatsPeriod>('7d')
const compare = computed(() => periods.find((item) => item.value === period.value)!.compare)

// One loader feeds every chart on the page; changing the period reloads it.
const stats = useChartData({
  request: (params: { period: StatsPeriod }) => mockApi.stats(params.period),
  params: () => ({ period: period.value }),
  polling: 60_000
})

const visitorSeries: TrendSeries[] = [
  { key: 'newVisitors', area: true },
  { key: 'returningVisitors' }
]
const visitors = computed(() => stats.data?.visitors ?? [])
const regions = computed(() => stats.data?.regions ?? [])
const channels = computed(() => stats.data?.channels ?? [])
const visitorTable = computed(() =>
  trendTable(
    { data: visitors.value, dimension: 'day', series: visitorSeries, metrics: statsMetrics },
    '日期'
  )
)
const regionTable = computed(() =>
  rankTable(regions.value, {
    nameLabel: '区域',
    metric: statsMetrics.revenue,
    topN: 8,
    othersLabel: '其他'
  })
)
const channelTable = computed(() =>
  rankTable(channels.value, { nameLabel: '渠道', metric: statsMetrics.orders })
)
const channelOption = computed(() =>
  createPieOption({ data: channels.value, metric: statsMetrics.orders })
)
</script>

<template>
  <section class="stats" aria-labelledby="stats-title">
    <h2 id="stats-title">经营统计</h2>
    <p class="pg-hint">
      指标卡、趋势、排行和占比都来自同一份 defineMetrics；图表跟随主题，表格视图由当前适配器渲染。
    </p>

    <div class="stats__filters" role="group" aria-label="统计周期">
      <BizButton
        v-for="item in periods"
        :key="item.value"
        :type="period === item.value ? 'primary' : 'default'"
        size="small"
        :aria-pressed="period === item.value"
        @click="period = item.value"
      >
        {{ item.label }}
      </BizButton>
    </div>

    <div class="stats__cards">
      <BizMetricCard
        v-for="card in stats.data?.cards ?? []"
        :key="card.key"
        :metric="statsMetrics[card.key]"
        :value="card.value"
        :previous="card.previous"
        :target="card.target"
        :trend="card.trend"
        :period="compare"
        :loading="stats.loading"
      />
    </div>

    <div class="stats__panels">
      <BizChartPanel
        title="访客趋势"
        description="新访客与回访客（人）"
        :table="visitorTable"
        refreshable
        :loading="stats.loading"
        :updated-at="stats.updatedAt"
        @refresh="stats.refresh()"
      >
        <BizTrendChart
          :data="visitors"
          dimension="day"
          :series="visitorSeries"
          :metrics="statsMetrics"
          :loading="stats.loading"
          :error="stats.error"
          aria-label="访客趋势折线图"
        />
      </BizChartPanel>

      <BizChartPanel title="区域销售额" description="前 8 个区域，其余合并" :table="regionTable">
        <BizRankChart
          :data="regions"
          :metric="statsMetrics.revenue"
          :top-n="8"
          :loading="stats.loading"
          :error="stats.error"
          aria-label="区域销售额排行"
        />
      </BizChartPanel>

      <BizChartPanel title="渠道订单占比" :table="channelTable">
        <BizChart
          :option="channelOption"
          :height="300"
          :loading="stats.loading"
          :error="stats.error"
          :empty="!stats.loading && channels.length === 0"
          aria-label="渠道订单占比环形图"
        />
      </BizChartPanel>
    </div>
  </section>
</template>

<style scoped>
.stats {
  display: grid;
  gap: 16px;
}

.stats h2,
.stats .pg-hint {
  margin-bottom: 0;
}

.stats__filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.stats__cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 12px;
}

.stats__panels {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr));
  gap: 16px;
}
</style>
