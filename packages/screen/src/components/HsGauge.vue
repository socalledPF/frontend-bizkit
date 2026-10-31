<script setup lang="ts">
import { computed } from 'vue'
import { GaugeChart } from 'echarts/charts'
import { HsChart, registerCharts, useChartEnv } from '@hotshoe/charts'
import { createGaugeOption, metricThreshold, type MetricInput } from '@hotshoe/charts-core'
import { mix, type ThemeTokens } from '@hotshoe/theme'

const props = withDefaults(
  defineProps<{
    value: number | null | undefined
    metric?: MetricInput
    min?: number
    /** Default 100, or 1 for percent metrics. */
    max?: number
    height?: number | string
    ariaLabel?: string
  }>(),
  { metric: undefined, min: 0, max: undefined, height: 200, ariaLabel: undefined }
)

registerCharts(GaugeChart)

const { t, tokens } = useChartEnv()
const status = computed(() => metricThreshold(props.metric, props.value))
const toneColors: Record<string, keyof ThemeTokens> = {
  success: 'colorSuccess',
  warning: 'colorWarning',
  danger: 'colorDanger'
}
// The fill carries the status; the track is a lighter step of the same hue.
const color = computed(
  () => tokens.value[toneColors[status.value?.tone ?? ''] ?? 'colorPrimary'] as string
)
const option = computed(() =>
  createGaugeOption({
    value: props.value,
    metric: props.metric,
    min: props.min,
    max: props.max,
    color: color.value,
    trackColor: mix(color.value, tokens.value.colorBgContainer, 0.78),
    locale: t.locale
  })
)
</script>

<template>
  <div class="hs-gauge">
    <HsChart
      :option="option"
      :height="height"
      :lazy="false"
      :aria-label="ariaLabel ?? metric?.label"
    />
    <p v-if="status?.label" class="hs-gauge__status" :class="`is-${status.tone}`">
      {{ status.label }}
    </p>
  </div>
</template>
