<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { dateEnUS, dateZhCN, enUS, NConfigProvider, zhCN } from 'naive-ui'
import { applyCssVars, toCssVars, toNaiveOverrides } from '@hotshoe/theme'
import { useHotshoe } from '@hotshoe/vue'

defineOptions({ inheritAttrs: false })

const { t, theme } = useHotshoe()
// Naive ships English built-in copy (pagination, pickers); follow the kit's locale.
const chinese = computed(() => t.locale.toLowerCase().startsWith('zh'))
const overrides = computed(() => (theme ? toNaiveOverrides(theme) : undefined))

// Naive themes through the provider; hotshoe's own variables still go on the document root.
let restore: (() => void) | undefined
onMounted(() => {
  if (theme) restore = applyCssVars(toCssVars(theme))
})
onBeforeUnmount(() => restore?.())
</script>

<template>
  <NConfigProvider
    abstract
    :locale="chinese ? zhCN : enUS"
    :date-locale="chinese ? dateZhCN : dateEnUS"
    :theme-overrides="overrides"
    v-bind="$attrs"
  >
    <slot />
  </NConfigProvider>
</template>
