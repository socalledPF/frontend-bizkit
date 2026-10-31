<script setup lang="ts">
import { computed, type PropType } from 'vue'
import { Tag } from 'vant'
import type { DisplayItem } from '@hotshoe/core'

const props = defineProps({
  items: { type: Array as PropType<DisplayItem[]>, required: true }
})
const tagTypes = {
  default: 'default',
  primary: 'primary',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  info: 'default'
} as const
const tagged = computed(() => props.items.some((item) => item.tone))
</script>

<template>
  <span v-if="!props.items.length">-</span>
  <span v-else-if="tagged" class="hs-value-tags">
    <Tag
      v-for="(item, index) in props.items"
      :key="index"
      plain
      :type="tagTypes[item.tone ?? 'default']"
    >
      {{ item.text }}
    </Tag>
  </span>
  <span v-else>{{ props.items.map((item) => item.text).join(', ') }}</span>
</template>
