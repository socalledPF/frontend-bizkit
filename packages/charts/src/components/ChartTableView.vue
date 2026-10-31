<script setup lang="ts">
import { watch } from 'vue'
import type { ChartTable } from '@hotshoe/charts-core'
import { HsProList, HsProTable, useHotshoe, useList, useTable } from '@hotshoe/vue'

const props = defineProps<{ source: ChartTable }>()

// The adapter's own table (PC) or card list (mobile) shows the rows; paging is not needed.
const mobile = useHotshoe().adapter.platform === 'mobile'
const request = () => ({ rows: props.source.rows, total: props.source.rows.length })
const table = mobile ? undefined : useTable({ request })
const list = mobile ? useList({ request }) : undefined

watch(
  () => props.source.rows,
  () => void (table ? table.refresh() : list!.search())
)
</script>

<template>
  <HsProTable v-if="table" :table="table" :schema="props.source.schema" :pagination="false" />
  <HsProList v-else :list="list!" :schema="props.source.schema" />
</template>
