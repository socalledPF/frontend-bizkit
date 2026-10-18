<script setup lang="ts">
import { BizScreen, BizScreenLayout } from '@bizkit/screen'
import KpiStrip from './panels/KpiStrip.vue'
import LoadPanel from './panels/LoadPanel.vue'
import MapPanel from './panels/MapPanel.vue'
import OrdersPanel from './panels/OrdersPanel.vue'
import RankPanel from './panels/RankPanel.vue'
import ScreenHeader from './panels/ScreenHeader.vue'
import TrendPanel from './panels/TrendPanel.vue'
</script>

<template>
  <BizScreen v-slot="{ fullscreen, toggleFullscreen }">
    <BizScreenLayout columns="448px minmax(0, 1fr) 448px" header="84px" top="128px">
      <template #header>
        <ScreenHeader :fullscreen="fullscreen" @toggle-fullscreen="toggleFullscreen" />
      </template>
      <template #top>
        <KpiStrip />
      </template>
      <template #left>
        <LoadPanel />
        <RankPanel />
      </template>
      <template #center>
        <MapPanel />
      </template>
      <template #right>
        <TrendPanel />
        <OrdersPanel />
      </template>
    </BizScreenLayout>
  </BizScreen>
</template>

<style>
/* DIN-style figures from the system: DIN Alternate on Apple devices, Bahnschrift on Windows. */
.bk-count-up,
.bk-clock,
.bk-scroll-board,
.bk-screen-layout .rank__value {
  font-family:
    'DIN Alternate',
    Bahnschrift,
    'Roboto Condensed',
    system-ui,
    -apple-system,
    'PingFang SC',
    'Microsoft YaHei',
    sans-serif;
}

/* The page background carries a faint grid, as most control-room walls do. */
.bk-screen__stage {
  background-image:
    linear-gradient(rgb(61 139 255 / 4.5%) 1px, transparent 1px),
    linear-gradient(90deg, rgb(61 139 255 / 4.5%) 1px, transparent 1px);
  background-size: 48px 48px;
}
</style>
