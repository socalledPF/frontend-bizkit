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
const arrows = { up: '▲', down: '▼', flat: '■' } as const
const sparkline = computed(() => createSparklineOption({ data: props.trend }))
</script>

<template>
  <article class="bk-metric" :class="{ 'bk-metric--busy': loading }" :aria-busy="loading">
    <h3 class="bk-metric__label">{{ title }}</h3>
    <p v-if="error" class="bk-metric__error" role="alert">{{ t('chart.error') }}</p>
    <template v-else>
      <p class="bk-metric__value">
        {{ display }}
        <span v-if="status?.label" class="bk-metric__status" :class="`is-${status.tone}`">
          {{ status.label }}
        </span>
      </p>
      <p v-if="change !== null" class="bk-metric__delta" :class="tone && `is-${tone}`">
        <span aria-hidden="true">{{ arrows[direction] }}</span>
        <span class="bk-visually-hidden">{{ t(`chart.${direction}`) }}</span>
        {{ formatDelta(change) }}
        <span v-if="period" class="bk-metric__period">{{ period }}</span>
      </p>
      <div v-if="completion !== null" class="bk-metric__target">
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
        <span class="bk-metric__period">
          {{ t('chart.completion') }} {{ formatPercent(completion, { precision: 0 }) }}
        </span>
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
