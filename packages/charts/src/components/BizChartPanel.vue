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
import type { ChartTable } from '@bizkit/charts-core'
import { formatDate } from '@bizkit/utils'
import { BizButton } from '@bizkit/vue'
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
  <section ref="panel" class="bk-chart-panel" :aria-labelledby="titleId">
    <header class="bk-chart-panel__header">
      <div>
        <h3 :id="titleId" class="bk-chart-panel__title">{{ title }}</h3>
        <p v-if="description" class="bk-chart-panel__description">{{ description }}</p>
      </div>
      <div class="bk-chart-panel__tools">
        <span v-if="updated" class="bk-chart-panel__updated">{{ updated }}</span>
        <BizButton
          v-if="table"
          variant="text"
          size="small"
          @click="view = view === 'chart' ? 'table' : 'chart'"
        >
          {{ view === 'chart' ? t('chart.tableView') : t('chart.chartView') }}
        </BizButton>
        <BizButton
          v-if="refreshable"
          variant="text"
          size="small"
          :loading="loading"
          @click="emit('refresh')"
        >
          {{ t('chart.refresh') }}
        </BizButton>
        <BizButton
          v-if="downloadable && view === 'chart'"
          variant="text"
          size="small"
          @click="download"
        >
          {{ t('chart.download') }}
        </BizButton>
        <BizButton
          v-if="fullscreen && canFullscreen"
          variant="text"
          size="small"
          @click="toggleFullscreen"
        >
          {{ expanded ? t('chart.exitFullscreen') : t('chart.fullscreen') }}
        </BizButton>
      </div>
    </header>
    <div class="bk-chart-panel__body">
      <!-- Kept mounted while the table shows, so switching back does not rebuild the chart. -->
      <div v-show="view === 'chart'" class="bk-chart-panel__chart"><slot /></div>
      <ChartTableView v-if="view === 'table' && table" :source="table" />
    </div>
    <slot name="footer" />
  </section>
</template>
