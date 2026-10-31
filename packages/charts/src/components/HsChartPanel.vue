<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  provide,
  shallowRef,
  useId,
  useTemplateRef
} from 'vue'
import type { ChartTable } from '@hotshoe/charts-core'
import { formatDate } from '@hotshoe/utils'
import { useChartEnv } from '../context'
import { CHART_PANEL_KEY, type ChartHandle } from '../panel'
import ChartTableView from './ChartTableView.vue'

const props = withDefaults(
  defineProps<{
    title: string
    description?: string
    /** The chart's data as a table, e.g. from `trendTable`; enables the table view. */
    table?: ChartTable
    /** Shows a refresh button that emits `refresh`. */
    refreshable?: boolean
    loading?: boolean
    /** When the data was loaded, e.g. `useChartData().updatedAt`. */
    updatedAt?: number | Date
    downloadable?: boolean
    fullscreen?: boolean
  }>(),
  {
    description: undefined,
    table: undefined,
    refreshable: false,
    loading: false,
    updatedAt: undefined,
    downloadable: true,
    fullscreen: true
  }
)
const emit = defineEmits<{ refresh: [] }>()
const view = defineModel<'chart' | 'table'>('view', { default: 'chart' })

const { t } = useChartEnv()
const titleId = useId()
const panel = useTemplateRef<HTMLElement>('panel')
const handle = shallowRef<ChartHandle>()
const expanded = shallowRef(false)
const canFullscreen = shallowRef(false)
const updated = computed(() =>
  props.updatedAt === undefined
    ? undefined
    : t('chart.updatedAt', { time: formatDate(props.updatedAt, 'HH:mm:ss') })
)

provide(CHART_PANEL_KEY, { register: (next) => (handle.value = next) })

function download() {
  const url = handle.value?.toDataURL()
  if (!url) return
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${props.title}.png`
  anchor.click()
}

function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen()
  else void panel.value?.requestFullscreen()
}

function syncFullscreen() {
  expanded.value = document.fullscreenElement === panel.value
}

onMounted(() => {
  canFullscreen.value = Boolean(document.fullscreenEnabled)
  document.addEventListener('fullscreenchange', syncFullscreen)
})
onBeforeUnmount(() => document.removeEventListener('fullscreenchange', syncFullscreen))
</script>

<template>
  <section ref="panel" class="hs-chart-panel" :aria-labelledby="titleId">
    <header class="hs-chart-panel__header">
      <div>
        <h3 :id="titleId" class="hs-chart-panel__title">{{ title }}</h3>
        <p v-if="description" class="hs-chart-panel__description">{{ description }}</p>
      </div>
      <div class="hs-chart-panel__tools">
        <span v-if="updated" class="hs-chart-panel__updated">{{ updated }}</span>
        <div v-if="table" class="hs-chart-panel__views">
          <button
            type="button"
            class="hs-chart-panel__view"
            :aria-pressed="view === 'chart'"
            @click="view = 'chart'"
          >
            {{ t('chart.chartView') }}
          </button>
          <button
            type="button"
            class="hs-chart-panel__view"
            :aria-pressed="view === 'table'"
            @click="view = 'table'"
          >
            {{ t('chart.tableView') }}
          </button>
        </div>
        <button
          v-if="refreshable"
          type="button"
          class="hs-chart-panel__tool"
          :class="{ 'is-loading': loading }"
          :aria-label="t('chart.refresh')"
          :title="t('chart.refresh')"
          :disabled="loading"
          @click="emit('refresh')"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 12a9 9 0 0 1 15.7-6L21 8" />
            <path d="M21 3v5h-5" />
            <path d="M21 12a9 9 0 0 1-15.7 6L3 16" />
            <path d="M8 16H3v5" />
          </svg>
        </button>
        <button
          v-if="downloadable && view === 'chart'"
          type="button"
          class="hs-chart-panel__tool"
          :aria-label="t('chart.download')"
          :title="t('chart.download')"
          @click="download"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <path d="m7 10 5 5 5-5" />
            <path d="M12 15V3" />
          </svg>
        </button>
        <button
          v-if="fullscreen && canFullscreen"
          type="button"
          class="hs-chart-panel__tool"
          :aria-label="expanded ? t('chart.exitFullscreen') : t('chart.fullscreen')"
          :title="expanded ? t('chart.exitFullscreen') : t('chart.fullscreen')"
          @click="toggleFullscreen"
        >
          <svg v-if="expanded" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 3v3a2 2 0 0 1-2 2H3" />
            <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
            <path d="M3 16h3a2 2 0 0 1 2 2v3" />
            <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
          </svg>
          <svg v-else viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 3H5a2 2 0 0 0-2 2v3" />
            <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
            <path d="M3 16v3a2 2 0 0 0 2 2h3" />
            <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
          </svg>
        </button>
      </div>
    </header>
    <div class="hs-chart-panel__body">
      <!-- Kept mounted while the table shows, so switching back does not rebuild the chart. -->
      <div v-show="view === 'chart'" class="hs-chart-panel__chart"><slot /></div>
      <ChartTableView v-if="view === 'table' && table" :source="table" />
    </div>
    <slot name="footer" />
  </section>
</template>
