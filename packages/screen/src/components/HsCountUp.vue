<script setup lang="ts">
import { computed, onBeforeUnmount, shallowRef, watch } from 'vue'
import { useChartEnv } from '@hotshoe/charts'
import { formatMetric, type MetricInput } from '@hotshoe/charts-core'
import { reducedMotion } from '../motion'

const props = withDefaults(
  defineProps<{
    value: number | null | undefined
    metric?: MetricInput
    /** Milliseconds; changes count from the previous value. */
    duration?: number
    /** Draw each digit on its own tile, like a flip board. */
    tiles?: boolean
  }>(),
  { metric: undefined, duration: 1200, tiles: false }
)

const { t } = useChartEnv()
const shown = shallowRef<number | null>(null)
let frame = 0

function animate(to: number | null | undefined) {
  cancelAnimationFrame(frame)
  if (to == null || !Number.isFinite(to)) {
    shown.value = null
    return
  }
  const from = shown.value ?? 0
  if (reducedMotion() || props.duration <= 0 || from === to) {
    shown.value = to
    return
  }
  const start = performance.now()
  const step = (now: number) => {
    const progress = Math.min(1, (now - start) / props.duration)
    shown.value = progress === 1 ? to : from + (to - from) * (1 - (1 - progress) ** 3)
    if (progress < 1) frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
}

watch(() => props.value, animate, { immediate: true })
onBeforeUnmount(() => cancelAnimationFrame(frame))

const format = (value: unknown) => formatMetric(props.metric, value, { locale: t.locale })
const text = computed(() => format(shown.value))
const characters = computed(() => [...text.value].map((char) => ({ char, digit: /\d/.test(char) })))
// "¥422.6万" → "¥422.6" + "万", so the unit can be set smaller than the figure.
const parts = computed(() => {
  const match = /^(.*\d)(\D*)$/.exec(text.value)
  return match ? { figure: match[1], unit: match[2] } : { figure: text.value, unit: '' }
})
</script>

<template>
  <span class="hs-count-up" :class="{ 'hs-count-up--tiles': tiles }">
    <span aria-hidden="true">
      <template v-if="tiles">
        <span
          v-for="(item, index) in characters"
          :key="index"
          :class="item.digit ? 'hs-count-up__tile' : 'hs-count-up__mark'"
          >{{ item.char }}</span
        >
      </template>
      <template v-else
        >{{ parts.figure
        }}<span v-if="parts.unit" class="hs-count-up__unit">{{ parts.unit }}</span></template
      >
    </span>
    <span class="hs-visually-hidden">{{ format(value) }}</span>
  </span>
</template>
