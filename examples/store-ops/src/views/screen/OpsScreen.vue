<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import type { Recordable } from '@bizkit/shared'
import { BizTrendChart } from '@bizkit/charts'
import {
  deltaTone,
  formatDelta,
  growthRate,
  type ChartRow,
  type RankItem
} from '@bizkit/charts-core'
import {
  BizClock,
  BizCountUp,
  BizGeoMap,
  BizRealtimeBadge,
  BizScreen,
  BizScreenHeader,
  BizScreenLayout,
  BizScreenPanel,
  BizScrollBoard,
  type ScrollColumn
} from '@bizkit/screen'
import { CITY, live, screenMetrics, type ScreenKpi, type ScreenShop } from './live'

const kpi = live.useTopic<ScreenKpi>('kpi', { staleAfter: 10_000 })
const regions = live.useTopic<RankItem[]>('regions')
const shops = live.useTopic<ScreenShop[]>('shops')
const orders = live.useTopic<Recordable[]>('orders')
const trend = live.useTopic<ChartRow[]>('trend')

const change = computed(() => growthRate(kpi.data?.revenue, kpi.data?.revenueYesterday))
const tone = computed(() => deltaTone(screenMetrics.revenue, change.value))

const map = shallowRef(CITY)
// Drilling into a district shows its stores only; its blocks carry no sales of their own.
const mapData = computed(() => (map.value === CITY ? (regions.data ?? []) : []))
const points = computed(() =>
  (shops.data ?? [])
    .filter((shop) => map.value === CITY || shop.region === map.value)
    .map((shop) => ({ name: shop.name, coord: shop.coord }))
)

const rankRows = computed(() =>
  [...(shops.data ?? [])].sort((a, b) => b.value - a.value).map((shop) => ({ ...shop }))
)
const rankColumns: ScrollColumn[] = [
  { key: 'name', label: '门店' },
  { key: 'region', label: '区域', width: '80px' },
  { key: 'value', label: '今日销售额', width: '120px', metric: screenMetrics.shopRevenue }
]
const orderColumns: ScrollColumn[] = [
  { key: 'time', label: '时间', width: '96px' },
  { key: 'shop', label: '门店' },
  { key: 'channel', label: '渠道', width: '88px' },
  { key: 'amount', label: '金额', width: '110px', metric: screenMetrics.amount }
]
</script>

<template>
  <BizScreen v-slot="{ fullscreen, toggleFullscreen }">
    <BizScreenLayout columns="440px minmax(0, 1fr) 460px" header="84px" top="120px">
      <template #header>
        <BizScreenHeader title="滨海市门店运营中心">
          <template #left>
            <span class="ops__note">数据每 3 秒推送一次</span>
          </template>
          <template #right>
            <BizRealtimeBadge :status="kpi.status" :stale="kpi.stale" :updated-at="kpi.updatedAt" />
            <BizClock />
            <button type="button" class="bk-screen-button" @click="toggleFullscreen">
              {{ fullscreen ? '退出全屏' : '全屏' }}
            </button>
          </template>
        </BizScreenHeader>
      </template>

      <template #top>
        <BizScreenPanel aria-label="今日概况">
          <dl class="ops__kpi">
            <div>
              <dt>今日订单</dt>
              <dd><BizCountUp :value="kpi.data?.orders" :metric="screenMetrics.orders" tiles /></dd>
            </div>
            <div>
              <dt>今日销售额</dt>
              <dd><BizCountUp :value="kpi.data?.revenue" :metric="screenMetrics.revenue" /></dd>
              <dd v-if="change !== null" class="ops__change" :class="tone && `is-${tone}`">
                {{ formatDelta(change) }} 较昨日同时段
              </dd>
            </div>
            <div>
              <dt>营业门店</dt>
              <dd>
                <BizCountUp :value="kpi.data?.openShops" />
                <span class="ops__of"> / {{ kpi.data?.shops ?? '-' }} 家</span>
              </dd>
            </div>
            <div>
              <dt>待发货</dt>
              <dd>
                <BizCountUp :value="kpi.data?.pending" :metric="{ label: '待发货', unit: '单' }" />
              </dd>
            </div>
          </dl>
        </BizScreenPanel>
      </template>

      <template #left>
        <BizScreenPanel title="门店排行" variant="glow">
          <BizScrollBoard
            :columns="rankColumns"
            :rows="rankRows"
            row-key="name"
            rank
            :visible-rows="11"
            :row-height="44"
            aria-label="门店今日销售额排行"
          />
        </BizScreenPanel>
      </template>

      <template #center>
        <BizScreenPanel title="区域销售分布" variant="tab">
          <BizGeoMap
            v-model:map="map"
            :data="mapData"
            :metric="screenMetrics.shopRevenue"
            :points="points"
            labels
            drill-down
            aria-label="滨海市各区销售额地图"
          />
        </BizScreenPanel>
      </template>

      <template #right>
        <BizScreenPanel title="近 24 小时订单" variant="bar" :grow="0" class="ops__trend">
          <BizTrendChart
            :data="trend.data ?? []"
            dimension="hour"
            :series="[{ key: 'placed', area: true }, { key: 'paid' }]"
            :metrics="screenMetrics"
            :loading="!trend.data"
            aria-label="近 24 小时每小时下单与支付"
          />
        </BizScreenPanel>
        <BizScreenPanel title="实时订单" variant="double">
          <BizScrollBoard
            :columns="orderColumns"
            :rows="orders.data ?? []"
            row-key="id"
            :visible-rows="7"
            :row-height="40"
            aria-label="实时订单"
          />
        </BizScreenPanel>
      </template>
    </BizScreenLayout>
  </BizScreen>
</template>

<style scoped>
.ops__note {
  color: var(--bk-color-text-secondary);
  font-size: 14px;
}

.ops__kpi {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  align-items: center;
  margin: 0;
}

.ops__kpi > div {
  padding: 0 28px;
}

.ops__kpi > div + div {
  border-left: 1px solid color-mix(in srgb, var(--bk-color-primary) 16%, transparent);
}

.ops__kpi dt {
  margin-bottom: 6px;
  color: var(--bk-color-text-secondary);
  font-size: 15px;
}

.ops__kpi dd {
  margin: 0;
  font-size: 40px;
}

.ops__kpi .ops__change {
  margin-top: 4px;
  color: var(--bk-color-text-secondary);
  font-size: 14px;
}

.ops__change.is-success {
  color: var(--bk-color-success);
}

.ops__change.is-danger {
  color: var(--bk-color-danger);
}

.ops__of {
  color: var(--bk-color-text-secondary);
  font-size: 18px;
}

.ops__trend {
  flex-basis: 360px;
}
</style>
