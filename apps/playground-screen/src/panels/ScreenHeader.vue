<script setup lang="ts">
import { BizClock, BizRealtimeBadge, BizScreenHeader } from '@bizkit/screen'
import { live, pushInterval } from '../live'

defineProps<{ fullscreen: boolean }>()
const emit = defineEmits<{ toggleFullscreen: [] }>()

const kpi = live.useTopic('kpi', { staleAfter: pushInterval * 3 })
</script>

<template>
  <BizScreenHeader title="智慧经营监控中心">
    <template #left>
      <span class="screen-header__note">演示数据 · 区域为虚构图形，非真实地理边界</span>
    </template>
    <template #right>
      <BizRealtimeBadge :status="kpi.status" :stale="kpi.stale" :updated-at="kpi.updatedAt" />
      <BizClock class="screen-header__clock" />
      <button type="button" class="bk-screen-button" @click="emit('toggleFullscreen')">
        {{ fullscreen ? '退出全屏' : '全屏' }}
      </button>
    </template>
  </BizScreenHeader>
</template>

<style scoped>
.screen-header__note {
  color: var(--bk-color-text-secondary);
  font-size: 14px;
}

.screen-header__clock {
  font-size: 18px;
}
</style>
