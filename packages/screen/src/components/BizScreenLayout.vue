<script setup lang="ts">
import { computed, useSlots } from 'vue'

const props = withDefaults(
  defineProps<{
    /** Column tracks for the left, center and right areas. */
    columns?: string
    /** Height of the header row. */
    header?: string
    /** Height of the row under the header that spans all columns, e.g. a KPI strip. */
    top?: string
    /** Height of the footer row, when the footer slot is used. */
    footer?: string
    /** Space between areas, in pixels. */
    gap?: number
    /** Space around the layout, in pixels. */
    padding?: number
  }>(),
  { columns: '1fr 2fr 1fr', header: '96px', top: '120px', footer: '240px', gap: 16, padding: 24 }
)

const slots = useSlots()
const style = computed(() => {
  const rows = [
    slots.header && props.header,
    slots.top && props.top,
    'minmax(0, 1fr)',
    slots.footer && props.footer
  ]
  const areas = [
    slots.header && '"header header header"',
    slots.top && '"top top top"',
    '"left center right"',
    slots.footer && '"footer footer footer"'
  ]
  return {
    gridTemplateColumns: props.columns,
    gridTemplateRows: rows.filter(Boolean).join(' '),
    gridTemplateAreas: areas.filter(Boolean).join(' '),
    gap: `${props.gap}px`,
    padding: `${props.padding}px`
  }
})
</script>

<template>
  <div class="bk-screen-layout" :style="style">
    <header v-if="$slots.header" class="bk-screen-layout__area" style="grid-area: header">
      <slot name="header" />
    </header>
    <div v-if="$slots.top" class="bk-screen-layout__area" style="grid-area: top">
      <slot name="top" />
    </div>
    <div class="bk-screen-layout__area" style="grid-area: left">
      <slot name="left" />
    </div>
    <main class="bk-screen-layout__area" style="grid-area: center">
      <slot name="center" />
    </main>
    <div class="bk-screen-layout__area" style="grid-area: right">
      <slot name="right" />
    </div>
    <footer v-if="$slots.footer" class="bk-screen-layout__area" style="grid-area: footer">
      <slot name="footer" />
    </footer>
  </div>
</template>
