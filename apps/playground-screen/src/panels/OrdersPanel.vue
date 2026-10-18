<script setup lang="ts">
import type { Recordable } from '@bizkit/shared'
import { BizScreenPanel, BizScrollBoard, type ScrollColumn } from '@bizkit/screen'
import { live } from '../live'
import { screenMetrics } from '../metrics'

const orders = live.useTopic<Recordable[]>('orders')
const columns: ScrollColumn[] = [
  { key: 'time', label: '时间', width: '140px' },
  { key: 'site', label: '门店' },
  { key: 'level', label: '类型', width: '120px' },
  { key: 'amount', label: '金额', width: '180px', metric: screenMetrics.amount }
]
</script>

<template>
  <BizScreenPanel title="实时订单" variant="double">
    <BizScrollBoard
      :columns="columns"
      :rows="orders.data ?? []"
      row-key="id"
      :visible-rows="4"
      :row-height="40"
      aria-label="实时订单"
    />
  </BizScreenPanel>
</template>
