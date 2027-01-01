<script setup lang="ts">
import { computed, onMounted, onUpdated, ref, type PropType } from 'vue'
import { ElPagination } from 'element-plus'
import { useHotshoe, type TableController } from '@hotshoe/vue'

/** The pagination bar of `HsProTable`, for other views of a `useTable` controller. */
defineOptions({ name: 'HsPagination' })
const props = defineProps({
  table: { type: Object as PropType<TableController<any>>, required: true },
  /** An empty list leaves out the page-size picker. */
  pageSizes: { type: Array as PropType<number[]>, default: () => [10, 20, 50, 100] }
})
const { t } = useHotshoe()
const root = ref<HTMLElement>()
const layout = computed(
  () => `slot, ${props.pageSizes.length ? 'sizes, ' : ''}prev, pager, next, jumper`
)

// Element Plus leaves the page-size select unlabeled.
function patchAria() {
  root.value
    ?.querySelector('.el-pagination__sizes input:not([aria-label])')
    ?.setAttribute('aria-label', t('table.pageSize'))
}
onMounted(patchAria)
onUpdated(patchAria)
</script>

<template>
  <div ref="root" class="hs-pagination">
    <!-- Total copy comes from the kit locale (not Element Plus') so every adapter matches. -->
    <ElPagination
      background
      :layout="layout"
      :total="props.table.total"
      :current-page="props.table.pageNum"
      :page-size="props.table.pageSize"
      :page-sizes="props.pageSizes"
      @update:current-page="props.table.setPage"
      @update:page-size="props.table.setPageSize"
    >
      <span class="el-pagination__total">{{ t('table.total', { total: props.table.total }) }}</span>
    </ElPagination>
  </div>
</template>
