<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import {
  BizChart,
  BizChartPanel,
  BizMetricCard,
  BizRankChart,
  BizTrendChart,
  useChartData,
  useChartEnv
} from '@bizkit/charts'
import {
  createPieOption,
  formatMetric,
  rankTable,
  trendTable,
  type TrendSeries
} from '@bizkit/charts-core'
import { chartColors, isDarkTheme } from '@bizkit/theme'
import { formatDate, formatPercent } from '@bizkit/utils'
import { useBizKit } from '@bizkit/vue'
import { mockApi } from './mock'
import PageHeader from './PageHeader.vue'
import { statsMetrics, type StatsPeriod } from './stats'

const mobile = useBizKit().adapter.platform === 'mobile'
const { tokens } = useChartEnv()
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
const updated = computed(() =>
  stats.updatedAt ? `更新于 ${formatDate(stats.updatedAt, 'HH:mm:ss')}` : ''
)

const visitorSeries: TrendSeries[] = [{ key: 'newVisitors' }, { key: 'returningVisitors' }]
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
// The donut's legend is a list beside it with each share written out, so the chart's own
// legend is off and the ring sits centered under the total.
const channelOption = computed(() => {
  const option = createPieOption({ data: channels.value, metric: statsMetrics.orders })
  return {
    ...option,
    legend: { show: false },
    series: (option.series as object[]).map((series) => ({ ...series, center: ['50%', '50%'] }))
  }
})
const channelTotal = computed(() => channels.value.reduce((sum, item) => sum + item.value, 0))
const channelLegend = computed(() => {
  const colors = chartColors[isDarkTheme(tokens.value) ? 'dark' : 'light']
  return channels.value.map((item, index) => ({
    name: item.name,
    color: colors[index % colors.length],
    value: formatMetric(statsMetrics.orders, item.value, { compact: false }),
    share: formatPercent(channelTotal.value ? item.value / channelTotal.value : 0, {
      precision: 0
    })
  }))
})
const detailView = shallowRef<'chart' | 'table'>('table')
</script>

<template>
  <section class="stats" aria-labelledby="stats-title">
    <PageHeader
      group="数据"
      title="经营统计"
      title-id="stats-title"
      description="指标卡、趋势、排行和占比都来自同一份 defineMetrics；图表跟随主题，表格视图由当前适配器渲染。"
      :apis="['defineMetrics', 'BizMetricCard', 'BizTrendChart', 'BizRankChart', 'BizChartPanel']"
    >
      <template #actions>
        <span class="stats__updated">{{ updated }}</span>
        <div class="pg-segmented" role="group" aria-label="统计周期">
          <button
            v-for="item in periods"
            :key="item.value"
            type="button"
            :aria-pressed="period === item.value"
            @click="period = item.value"
          >
            {{ item.label }}
          </button>
        </div>
      </template>
    </PageHeader>

    <div class="stats__cards">
      <BizMetricCard
        v-for="card in stats.data?.cards ?? []"
        :key="card.key"
        :metric="statsMetrics[card.key]"
        :value="card.value"
        :previous="card.previous"
        :target="card.target"
        :trend="card.target ? [] : card.trend"
        :period="compare"
        :loading="stats.loading"
      />
    </div>

    <div class="stats__row">
      <BizChartPanel
        class="stats__wide"
        title="访客趋势"
        description="新访客与回访客，单位：人"
        :table="visitorTable"
        refreshable
        :loading="stats.loading"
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

      <BizChartPanel
        class="stats__narrow"
        title="渠道订单占比"
        :description="`${compare.replace('较前', '近')}，单位：单`"
        :table="channelTable"
        :fullscreen="false"
      >
        <div class="stats__donut">
          <BizChart
            :option="channelOption"
            :height="200"
            :loading="stats.loading"
            :error="stats.error"
            :empty="!stats.loading && channels.length === 0"
            aria-label="渠道订单占比环形图"
          />
          <p v-if="channels.length" class="stats__total" aria-hidden="true">
            <strong>{{ channelTotal.toLocaleString('en-US') }}</strong>
            <span>订单总数</span>
          </p>
        </div>
        <ul class="stats__legend" aria-label="渠道">
          <li v-for="item in channelLegend" :key="item.name">
            <span class="stats__swatch" :style="{ background: item.color }" aria-hidden="true" />
            <span>{{ item.name }}</span>
            <span class="stats__figure">{{ item.value }}</span>
            <span class="stats__share">{{ item.share }}</span>
          </li>
        </ul>
      </BizChartPanel>
    </div>

    <div class="stats__row">
      <BizChartPanel
        title="区域销售额"
        description="前 8 个区域，其余合并为“其他”"
        :table="regionTable"
      >
        <BizRankChart
          :data="regions"
          :metric="statsMetrics.revenue"
          :top-n="mobile ? 5 : 8"
          :loading="stats.loading"
          :error="stats.error"
          aria-label="区域销售额排行"
        />
      </BizChartPanel>

      <BizChartPanel
        v-if="!mobile"
        v-model:view="detailView"
        title="区域明细"
        description="与左侧排行同一份数据，默认以表格查看"
        :table="regionTable"
      >
        <BizRankChart
          :data="regions"
          :metric="statsMetrics.revenue"
          :top-n="8"
          :loading="stats.loading"
          :error="stats.error"
          aria-label="区域明细排行"
        />
      </BizChartPanel>
    </div>
  </section>
</template>

<style>
.stats__updated {
  color: var(--pg-muted);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}

.stats__cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}

.stats__row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 16px;
}

.stats__row > .bk-chart-panel {
  flex: 1 1 420px;
}

.stats__row > .stats__wide {
  flex: 2 1 560px;
}

.stats__row > .stats__narrow {
  flex: 1 1 300px;
}

.stats__donut {
  position: relative;
}

/* Sits in the hole of the ring; the chart's center is the box's center. */
.stats__total {
  position: absolute;
  top: 50%;
  left: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  margin: 0;
  transform: translate(-50%, -50%);
  pointer-events: none;
}

.stats__total strong {
  font-size: 22px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}

.stats__total span {
  color: var(--pg-muted);
  font-size: 12px;
}

.stats__legend {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 12px 0 0;
  padding: 0;
  font-size: 13px;
  list-style: none;
}

.stats__legend li {
  display: grid;
  grid-template-columns: 10px minmax(0, 1fr) auto 40px;
  align-items: center;
  gap: 8px;
  color: #374151;
}

.stats__swatch {
  width: 10px;
  height: 10px;
  border-radius: 2px;
}

.stats__figure,
.stats__share {
  font-variant-numeric: tabular-nums;
}

.stats__share {
  color: var(--pg-muted);
  text-align: right;
}

/* Phones: two compact tiles per row, no sparklines. */
.pg--mobile .stats__updated {
  display: none;
}

.pg--mobile .pg-segmented button {
  min-height: 32px;
  padding: 0 12px;
}

.pg--mobile .stats__cards {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 12px;
}

.pg--mobile .stats__row {
  gap: 12px;
  margin-bottom: 12px;
}

.pg--mobile .bk-metric,
.pg--mobile .bk-chart-panel {
  border: 0;
  border-radius: 10px;
}

.pg--mobile .bk-metric {
  padding: 12px 14px;
}

.pg--mobile .bk-metric__value {
  font-size: 22px;
}

.pg--mobile .bk-metric__unit {
  font-size: 13px;
}

.pg--mobile .bk-metric__trend,
.pg--mobile .bk-metric__delta .bk-metric__period {
  display: none;
}

.pg--mobile .bk-chart-panel {
  padding: 12px 14px;
}
</style>
