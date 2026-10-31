<script setup lang="ts">
import {
  computed,
  inject,
  markRaw,
  onBeforeUnmount,
  onMounted,
  shallowRef,
  useTemplateRef,
  watch
} from 'vue'
import type { EChartsCoreOption, EChartsType } from 'echarts/core'
import { toEChartsTheme } from '@hotshoe/theme'
import { useChartEnv } from '../context'
import { initChart } from '../echarts'
import { CHART_PANEL_KEY, type ChartHandle } from '../panel'

const props = withDefaults(
  defineProps<{
    /** An ECharts option. Pass a new object to update, e.g. from a `computed`. */
    option: object
    /** Pixels or a CSS length; leave room for axis labels. */
    height?: number | string
    renderer?: 'canvas' | 'svg'
    /** Keeps the current chart visible but dimmed while new data loads. */
    loading?: boolean
    empty?: boolean
    error?: unknown
    /**
     * The chart's accessible name; describe what it shows. Without it ECharts generates a
     * description from the data.
     */
    ariaLabel?: string
    /** Replace instead of merging the option, e.g. when series are removed. */
    notMerge?: boolean
    /** Create the chart only when it scrolls into view; default true. */
    lazy?: boolean
  }>(),
  {
    height: 320,
    renderer: 'canvas',
    loading: false,
    empty: false,
    error: undefined,
    ariaLabel: undefined,
    notMerge: false,
    lazy: true
  }
)
const emit = defineEmits<{
  ready: [chart: EChartsType]
  click: [params: unknown]
}>()

const { t, tokens, init } = useChartEnv()
const panel = inject(CHART_PANEL_KEY, null)
const root = useTemplateRef<HTMLElement>('root')
const canvas = useTemplateRef<HTMLElement>('canvas')
const chart = shallowRef<EChartsType>()
const drawn = shallowRef(false)
const theme = computed(() => toEChartsTheme(tokens.value))
const cssHeight = computed(() =>
  typeof props.height === 'number' ? `${props.height}px` : props.height
)
// Only the first load shows a message; later reloads dim the chart instead of flashing.
const state = computed(() => {
  if (props.error) {
    return {
      kind: 'error',
      text: typeof props.error === 'string' ? props.error : t('chart.error')
    }
  }
  if (props.loading && !drawn.value) return { kind: 'loading', text: t('common.loading') }
  if (props.empty) return { kind: 'empty', text: t('common.empty') }
  return undefined
})

let resizeObserver: ResizeObserver | undefined
let visibilityObserver: IntersectionObserver | undefined
let frame = 0

// ECharts' aria support writes the container's aria-label itself, so the name goes in as its
// description; otherwise ours would be replaced by the generated one.
function labelled(option: object): EChartsCoreOption {
  if (!props.ariaLabel) return option as EChartsCoreOption
  const aria = (option as { aria?: { label?: object } }).aria
  return {
    ...option,
    aria: { ...aria, enabled: true, label: { ...aria?.label, description: props.ariaLabel } }
  }
}

function apply() {
  const instance = chart.value
  if (!instance) return
  if (props.empty || props.error) {
    instance.clear()
    drawn.value = false
    return
  }
  instance.setOption(labelled(props.option), { notMerge: props.notMerge })
  drawn.value = true
}

function create() {
  if (!canvas.value || chart.value) return
  const instance = markRaw(
    initChart(canvas.value, theme.value, { renderer: props.renderer, ...init.value })
  )
  instance.on('click', (params) => emit('click', params))
  chart.value = instance
  apply()
  emit('ready', instance)
}

function dispose() {
  chart.value?.dispose()
  chart.value = undefined
}

function resize() {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => chart.value?.resize())
}

const handle: ChartHandle = {
  resize: () => chart.value?.resize(),
  toDataURL: () =>
    chart.value?.getDataURL({
      type: 'png',
      pixelRatio: 2,
      backgroundColor: tokens.value.colorBgContainer
    })
}

watch(() => props.option, apply)
watch([() => props.empty, () => props.error, () => props.ariaLabel], apply)
// ECharts fixes the theme, renderer and pixel ratio at init, so changing them recreates it.
watch([theme, () => props.renderer, () => init.value.devicePixelRatio], () => {
  if (!chart.value) return
  dispose()
  create()
})

onMounted(() => {
  if (props.lazy && typeof IntersectionObserver !== 'undefined') {
    visibilityObserver = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      visibilityObserver?.disconnect()
      create()
    })
    visibilityObserver.observe(root.value!)
  } else {
    create()
  }
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(root.value!)
  }
  panel?.register(handle)
})

onBeforeUnmount(() => {
  visibilityObserver?.disconnect()
  resizeObserver?.disconnect()
  cancelAnimationFrame(frame)
  panel?.register(undefined)
  dispose()
})

defineExpose({ getInstance: () => chart.value, ...handle })
</script>

<template>
  <div
    ref="root"
    class="hs-chart"
    :class="{ 'hs-chart--busy': loading && drawn }"
    :style="{ height: cssHeight }"
    :aria-busy="loading"
  >
    <div ref="canvas" class="hs-chart__canvas" role="img" :aria-label="ariaLabel" />
    <div
      v-if="state"
      class="hs-chart__state"
      :class="`hs-chart__state--${state.kind}`"
      :role="state.kind === 'error' ? 'alert' : undefined"
    >
      <slot :name="state.kind" :text="state.text">{{ state.text }}</slot>
    </div>
  </div>
</template>
