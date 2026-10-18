<script setup lang="ts">
import { computed } from 'vue'
import {
  completionRate,
  deltaDirection,
  deltaTone,
  formatDelta,
  growthRate
} from '@bizkit/charts-core'
import { BizCountUp, BizScreenPanel } from '@bizkit/screen'
import { live } from '../live'
import { screenMetrics } from '../metrics'

interface Kpi {
  orders: number
  revenue: number
  revenueYesterday: number
  devices: number
  offline: number
  conversion: number
  conversionTarget: number
}

const kpi = live.useTopic<Kpi>('kpi')
const change = computed(() => growthRate(kpi.data?.revenue, kpi.data?.revenueYesterday))
const direction = computed(() => deltaDirection(change.value))
const tone = computed(() => deltaTone(screenMetrics.revenue, change.value))
const arrows = { up: 'M5 1 9 8H1z', down: 'M5 9 9 2H1z', flat: 'M1 4h8v2H1z' } as const
const completion = computed(
  () => completionRate(kpi.data?.conversion, kpi.data?.conversionTarget) ?? 0
)
</script>

<template>
  <BizScreenPanel class="kpi" aria-label="核心指标">
    <dl class="kpi__grid">
      <div class="kpi__cell kpi__cell--orders">
        <dt>{{ screenMetrics.orders.label }}</dt>
        <dd class="kpi__figure">
          <BizCountUp :value="kpi.data?.orders" :metric="screenMetrics.orders" tiles />
        </dd>
      </div>
      <div class="kpi__cell">
        <dt>{{ screenMetrics.revenue.label }}</dt>
        <dd class="kpi__figure">
          <BizCountUp :value="kpi.data?.revenue" :metric="screenMetrics.revenue" />
        </dd>
        <dd v-if="change !== null" class="kpi__note">
          <span class="kpi__change" :class="tone && `is-${tone}`">
            <svg viewBox="0 0 10 10" aria-hidden="true"><path :d="arrows[direction]" /></svg>
            {{ formatDelta(change) }}
          </span>
          较昨日同时段
        </dd>
      </div>
      <div class="kpi__cell">
        <dt>{{ screenMetrics.conversion.label }}</dt>
        <dd class="kpi__figure">
          <BizCountUp :value="kpi.data?.conversion" :metric="screenMetrics.conversion" />
        </dd>
        <dd class="kpi__note">
          <span
            class="kpi__progress"
            role="progressbar"
            aria-label="支付转化率目标完成度"
            :aria-valuenow="Math.round(completion * 100)"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <span :style="{ width: `${Math.min(100, completion * 100)}%` }" />
          </span>
          目标 {{ Math.round((kpi.data?.conversionTarget ?? 0) * 100) }}%
        </dd>
      </div>
      <div class="kpi__cell">
        <dt>{{ screenMetrics.devices.label }}</dt>
        <dd class="kpi__figure">
          <BizCountUp :value="kpi.data?.devices" :metric="screenMetrics.devices" />
        </dd>
        <dd v-if="kpi.data" class="kpi__note">
          <span class="kpi__dot" aria-hidden="true" />离线 {{ kpi.data.offline }} 台
        </dd>
      </div>
    </dl>
  </BizScreenPanel>
</template>

<style scoped>
.kpi {
  padding: 0;
}

.kpi__grid {
  display: grid;
  flex: 1;
  grid-template-columns: 1.25fr 1fr 1fr 1fr;
  margin: 0;
}

.kpi__cell {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 6px;
  min-width: 0;
  padding: 0 32px;
}

.kpi__cell + .kpi__cell {
  border-left: 1px solid color-mix(in srgb, var(--bk-color-primary) 16%, transparent);
}

.kpi dt {
  color: var(--bk-color-text-secondary);
  font-size: 15px;
}

.kpi dd {
  margin: 0;
}

.kpi__figure {
  font-size: 44px;
  line-height: 1.1;
}

.kpi__figure :deep(.bk-count-up) {
  font-weight: 600;
}

.kpi__cell--orders .kpi__figure {
  font-size: 42px;
}

.kpi__note {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--bk-color-text-secondary);
  font-size: 14px;
}

.kpi__change {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.kpi__change svg {
  width: 10px;
  height: 10px;
  fill: currentColor;
}

/* Lifted toward the text color so the small figures stay legible on navy. */
.kpi__change.is-success {
  color: color-mix(in srgb, var(--bk-color-success) 70%, var(--bk-color-text));
}

.kpi__change.is-danger {
  color: color-mix(in srgb, var(--bk-color-danger) 70%, var(--bk-color-text));
}

.kpi__progress {
  width: 140px;
  height: 6px;
  overflow: hidden;
  background: color-mix(in srgb, var(--bk-color-primary) 16%, transparent);
  border-radius: 3px;
}

.kpi__progress > span {
  display: block;
  height: 100%;
  background: var(--bk-color-primary);
  border-radius: 3px;
}

.kpi__dot {
  width: 6px;
  height: 6px;
  background: var(--bk-color-warning);
  border-radius: 50%;
}
</style>
