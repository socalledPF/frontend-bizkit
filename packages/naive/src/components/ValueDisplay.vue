<script setup lang="ts">
import { computed, type PropType } from 'vue'
import { NTag } from 'naive-ui'
import type { DisplayItem } from '@hotshoe/core'

const props = defineProps({
  items: { type: Array as PropType<DisplayItem[]>, required: true }
})
const tagTypes = {
  default: 'default',
  primary: 'primary',
  success: 'success',
  warning: 'warning',
  danger: 'error',
  info: 'info'
} as const
const tagged = computed(() => props.items.some((item) => item.tone))
</script>

<template>
  <span v-if="!props.items.length">-</span>
  <span v-else-if="tagged" class="hs-value-tags">
    <NTag
      v-for="(item, index) in props.items"
      :key="index"
      size="small"
      :bordered="false"
      :type="tagTypes[item.tone ?? 'default']"
    >
      {{ item.text }}
    </NTag>
  </span>
  <span v-else>{{ props.items.map((item) => item.text).join(', ') }}</span>
</template>
