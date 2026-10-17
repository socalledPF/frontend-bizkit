<script setup lang="ts">
import { computed } from 'vue'
import { createRankOption, type MetricInput, type RankItem } from '@bizkit/charts-core'
import { useChartEnv } from '../context'
import BizChart from './BizChart.vue'

const props = withDefaults(
  defineProps<{
    data: readonly RankItem[]
    metric?: MetricInput
    /** Default 10. */
    topN?: number
    /** Sum the items past `topN` into an "Others" bar; default true. */
    others?: boolean
    /** Defaults to fit every bar. */
    height?: number | string
    loading?: boolean
    error?: unknown
    ariaLabel?: string
  }>(),
  {
    metric: undefined,
    topN: 10,
    others: true,
    height: undefined,
    loading: false,
    error: undefined,
    ariaLabel: undefined
  }
)

const { t } = useChartEnv()
const option = computed(() =>
  createRankOption({
    data: props.data,
    metric: props.metric,
    topN: props.topN,
    othersLabel: props.others ? t('chart.others') : undefined,
    locale: t.locale
  })
)
const rows = computed(() => Math.min(props.data.length, props.topN + (props.others ? 1 : 0)))
</script>

<template>
  <BizChart
    :option="option"
    :height="height ?? Math.max(120, rows * 32 + 16)"
    :loading="loading"
    :error="error"
    :empty="!loading && data.length === 0"
    :aria-label="ariaLabel"
    not-merge
  />
</template>
