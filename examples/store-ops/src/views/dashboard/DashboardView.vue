<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { ElSegmented } from 'element-plus'
import {
  BizChart,
  BizChartPanel,
  BizMetricCard,
  BizRankChart,
  BizTrendChart,
  useChartData
} from '@bizkit/charts'
import {
  createPieOption,
  rankTable,
  trendTable,
  type RankItem,
  type TrendSeries
} from '@bizkit/charts-core'
import { request } from '@/bizkit'
import { useUserStore } from '@/stores/user'
import { metrics, type MetricKey } from './metrics'

interface Figure {
  value: number
  previous: number
  target?: number
  trend: number[]
}
type Overview = Record<Exclude<MetricKey, 'placed' | 'paid'>, Figure>

const periods = [
  { label: '近 7 天', value: '7d', compare: '较前 7 天' },
  { label: '近 30 天', value: '30d', compare: '较前 30 天' }
]
const period = shallowRef('7d')
const compare = computed(() => periods.find((item) => item.value === period.value)!.compare)
const store = useUserStore()

// One loader per endpoint, each reloading when the period changes.
const load = <T,>(url: string) =>
  useChartData<T, { period: string }>({
    request: (params, { signal }) => request.get<T>(url, { params, signal }),
    params: () => ({ period: period.value })
  })
const overview = load<Overview>('/report/overview')
const trend = load<Array<{ day: string; placed: number; paid: number }>>('/report/trend')
const shops = load<RankItem[]>('/report/shop-rank')
const channels = load<RankItem[]>('/report/channel')

const cards = computed(() =>
  (['revenue', 'orders', 'customers', 'refundRate'] as const).map((key) => ({
    key,
    ...overview.data?.[key]
  }))
)
const series: TrendSeries[] = [{ key: 'placed' }, { key: 'paid' }]
const trendRows = computed(() =>
  trendTable({ data: trend.data ?? [], dimension: 'day', series, metrics }, '日期')
)
const shopRows = computed(() =>
  rankTable(shops.data ?? [], {
    nameLabel: '门店',
    metric: metrics.revenue,
    topN: 8,
    othersLabel: '其他门店'
  })
)
const channelRows = computed(() =>
  rankTable(channels.data ?? [], { nameLabel: '渠道', metric: metrics.orders })
)
const channelOption = computed(() =>
  createPieOption({ data: channels.data ?? [], metric: metrics.orders })
)
</script>

<template>
  <div class="page">
    <div class="dashboard__filters">
      <ElSegmented v-model="period" :options="periods" aria-label="统计周期" />
      <span v-if="store.user?.shopName" class="dashboard__scope">
        仅统计 {{ store.user.shopName }} 的数据
      </span>
    </div>

    <div class="dashboard__cards">
      <BizMetricCard
        v-for="card in cards"
        :key="card.key"
        :metric="metrics[card.key]"
        :value="card.value"
        :previous="card.previous"
        :target="card.target"
        :trend="card.target ? [] : card.trend"
        :period="compare"
        :loading="overview.loading"
        :error="overview.error"
      />
    </div>

    <div class="dashboard__row">
      <BizChartPanel
        class="dashboard__wide"
        title="订单趋势"
        description="每日下单与支付订单，单位：单"
        :table="trendRows"
        refreshable
        :loading="trend.loading"
        :updated-at="trend.updatedAt"
        @refresh="trend.refresh()"
      >
        <BizTrendChart
          :data="trend.data ?? []"
          dimension="day"
          :series="series"
          :metrics="metrics"
          :loading="trend.loading"
          :error="trend.error"
          aria-label="每日订单趋势"
        />
      </BizChartPanel>
      <BizChartPanel title="渠道占比" description="按订单数" :table="channelRows">
        <BizChart
          :option="channelOption"
          :height="300"
          :loading="channels.loading"
          :error="channels.error"
          aria-label="各渠道订单占比"
        />
      </BizChartPanel>
    </div>

    <BizChartPanel title="门店销售额排行" description="前 8 家门店，其余合并" :table="shopRows">
      <BizRankChart
        :data="shops.data ?? []"
        :metric="metrics.revenue"
        :top-n="8"
        :loading="shops.loading"
        :error="shops.error"
        aria-label="门店销售额排行"
      />
    </BizChartPanel>
  </div>
</template>

<style scoped>
.dashboard__filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.dashboard__scope {
  color: #92400e;
  font-size: 13px;
}

.dashboard__cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

.dashboard__row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.dashboard__row > * {
  flex: 1 1 360px;
}

.dashboard__row > .dashboard__wide {
  flex: 2 1 560px;
}
</style>
