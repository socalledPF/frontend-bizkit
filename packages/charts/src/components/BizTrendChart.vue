<script setup lang="ts">
import { computed } from 'vue'
import {
  createTrendOption,
  type ChartRow,
  type MetricInput,
  type TrendSeries
} from '@bizkit/charts-core'
import { useChartEnv } from '../context'
import BizChart from './BizChart.vue'

const props = withDefaults(
  defineProps<{
    data: readonly ChartRow[]
    /** Field holding the x-axis category, e.g. a date. */
    dimension: string
    /** Series sharing one value axis; chart measures of different scale separately. */
    series: readonly TrendSeries[]
    /** Metrics by series key, for labels and formatting. */
    metrics?: Readonly<Record<string, MetricInput | undefined>>
    height?: number | string
    loading?: boolean
    error?: unknown
    ariaLabel?: string
    /** Show a zoom slider past this many points; default 30. */
    zoomFrom?: number
  }>(),
  {
    metrics: () => ({}),
    height: 320,
    loading: false,
    error: undefined,
    ariaLabel: undefined,
    zoomFrom: 30
  }
)

const { t } = useChartEnv()
const option = computed(() =>
  createTrendOption({
    data: props.data,
    dimension: props.dimension,
    series: props.series,
    metrics: props.metrics,
    zoomFrom: props.zoomFrom,
    locale: t.locale
  })
)
</script>

<template>
  <BizChart
    :option="option"
    :height="height"
    :loading="loading"
    :error="error"
    :empty="!loading && data.length === 0"
    :aria-label="ariaLabel"
    not-merge
  />
</template>
