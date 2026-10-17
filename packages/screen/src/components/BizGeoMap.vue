<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { MapChart } from 'echarts/charts'
import { VisualMapComponent } from 'echarts/components'
import { BizChart, registerCharts, useChartEnv } from '@bizkit/charts'
import { formatMetric, type MetricInput, type RankItem } from '@bizkit/charts-core'
import { mix } from '@bizkit/theme'
import { loadMap, type GeoJsonLoader } from '../maps'

const props = withDefaults(
  defineProps<{
    /** Values by region name, matching the GeoJSON feature names. */
    data: readonly RankItem[]
    metric?: MetricInput
    /** Overrides the loader set with `setGeoJsonLoader`. */
    loader?: GeoJsonLoader
    height?: number | string
    /** Clicking a region opens its own map when the loader has one. */
    drillDown?: boolean
    ariaLabel?: string
  }>(),
  { metric: undefined, loader: undefined, height: '100%', drillDown: false, ariaLabel: undefined }
)
const emit = defineEmits<{ drill: [name: string] }>()
/** The map shown; drilling down and back update it, so bind it to load each level's data. */
const map = defineModel<string>('map', { required: true })

registerCharts(MapChart, VisualMapComponent)

const { t, tokens } = useChartEnv()
const trail = shallowRef([map.value])
const ready = shallowRef<string>()
const loading = shallowRef(true)
const failed = shallowRef(false)

watch(
  map,
  async (name) => {
    if (trail.value.at(-1) !== name) trail.value = [name]
    loading.value = true
    failed.value = false
    try {
      if (!(await loadMap(name, props.loader))) throw new Error(`No map data for "${name}"`)
      if (map.value === name) ready.value = name
    } catch {
      if (map.value === name) failed.value = true
    } finally {
      if (map.value === name) loading.value = false
    }
  },
  { immediate: true }
)

const escape = (value: unknown) =>
  String(value ?? '').replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`)
const format = (value: unknown) => formatMetric(props.metric, value, { locale: t.locale })

// Magnitude uses one hue from the surface up to the primary color, with its scale shown.
const option = computed(() => {
  if (!ready.value) return {}
  const { colorPrimary, colorBgContainer, colorBorder, colorText, colorTextSecondary } =
    tokens.value
  const values = props.data.map((item) => item.value).filter(Number.isFinite)
  const max = Math.max(1, ...values)
  return {
    aria: { enabled: true, decal: { show: false } },
    tooltip: {
      trigger: 'item',
      formatter: ({ name, value }: { name: string; value: unknown }) =>
        `${escape(name)}: ${escape(format(value))}`
    },
    visualMap: {
      type: 'continuous',
      min: 0,
      max,
      left: 16,
      bottom: 16,
      itemHeight: 120,
      calculable: false,
      text: [format(max), format(0)],
      inRange: { color: [mix(colorPrimary, colorBgContainer, 0.82), colorPrimary] },
      textStyle: { color: colorTextSecondary }
    },
    series: [
      {
        type: 'map',
        map: ready.value,
        roam: false,
        data: props.data.map(({ name, value }) => ({ name, value })),
        label: { show: false },
        selectedMode: false,
        itemStyle: { areaColor: mix(colorBorder, colorBgContainer, 0.5), borderColor: colorBorder },
        emphasis: {
          label: { show: true, color: colorText },
          itemStyle: { areaColor: colorPrimary }
        }
      }
    ]
  }
})

async function drill(params: unknown) {
  const name = (params as { name?: string }).name
  if (!props.drillDown || !name || loading.value) return
  try {
    if (!(await loadMap(name, props.loader))) return
  } catch {
    return
  }
  trail.value = [...trail.value, name]
  map.value = name
  emit('drill', name)
}

function back() {
  trail.value = trail.value.slice(0, -1)
  map.value = trail.value.at(-1)!
}
</script>

<template>
  <div class="bk-geo-map" :style="{ height: typeof height === 'number' ? `${height}px` : height }">
    <BizChart
      :option="option"
      height="100%"
      :lazy="false"
      :loading="loading"
      :error="failed ? t('screen.mapError') : undefined"
      :aria-label="ariaLabel ?? map"
      not-merge
      @click="drill"
    />
    <div v-if="trail.length > 1" class="bk-geo-map__trail">
      <button type="button" class="bk-screen-button" @click="back">{{ t('screen.back') }}</button>
      <span>{{ trail.join(' / ') }}</span>
    </div>
  </div>
</template>
