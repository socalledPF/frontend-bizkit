<script setup lang="ts">
import { useId } from 'vue'

withDefaults(
  defineProps<{
    title?: string
    /** `corner` brackets, a top `line`, or `plain`. */
    variant?: 'corner' | 'line' | 'plain'
    /** CSS flex-grow within its column; default 1. */
    grow?: number
  }>(),
  { title: undefined, variant: 'corner', grow: 1 }
)

const titleId = useId()
</script>

<template>
  <section
    class="bk-screen-panel"
    :class="`bk-screen-panel--${variant}`"
    :style="{ flexGrow: grow }"
    :aria-labelledby="title ? titleId : undefined"
  >
    <template v-if="variant === 'corner'">
      <span class="bk-screen-panel__corner is-top-left" aria-hidden="true" />
      <span class="bk-screen-panel__corner is-top-right" aria-hidden="true" />
      <span class="bk-screen-panel__corner is-bottom-left" aria-hidden="true" />
      <span class="bk-screen-panel__corner is-bottom-right" aria-hidden="true" />
    </template>
    <header v-if="title || $slots.extra" class="bk-screen-panel__header">
      <h2 v-if="title" :id="titleId" class="bk-screen-panel__title">{{ title }}</h2>
      <slot name="extra" />
    </header>
    <div class="bk-screen-panel__body"><slot /></div>
  </section>
</template>
