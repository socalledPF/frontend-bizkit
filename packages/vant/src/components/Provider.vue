<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { Locale } from 'vant'
import { applyCssVars, toCssVars, toVantVars } from '@hotshoe/theme'
import { useHotshoe } from '@hotshoe/vue'
import { enUS, zhCN } from '../locales'

defineOptions({ inheritAttrs: false })

const { t, theme } = useHotshoe()
// Vant's locale is global; follow the kit's locale for its built-in copy (pickers, calendar).
if (t.locale.toLowerCase().startsWith('zh')) Locale.use('zh-CN', zhCN)
else Locale.use('en-US', enUS)

// Popups are teleported to <body>, so the theme goes on the document root.
let restore: (() => void) | undefined
onMounted(() => {
  if (theme) restore = applyCssVars({ ...toCssVars(theme), ...toVantVars(theme) })
})
onBeforeUnmount(() => restore?.())
</script>

<template>
  <slot />
</template>
