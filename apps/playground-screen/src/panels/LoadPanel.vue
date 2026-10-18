<script setup lang="ts">
import { shallowRef, watch } from 'vue'
import { BizGauge, BizScreenPanel } from '@bizkit/screen'
import { live } from '../live'
import { screenMetrics } from '../metrics'

const kpi = live.useTopic<{ load: number }>('kpi')

// The metric's own thresholds, written out as the ranges the gauge colors by.
const percent = (value: number) => `${Math.round(value * 100)}%`
const thresholds = screenMetrics.load.thresholds ?? []
const bands = thresholds.map((band, index) => {
  const next = thresholds[index + 1]
  return {
    tone: band.tone,
    label: band.label ?? '正常',
    range: !next
      ? `≥ ${percent(band.from)}`
      : band.from === 0
        ? `< ${percent(next.from)}`
        : `${percent(band.from)}–${percent(next.from)}`
  }
})

// Highest load seen since the screen opened.
const peak = shallowRef<{ value: number; at: string }>()
watch(
  () => kpi.data?.load,
  (value) => {
    if (value === undefined || (peak.value && value <= peak.value.value)) return
    peak.value = { value, at: new Date().toTimeString().slice(0, 5) }
  }
)
</script>

<template>
  <BizScreenPanel title="系统负载" variant="notch" class="load" :grow="0">
    <div class="load__body">
      <BizGauge :value="kpi.data?.load" :metric="screenMetrics.load" height="100%" />
      <div class="load__side">
        <ul class="load__bands" aria-label="负载区间">
          <li v-for="band in bands" :key="band.label">
            <span class="load__swatch" :class="`is-${band.tone}`" aria-hidden="true" />
            {{ band.label }}
            <span class="load__range">{{ band.range }}</span>
          </li>
        </ul>
        <p v-if="peak" class="load__peak">
          峰值 <strong>{{ percent(peak.value) }}</strong> · {{ peak.at }}
        </p>
      </div>
    </div>
  </BizScreenPanel>
</template>

<style scoped>
.load {
  flex: 0 0 300px;
}

.load__body {
  display: flex;
  flex: 1;
  gap: 12px;
  min-height: 0;
}

.load__body > :deep(.bk-gauge) {
  display: flex;
  flex: 1.3 1 0;
  flex-direction: column;
  min-width: 0;
}

.load__side {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  justify-content: center;
  gap: 16px;
  font-size: 14px;
}

.load__bands {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  color: var(--bk-color-text-secondary);
  list-style: none;
}

.load__bands li {
  display: flex;
  align-items: center;
  gap: 8px;
}

.load__swatch {
  width: 12px;
  height: 3px;
}

.load__swatch.is-success {
  background: var(--bk-color-success);
}

.load__swatch.is-warning {
  background: var(--bk-color-warning);
}

.load__swatch.is-danger {
  background: var(--bk-color-danger);
}

.load__range {
  margin-left: auto;
  color: var(--bk-color-text);
}

.load__peak {
  margin: 0;
  color: var(--bk-color-text-secondary);
}

.load__peak strong {
  color: var(--bk-color-text);
  font-weight: 600;
}
</style>
