<script setup lang="ts">
import { BizClock, BizRealtimeBadge } from '@bizkit/screen'
import { live, pushInterval } from '../live'

defineProps<{ fullscreen: boolean }>()
const emit = defineEmits<{ toggleFullscreen: [] }>()

const kpi = live.useTopic('kpi', { staleAfter: pushInterval * 3 })
</script>

<template>
  <div class="screen-header">
    <div>
      <h1 class="screen-header__title">智慧经营监控中心</h1>
      <p class="screen-header__note">演示数据 · 区域为虚构图形，非真实地理边界</p>
    </div>
    <div class="screen-header__tools">
      <BizRealtimeBadge :status="kpi.status" :stale="kpi.stale" :updated-at="kpi.updatedAt" />
      <BizClock />
      <button type="button" class="bk-screen-button" @click="emit('toggleFullscreen')">
        {{ fullscreen ? '退出全屏' : '全屏' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.screen-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 100%;
  padding: 0 8px;
  border-bottom: 1px solid color-mix(in srgb, var(--bk-color-primary) 40%, transparent);
}

.screen-header__title {
  margin: 0;
  font-size: 34px;
  letter-spacing: 4px;
}

.screen-header__note {
  margin: 4px 0 0;
  color: var(--bk-color-text-secondary);
  font-size: 14px;
}

.screen-header__tools {
  display: flex;
  align-items: center;
  gap: 24px;
  font-size: 18px;
}
</style>
