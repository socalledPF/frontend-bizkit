<script setup lang="ts">
import { computed } from 'vue'
import {
  completionRate,
  createSparklineOption,
  deltaDirection,
  deltaTone,
  formatDelta,
  formatMetric,
  growthRate,
  metricThreshold,
  type MetricInput
} from '@bizkit/charts-core'
import { formatPercent } from '@bizkit/utils'
import { useChartEnv } from '../context'
import BizChart from './BizChart.vue'

const props = withDefaults(
  defineProps<{
    /** Formats the value and decides whether a rise is good news. */
    metric: MetricInput
    /** Overrides the metric's label. */
    label?: string
    value?: number | string | null
    /** The comparison period's value; the change is computed from it. */
    previous?: number | string | null
    /** A precomputed change as a ratio, used instead of `previous`. */
    rate?: number | null
    /** Names the comparison, e.g. `较上周`. */
    period?: string
    /** Shows progress toward this value. */
    target?: number | null
    /** Recent values, oldest first, drawn as a sparkline. */
    trend?: readonly (number | null)[]
    loading?: boolean
    error?: unknown
  }>(),
  {
    label: undefined,
    value: undefined,
    previous: undefined,
    rate: undefined,
    period: undefined,
    target: undefined,
    trend: () => [],
    loading: false,
    error: undefined
  }
)

const { t } = useChartEnv()
const title = computed(() => props.label ?? props.metric.label)
const display = computed(() => formatMetric(props.metric, props.value, { locale: t.locale }))
const change = computed(() =>
  props.rate !== undefined ? props.rate : growthRate(props.value, props.previous)
)
const direction = computed(() => deltaDirection(change.value))
const tone = computed(() => deltaTone(props.metric, change.value))
const status = computed(() => metricThreshold(props.metric, props.value))
const completion = computed(() => completionRate(props.value, props.target))
const goal = computed(() => formatMetric(props.metric, props.target, { locale: t.locale }))
const percent = computed(() => formatPercent(completion.value, { precision: 0 }))
// "¥34.8万" → "¥34.8" + "万", so the unit can be set smaller than the figure.
const parts = computed(() => {
  const match = /^(.*\d)(\D*)$/.exec(display.value)
  return match ? { figure: match[1], unit: match[2] } : { figure: display.value, unit: '' }
})
const arrows = { up: 'M5 1 9 8H1z', down: 'M5 9 9 2H1z', flat: 'M1 4h8v2H1z' } as const
const sparkline = computed(() => createSparklineOption({ data: props.trend }))
</script>

<template>
  <article class="bk-metric" :class="{ 'bk-metric--busy': loading }" :aria-busy="loading">
    <div class="bk-metric__head">
      <h3 class="bk-metric__label">{{ title }}</h3>
      <span v-if="!error && status?.label" class="bk-metric__status" :class="`is-${status.tone}`">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path v-if="status.tone === 'success'" d="M20 6 9 17l-5-5" />
          <template v-else>
            <path
              d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"
            />
            <path d="M12 9v4" />
            <path d="M12 17h.01" />
          </template>
        </svg>
        {{ status.label }}
      </span>
    </div>
    <p v-if="error" class="bk-metric__error" role="alert">{{ t('chart.error') }}</p>
    <template v-else>
      <p class="bk-metric__value">
        {{ parts.figure }}<span v-if="parts.unit" class="bk-metric__unit">{{ parts.unit }}</span>
      </p>
      <p v-if="change !== null" class="bk-metric__delta">
        <span class="bk-metric__change" :class="tone && `is-${tone}`">
          <svg viewBox="0 0 10 10" aria-hidden="true"><path :d="arrows[direction]" /></svg>
          <span class="bk-visually-hidden">{{ t(`chart.${direction}`) }}</span>
          {{ formatDelta(change) }}
        </span>
        <span v-if="period" class="bk-metric__period">{{ period }}</span>
      </p>
      <div v-if="completion !== null" class="bk-metric__target">
        <div class="bk-metric__goal">
          <span>{{ t('chart.target', { value: goal }) }}</span> <span>{{ percent }}</span>
        </div>
        <div
          class="bk-metric__progress"
          role="progressbar"
          :aria-label="`${title} ${t('chart.completion')}`"
          :aria-valuenow="Math.round(completion * 100)"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <span :style="{ width: `${Math.min(100, completion * 100)}%` }" />
        </div>
      </div>
      <BizChart
        v-if="trend.length > 1"
        class="bk-metric__trend"
        :option="sparkline"
        :height="40"
        renderer="svg"
        :lazy="false"
        :aria-label="title"
      />
    </template>
    <slot name="footer" />
  </article>
</template>
