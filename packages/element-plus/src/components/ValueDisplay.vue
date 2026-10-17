<script setup lang="ts">
import { computed, type PropType } from 'vue'
import { ElTag } from 'element-plus'
import type { DisplayItem } from '@bizkit/core'

const props = defineProps({
  items: { type: Array as PropType<DisplayItem[]>, required: true }
})
const tagTypes = {
  default: 'info',
  primary: 'primary',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  info: 'info'
} as const
const tagged = computed(() => props.items.some((item) => item.tone))
</script>

<template>
  <span v-if="!props.items.length">-</span>
  <span v-else-if="tagged" class="bk-value-tags">
    <ElTag
      v-for="(item, index) in props.items"
      :key="index"
      :type="tagTypes[item.tone ?? 'default']"
      disable-transitions
    >
      {{ item.text }}
    </ElTag>
  </span>
  <span v-else>{{ props.items.map((item) => item.text).join(', ') }}</span>
</template>
