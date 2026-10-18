<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef, useId, useTemplateRef } from 'vue'

const props = withDefaults(
  defineProps<{
    title: string
    /** Width of the center title plate, in pixels. */
    titleWidth?: number
  }>(),
  { titleWidth: 640 }
)

const root = useTemplateRef<HTMLElement>('root')
const size = shallowRef({ width: 0, height: 0 })
const gradientId = `bk-screen-header-${useId()}`
let observer: ResizeObserver | undefined

// Drawn from the measured size rather than a stretched viewBox, so the angled shoulders keep
// their slope at any width.
const frame = computed(() => {
  const { width, height } = size.value
  if (!width || !height) return undefined
  const center = width / 2
  const half = Math.max(80, Math.min(props.titleWidth, width - 160) / 2)
  const wing = height - 18
  const base = height - 2
  const slope = Math.min(28, height / 3)
  const left = center - half
  const right = center + half
  // Slanted bars beside the plate, fading outward; mirrored on the right.
  const chevron = (x: number, direction: 1 | -1) =>
    `M ${x} ${wing - 9} h ${12 * direction} l ${-6 * direction} 6 h ${-12 * direction} Z`
  return {
    plate: `M ${left - slope} 0 H ${right + slope} L ${right} ${wing} L ${right - slope} ${base} H ${left + slope} L ${left} ${wing} Z`,
    outline: `M 1 ${wing - 12} V ${wing} H ${left} L ${left + slope} ${base} H ${right - slope} L ${right} ${wing} H ${width - 1} V ${wing - 12}`,
    accent: { x: center - 96, y: base - 2, width: 192 },
    chevrons: [0, 1, 2].flatMap((index) => [
      { d: chevron(left - 28 - index * 22, -1), opacity: 1 - index * 0.3 },
      { d: chevron(right + 28 + index * 22, 1), opacity: 1 - index * 0.3 }
    ]),
    height: wing
  }
})

function measure() {
  if (root.value) size.value = { width: root.value.clientWidth, height: root.value.clientHeight }
}

onMounted(() => {
  measure()
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(measure)
    observer.observe(root.value!)
  }
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div
    ref="root"
    class="bk-screen-header"
    :style="{ '--bk-title-width': `${titleWidth}px`, '--bk-wing': `${frame?.height ?? 0}px` }"
  >
    <svg
      v-if="frame"
      class="bk-screen-header__frame"
      :viewBox="`0 0 ${size.width} ${size.height}`"
      aria-hidden="true"
    >
      <defs>
        <linearGradient :id="gradientId" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" class="bk-screen-header__stop" style="stop-opacity: 0" />
          <stop offset="1" class="bk-screen-header__stop" style="stop-opacity: 0.24" />
        </linearGradient>
      </defs>
      <path :d="frame.plate" :fill="`url(#${gradientId})`" />
      <path class="bk-screen-header__outline" :d="frame.outline" />
      <path
        v-for="(chevron, index) in frame.chevrons"
        :key="index"
        class="bk-screen-header__chevron"
        :d="chevron.d"
        :style="{ opacity: chevron.opacity }"
      />
      <rect
        class="bk-screen-header__accent"
        :x="frame.accent.x"
        :y="frame.accent.y"
        :width="frame.accent.width"
        height="3"
        rx="1.5"
      />
    </svg>
    <div class="bk-screen-header__side is-left"><slot name="left" /></div>
    <h1 class="bk-screen-header__title">
      <slot name="title">{{ title }}</slot>
    </h1>
    <div class="bk-screen-header__side is-right"><slot name="right" /></div>
  </div>
</template>
