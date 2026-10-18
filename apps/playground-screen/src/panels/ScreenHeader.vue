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
      <span class="screen-header__note">
        <span class="screen-header__chip">演示数据</span>区域为虚构图形，非真实地理边界
      </span>
    </template>
    <template #right>
      <BizRealtimeBadge :status="kpi.status" :stale="kpi.stale" :updated-at="kpi.updatedAt" />
      <span class="screen-header__clock">
        <BizClock format="HH:mm:ss" :week="false" class="screen-header__time" />
        <BizClock format="MM-DD" class="screen-header__date" />
      </span>
      <button
        type="button"
        class="bk-screen-button screen-header__button"
        :aria-label="fullscreen ? '退出全屏' : '全屏'"
        :title="fullscreen ? '退出全屏' : '全屏'"
        @click="emit('toggleFullscreen')"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path v-if="fullscreen" d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3" />
          <path v-if="fullscreen" d="M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3" />
          <path v-if="!fullscreen" d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3" />
          <path v-if="!fullscreen" d="M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" />
        </svg>
      </button>
    </template>
  </BizScreenHeader>
</template>

<style scoped>
.screen-header__note {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--bk-color-text-secondary);
  font-size: 14px;
}

.screen-header__chip {
  padding: 0 8px;
  font-size: 13px;
  border: 1px solid color-mix(in srgb, var(--bk-color-primary) 45%, transparent);
  border-radius: 3px;
}

.screen-header__clock {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.screen-header__time {
  font-size: 30px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.screen-header__date {
  color: var(--bk-color-text-secondary);
  font-size: 14px;
}

.screen-header__button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
}

.screen-header__button svg {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
