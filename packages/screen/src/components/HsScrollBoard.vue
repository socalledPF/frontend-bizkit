<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import type { Recordable } from '@hotshoe/shared'
import { useChartEnv } from '@hotshoe/charts'
import { formatMetric } from '@hotshoe/charts-core'
import { reducedMotion } from '../motion'
import type { ScrollColumn } from '../types'

const props = withDefaults(
  defineProps<{
    columns: readonly ScrollColumn[]
    rows: readonly Recordable[]
    /** Field identifying a row; defaults to its position. */
    rowKey?: string
    visibleRows?: number
    /** Pixels. */
    rowHeight?: number
    /** Milliseconds between steps; hovering or focusing the board pauses it. */
    interval?: number
    /** Prefix a rank column, highlighting the top three. */
    rank?: boolean
    ariaLabel?: string
  }>(),
  {
    rowKey: undefined,
    visibleRows: 5,
    rowHeight: 44,
    interval: 2500,
    rank: false,
    ariaLabel: undefined
  }
)

const slide = 480
const { t } = useChartEnv()
const offset = shallowRef(0)
const sliding = shallowRef(false)
const paused = shallowRef(false)
const scrolling = computed(() => props.rows.length > props.visibleRows)
// Only the visible rows plus the one sliding in are rendered, however long the list is.
const visible = computed(() => {
  const count = props.rows.length
  if (!scrolling.value) return props.rows.map((row, index) => ({ row, index }))
  return Array.from({ length: props.visibleRows + 1 }, (_, step) => {
    const index = (offset.value + step) % count
    return { row: props.rows[index], index }
  })
})
const template = computed(() =>
  [props.rank && '64px', ...props.columns.map((column) => column.width ?? '1fr')]
    .filter(Boolean)
    .join(' ')
)
const alignOf = (column: ScrollColumn) => column.align ?? (column.metric ? 'right' : 'left')
const cell = (column: ScrollColumn, row: Recordable) =>
  column.metric
    ? formatMetric(column.metric, row[column.key], { locale: t.locale })
    : String(row[column.key] ?? '-')
const keyOf = (item: { row: Recordable; index: number }) =>
  props.rowKey ? String(item.row[props.rowKey]) : item.index

let timer: ReturnType<typeof setInterval> | undefined
let settle: ReturnType<typeof setTimeout> | undefined

function step() {
  if (paused.value || sliding.value || !scrolling.value) return
  const advance = () => {
    // The rows may have gone while the board was sliding.
    const count = props.rows.length
    offset.value = count ? (offset.value + 1) % count : 0
  }
  if (reducedMotion()) {
    advance()
    return
  }
  sliding.value = true
  settle = setTimeout(() => {
    advance()
    sliding.value = false
  }, slide)
}

watch(
  () => props.rows.length,
  (count) => {
    if (offset.value >= count) offset.value = 0
  }
)
onMounted(() => (timer = setInterval(step, props.interval)))
onBeforeUnmount(() => {
  clearInterval(timer)
  clearTimeout(settle)
})
</script>

<template>
  <div
    class="hs-scroll-board"
    role="table"
    :aria-label="ariaLabel"
    :style="{ '--hs-row-height': `${rowHeight}px`, '--hs-columns': template }"
    @mouseenter="paused = true"
    @mouseleave="paused = false"
    @focusin="paused = true"
    @focusout="paused = false"
  >
    <div class="hs-scroll-board__row hs-scroll-board__head" role="row">
      <span v-if="rank" role="columnheader">{{ t('screen.rank') }}</span>
      <span
        v-for="column in columns"
        :key="column.key"
        role="columnheader"
        :style="{ textAlign: alignOf(column) }"
        >{{ column.label }}</span
      >
    </div>
    <div class="hs-scroll-board__viewport" :style="{ height: `${visibleRows * rowHeight}px` }">
      <div
        class="hs-scroll-board__track"
        :class="{ 'is-sliding': sliding }"
        :style="{ transitionDuration: `${slide}ms` }"
      >
        <div
          v-for="item in visible"
          :key="keyOf(item)"
          class="hs-scroll-board__row"
          role="row"
          :data-index="item.index"
        >
          <span v-if="rank" role="cell">
            <span class="hs-scroll-board__rank" :class="{ 'is-top': item.index < 3 }">
              {{ item.index + 1 }}
            </span>
          </span>
          <span
            v-for="column in columns"
            :key="column.key"
            role="cell"
            :style="{ textAlign: alignOf(column) }"
            ><slot
              :name="`cell-${column.key}`"
              v-bind="{ row: item.row, index: item.index, text: cell(column, item.row) }"
              >{{ cell(column, item.row) }}</slot
            ></span
          >
        </div>
      </div>
    </div>
  </div>
</template>
