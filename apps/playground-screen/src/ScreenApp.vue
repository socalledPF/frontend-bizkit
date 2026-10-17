<script setup lang="ts">
import { BizScreen, BizScreenLayout } from '@bizkit/screen'
import KpiPanel from './panels/KpiPanel.vue'
import LoadPanel from './panels/LoadPanel.vue'
import MapPanel from './panels/MapPanel.vue'
import OrdersPanel from './panels/OrdersPanel.vue'
import RankPanel from './panels/RankPanel.vue'
import ScreenHeader from './panels/ScreenHeader.vue'
import TrendPanel from './panels/TrendPanel.vue'
</script>

<template>
  <BizScreen v-slot="{ fullscreen, toggleFullscreen }">
    <BizScreenLayout columns="1fr 2fr 1fr" header="88px" footer="280px">
      <template #header>
        <ScreenHeader :fullscreen="fullscreen" @toggle-fullscreen="toggleFullscreen" />
      </template>
      <template #left>
        <KpiPanel />
        <LoadPanel />
      </template>
      <template #center>
        <MapPanel />
      </template>
      <template #right>
        <TrendPanel />
        <RankPanel />
      </template>
      <template #footer>
        <OrdersPanel />
      </template>
    </BizScreenLayout>
  </BizScreen>
</template>
