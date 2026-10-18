<script setup lang="ts">
import { icons, type IconName } from './icons'

withDefaults(defineProps<{ name: IconName; size?: number }>(), { size: 16 })
</script>

<template>
  <svg class="pg-icon" :width="size" :height="size" viewBox="0 0 24 24" aria-hidden="true">
    <path v-for="(d, index) in icons[name]" :key="index" :d="d" />
  </svg>
</template>
