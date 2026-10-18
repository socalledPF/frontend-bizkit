<script setup lang="ts">
import { computed, useId, useTemplateRef } from 'vue'
import { useElementSize } from '../size'
import type { ScreenPanelVariant } from '../types'

const props = withDefaults(
  defineProps<{
    title?: string
    variant?: ScreenPanelVariant
    /** CSS flex-grow within its column; default 1. */
    grow?: number
  }>(),
  { title: undefined, variant: 'corner', grow: 1 }
)

const titleId = useId()
const gradientId = `bk-screen-panel-${useId()}`
const root = useTemplateRef<HTMLElement>('root')
const heading = useTemplateRef<HTMLElement>('heading')
const size = useElementSize(root)
const titleSize = useElementSize(heading)
const corners = computed(() => ['corner', 'glow', 'double'].includes(props.variant))

// Cut corners and the title plate follow the measured size, so their angles never stretch.
const frame = computed(() => {
  const { width: w, height: h } = size.value
  if (!w || !h) return undefined
  if (props.variant === 'notch') {
    const cut = 12
    const run = 24
    const o = 0.5
    const i = 1
    return {
      outline: `M ${cut} ${o} H ${w - cut} L ${w - o} ${cut} V ${h - cut} L ${w - cut} ${h - o} H ${cut} L ${o} ${h - cut} V ${cut} Z`,
      accents: [
        `M ${i} ${cut + run} V ${cut} L ${cut} ${i} H ${cut + run}`,
        `M ${w - cut - run} ${i} H ${w - cut} L ${w - i} ${cut} V ${cut + run}`,
        `M ${w - i} ${h - cut - run} V ${h - cut} L ${w - cut} ${h - i} H ${w - cut - run}`,
        `M ${cut + run} ${h - i} H ${cut} L ${i} ${h - cut} V ${h - cut - run}`
      ]
    }
  }
  if (props.variant === 'tab') {
    const plate = Math.min(w - 40, Math.max(160, titleSize.value.width + 72))
    const x = (w - plate) / 2
    const depth = 34
    const slope = 16
    return {
      plate: `M ${x} 0 H ${x + plate} L ${x + plate - slope} ${depth} H ${x + slope} Z`,
      accents: [
        `M ${x + slope} ${depth} H ${x + plate - slope}`,
        `M ${x - 34} 1 H ${x - 6}`,
        `M ${x + plate + 6} 1 H ${x + plate + 34}`
      ]
    }
  }
  return undefined
})
</script>

<template>
  <section
    ref="root"
    class="bk-screen-panel"
    :class="`bk-screen-panel--${variant}`"
    :style="{ flexGrow: grow }"
    :aria-labelledby="title ? titleId : undefined"
  >
    <svg v-if="frame" class="bk-screen-panel__frame" aria-hidden="true">
      <defs v-if="variant === 'tab'">
        <linearGradient :id="gradientId" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" class="bk-screen-panel__stop" style="stop-opacity: 0.5" />
          <stop offset="1" class="bk-screen-panel__stop" style="stop-opacity: 0.12" />
        </linearGradient>
      </defs>
      <path v-if="frame.outline" class="bk-screen-panel__outline" :d="frame.outline" />
      <path v-if="frame.plate" :d="frame.plate" :fill="`url(#${gradientId})`" />
      <path
        v-for="(accent, index) in frame.accents"
        :key="index"
        class="bk-screen-panel__accent"
        :d="accent"
      />
    </svg>
    <template v-if="corners">
      <span class="bk-screen-panel__corner is-top-left" aria-hidden="true" />
      <span class="bk-screen-panel__corner is-top-right" aria-hidden="true" />
      <span class="bk-screen-panel__corner is-bottom-left" aria-hidden="true" />
      <span class="bk-screen-panel__corner is-bottom-right" aria-hidden="true" />
    </template>
    <header v-if="title || $slots.extra" class="bk-screen-panel__header">
      <h2 v-if="title" :id="titleId" ref="heading" class="bk-screen-panel__title">{{ title }}</h2>
      <div v-if="$slots.extra" class="bk-screen-panel__extra"><slot name="extra" /></div>
    </header>
    <div class="bk-screen-panel__body"><slot /></div>
  </section>
</template>
