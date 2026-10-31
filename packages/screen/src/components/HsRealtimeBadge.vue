<script setup lang="ts">
import { computed } from 'vue'
import { useChartEnv } from '@hotshoe/charts'
import { formatDate } from '@hotshoe/utils'
import type { RealtimeStatus } from '../realtime'

const props = withDefaults(
  defineProps<{
    status: RealtimeStatus
    stale?: boolean
    updatedAt?: number
  }>(),
  { stale: false, updatedAt: undefined }
)

const { t } = useChartEnv()
const state = computed(() =>
  props.status === 'open' ? (props.stale ? 'stale' : 'live') : props.status
)
const tone = computed(() =>
  state.value === 'live' ? 'success' : state.value === 'closed' ? 'danger' : 'warning'
)
</script>

<template>
  <span class="hs-realtime-badge" :class="`is-${tone}`">
    <span class="hs-realtime-badge__dot" aria-hidden="true" />
    <span role="status">{{ t(`screen.${state}`) }}</span>
    <span v-if="updatedAt" class="hs-realtime-badge__time">
      {{ t('chart.updatedAt', { time: formatDate(updatedAt, 'HH:mm:ss') }) }}
    </span>
  </span>
</template>
