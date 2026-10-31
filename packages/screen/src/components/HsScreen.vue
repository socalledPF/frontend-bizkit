<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef } from 'vue'
import { provideChartInit, provideChartTheme } from '@hotshoe/charts'
import { screenTokens, toCssVars, type ThemeTokens } from '@hotshoe/theme'
import { layoutStage, stagePixelRatio, type ScaleMode, type StageLayout } from '../stage'

const props = withDefaults(
  defineProps<{
    /** Design width in pixels, as in the design file. */
    width?: number
    height?: number
    /** Default `fit`: keep the aspect ratio and center the canvas. */
    mode?: ScaleMode
    /** Theme for the screen and its charts; default the dark screen tokens. */
    tokens?: ThemeTokens
  }>(),
  { width: 1920, height: 1080, mode: 'fit', tokens: () => screenTokens }
)

const root = useTemplateRef<HTMLElement>('root')
const viewport = shallowRef({ width: 0, height: 0 })
const fullscreen = shallowRef(false)
const layout = computed<StageLayout>(() =>
  layoutStage(viewport.value, { width: props.width, height: props.height }, props.mode)
)
const deviceRatio = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1
const stageStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  transform: `translate(${layout.value.left}px, ${layout.value.top}px) scale(${layout.value.scaleX}, ${layout.value.scaleY})`
}))
// `width` and `height` modes may overflow in one direction; let that side scroll.
const rootStyle = computed(() => ({
  ...toCssVars(props.tokens),
  overflowX: props.mode === 'height' ? ('auto' as const) : ('hidden' as const),
  overflowY: props.mode === 'width' ? ('auto' as const) : ('hidden' as const)
}))
const spacer = computed(() =>
  props.mode === 'width' || props.mode === 'height'
    ? {
        width: `${props.width * layout.value.scaleX}px`,
        height: `${props.height * layout.value.scaleY}px`
      }
    : undefined
)

provideChartTheme(() => props.tokens)
provideChartInit(() => ({ devicePixelRatio: stagePixelRatio(layout.value, deviceRatio) }))

let observer: ResizeObserver | undefined

function measure() {
  if (!root.value) return
  viewport.value = { width: root.value.clientWidth, height: root.value.clientHeight }
}

function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen()
  else void root.value?.requestFullscreen()
}

function syncFullscreen() {
  fullscreen.value = document.fullscreenElement === root.value
}

onMounted(() => {
  measure()
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(measure)
    observer.observe(root.value!)
  } else {
    window.addEventListener('resize', measure)
  }
  document.addEventListener('fullscreenchange', syncFullscreen)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  window.removeEventListener('resize', measure)
  document.removeEventListener('fullscreenchange', syncFullscreen)
})

defineExpose({ toggleFullscreen, layout })
</script>

<template>
  <div ref="root" class="hs-screen" :style="rootStyle">
    <div v-if="spacer" class="hs-screen__spacer" :style="spacer" />
    <div class="hs-screen__stage" :style="stageStyle" :data-scale="layout.scaleX.toFixed(4)">
      <slot :layout="layout" :fullscreen="fullscreen" :toggle-fullscreen="toggleFullscreen" />
    </div>
  </div>
</template>
