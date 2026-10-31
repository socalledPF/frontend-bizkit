<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { ElConfigProvider } from 'element-plus'
import en from 'element-plus/es/locale/lang/en'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import { applyCssVars, toCssVars, toElementPlusVars } from '@hotshoe/theme'
import { useHotshoe } from '@hotshoe/vue'

defineOptions({ inheritAttrs: false })

const { t, theme } = useHotshoe()
// Element Plus ships English built-in copy (pagination, pickers); follow the kit's locale.
const locale = computed(() => (t.locale.toLowerCase().startsWith('zh') ? zhCn : en))

// Dialogs and dropdowns are teleported to <body>, so the theme goes on the document root.
let restore: (() => void) | undefined
onMounted(() => {
  if (theme) restore = applyCssVars({ ...toCssVars(theme), ...toElementPlusVars(theme) })
})
onBeforeUnmount(() => restore?.())
</script>

<template>
  <ElConfigProvider :locale="locale" v-bind="$attrs">
    <slot />
  </ElConfigProvider>
</template>
