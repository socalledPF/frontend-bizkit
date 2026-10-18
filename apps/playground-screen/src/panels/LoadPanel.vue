<script setup lang="ts">
import { BizGauge, BizScreenPanel } from '@bizkit/screen'
import { live } from '../live'
import { screenMetrics } from '../metrics'

const kpi = live.useTopic<{ load: number }>('kpi')
</script>

<template>
  <BizScreenPanel title="系统负载" variant="notch">
    <BizGauge :value="kpi.data?.load" :metric="screenMetrics.load" height="100%" />
  </BizScreenPanel>
</template>
