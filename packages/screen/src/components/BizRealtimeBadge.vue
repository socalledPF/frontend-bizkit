<script setup lang="ts">
import { computed } from 'vue'
import { useChartEnv } from '@bizkit/charts'
import { formatDate } from '@bizkit/utils'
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
  <span class="bk-realtime-badge" :class="`is-${tone}`">
    <span class="bk-realtime-badge__dot" aria-hidden="true" />
    <span role="status">{{ t(`screen.${state}`) }}</span>
    <span v-if="updatedAt" class="bk-realtime-badge__time">
      {{ t('chart.updatedAt', { time: formatDate(updatedAt, 'HH:mm:ss') }) }}
    </span>
  </span>
</template>
