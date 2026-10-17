<script setup lang="ts">
import { BizCountUp, BizScreenPanel } from '@bizkit/screen'
import { live } from '../live'
import { screenMetrics } from '../metrics'

interface Kpi {
  orders: number
  revenue: number
  devices: number
  conversion: number
}

const kpi = live.useTopic<Kpi>('kpi')
const items = [
  { key: 'orders', tiles: true },
  { key: 'revenue', tiles: false },
  { key: 'devices', tiles: false },
  { key: 'conversion', tiles: false }
] as const
</script>

<template>
  <BizScreenPanel title="核心指标">
    <dl class="kpi">
      <div v-for="item in items" :key="item.key" class="kpi__item">
        <dt>{{ screenMetrics[item.key].label }}</dt>
        <dd>
          <BizCountUp
            :value="kpi.data?.[item.key]"
            :metric="screenMetrics[item.key]"
            :tiles="item.tiles"
          />
        </dd>
      </div>
    </dl>
  </BizScreenPanel>
</template>

<style scoped>
.kpi {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px 16px;
  margin: 0;
}

.kpi__item:first-child {
  grid-column: 1 / -1;
}

.kpi dt {
  margin-bottom: 8px;
  color: var(--bk-color-text-secondary);
  font-size: 15px;
}

.kpi dd {
  margin: 0;
  font-size: 30px;
}

.kpi__item:first-child dd {
  font-size: 40px;
}
</style>
