<script setup lang="ts">
import type { Recordable } from '@bizkit/shared'
import { BizScreenPanel, BizScrollBoard, type ScrollColumn } from '@bizkit/screen'
import { chartColors } from '@bizkit/theme'
import { live } from '../live'
import { screenMetrics } from '../metrics'

const orders = live.useTopic<Recordable[]>('orders')
const columns: ScrollColumn[] = [
  { key: 'time', label: '时间', width: '96px' },
  { key: 'site', label: '门店' },
  { key: 'level', label: '类型', width: '72px' },
  { key: 'amount', label: '金额', width: '112px', metric: screenMetrics.amount }
]
// Order kinds are categories, so they take chart hues rather than status colors.
const hues: Record<string, string> = { 加急: chartColors.dark[3], 大额: chartColors.dark[0] }
</script>

<template>
  <BizScreenPanel title="实时订单" variant="double">
    <template #extra>
      <span class="orders-note">悬停暂停滚动</span>
    </template>
    <BizScrollBoard
      :columns="columns"
      :rows="orders.data ?? []"
      row-key="id"
      :visible-rows="7"
      :row-height="40"
      aria-label="实时订单"
    >
      <template #cell-level="{ text }">
        <span class="orders-tag" :style="{ '--tag-color': hues[text] }">{{ text }}</span>
      </template>
    </BizScrollBoard>
  </BizScreenPanel>
</template>

<style scoped>
.orders-note {
  color: var(--bk-color-text-secondary);
  font-size: 14px;
}

.orders-tag {
  padding: 0 8px;
  color: var(--tag-color, var(--bk-color-text-secondary));
  font-size: 13px;
  border: 1px solid color-mix(in srgb, var(--tag-color, var(--bk-color-primary)) 50%, transparent);
  border-radius: 3px;
}
</style>
