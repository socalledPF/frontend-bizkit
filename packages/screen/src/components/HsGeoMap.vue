<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { EffectScatterChart, MapChart, ScatterChart } from 'echarts/charts'
import { GeoComponent, VisualMapComponent } from 'echarts/components'
import { HsChart, registerCharts, useChartEnv } from '@hotshoe/charts'
import { formatMetric, type MetricInput, type RankItem } from '@hotshoe/charts-core'
import { chartColors, isDarkTheme, mix } from '@hotshoe/theme'
import { loadMap, type GeoJsonLoader } from '../maps'
import { reducedMotion } from '../motion'
import type { MapPoint } from '../types'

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
    /** Writes each region's name and value on the map. */
    labels?: boolean
    /** Spots drawn over the regions, e.g. stores with new orders; they pulse unless motion is reduced. */
    points?: readonly MapPoint[]
    ariaLabel?: string
  }>(),
  {
    metric: undefined,
    loader: undefined,
    height: '100%',
    drillDown: false,
    labels: false,
    points: () => [],
    ariaLabel: undefined
  }
)
const emit = defineEmits<{ drill: [name: string] }>()
/** The map shown; drilling down and back update it, so bind it to load each level's data. */
const map = defineModel<string>('map', { required: true })

registerCharts(MapChart, EffectScatterChart, ScatterChart, GeoComponent, VisualMapComponent)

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

// Rich-text labels treat braces and bars as markup.
const plain = (value: string) => value.replace(/[{}|]/g, '')

// Magnitude uses one hue from the surface up to the primary color, with its scale shown.
const option = computed(() => {
  if (!ready.value) return {}
  const { colorPrimary, colorBgContainer, colorBorder, colorText, colorTextSecondary } =
    tokens.value
  const values = props.data.map((item) => item.value).filter(Number.isFinite)
  const max = Math.max(1, ...values)
  // Points take a categorical hue that stands apart from the blue regions; status colors stay
  // reserved for status.
  const pointColor = chartColors[isDarkTheme(tokens.value) ? 'dark' : 'light'][3]
  const pulse = !reducedMotion()
  return {
    aria: { enabled: true, decal: { show: false } },
    tooltip: {
      trigger: 'item',
      formatter: ({ name, value }: { name: string; value: unknown }) =>
        `${escape(name)}: ${escape(format(value))}`
    },
    visualMap: {
      type: 'continuous',
      seriesIndex: 0,
      min: 0,
      max,
      orient: 'horizontal',
      left: 16,
      bottom: 16,
      itemWidth: 10,
      itemHeight: 160,
      calculable: false,
      text: [format(max), format(0)],
      inRange: { color: [mix(colorPrimary, colorBgContainer, 0.82), colorPrimary] },
      textStyle: { color: colorTextSecondary }
    },
    // An invisible copy of the map gives the points their coordinates; both use the default
    // layout, so they line up with the regions.
    geo: props.points.length
      ? {
          map: ready.value,
          roam: false,
          silent: true,
          label: { show: false },
          itemStyle: { areaColor: 'transparent', borderWidth: 0 },
          emphasis: { disabled: true },
          tooltip: { show: false }
        }
      : undefined,
    series: [
      {
        type: 'map',
        map: ready.value,
        roam: false,
        data: props.data.map(({ name, value }) => ({ name, value })),
        label: props.labels
          ? {
              show: true,
              // Regions without a value show their name only, not a dash.
              formatter: ({ name, value }: { name: string; value: unknown }) =>
                Number.isFinite(value)
                  ? `{name|${plain(name)}}\n{value|${plain(format(value))}}`
                  : `{name|${plain(name)}}`,
              textBorderColor: colorBgContainer,
              textBorderWidth: 2,
              rich: {
                name: { color: colorText, fontSize: 15, fontWeight: 600, lineHeight: 20 },
                value: { color: colorText, fontSize: 12, lineHeight: 16 }
              }
            }
          : { show: false },
        selectedMode: false,
        itemStyle: {
          areaColor: mix(colorBorder, colorBgContainer, 0.5),
          borderColor: colorBgContainer,
          borderWidth: 1.5
        },
        emphasis: {
          label: { show: true, color: colorText },
          itemStyle: {
            areaColor: mix(colorPrimary, colorText, 0.25),
            borderColor: colorText,
            borderWidth: 1.5
          }
        }
      },
      props.points.length && {
        type: pulse ? 'effectScatter' : 'scatter',
        coordinateSystem: 'geo',
        data: props.points.map(({ name, coord }) => ({ name, value: [...coord] })),
        symbolSize: 8,
        rippleEffect: { scale: 3.5, brushType: 'stroke', period: 3 },
        itemStyle: { color: pointColor },
        tooltip: { formatter: ({ name }: { name: string }) => escape(name) },
        z: 3
      }
    ].filter(Boolean)
  }
})

async function drill(params: unknown) {
  const { name, seriesType } = params as { name?: string; seriesType?: string }
  // Only regions drill down; a click on a point is not a map name.
  if (!props.drillDown || !name || loading.value || (seriesType && seriesType !== 'map')) return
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
  <div class="hs-geo-map" :style="{ height: typeof height === 'number' ? `${height}px` : height }">
    <HsChart
      :option="option"
      height="100%"
      :lazy="false"
      :loading="loading"
      :error="failed ? t('screen.mapError') : undefined"
      :aria-label="ariaLabel ?? map"
      not-merge
      @click="drill"
    />
    <div v-if="trail.length > 1" class="hs-geo-map__trail">
      <button type="button" class="hs-screen-button" @click="back">{{ t('screen.back') }}</button>
      <span>{{ trail.join(' / ') }}</span>
    </div>
  </div>
</template>
