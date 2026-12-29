<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { ElDrawer, ElMessage, ElMessageBox } from 'element-plus'
import { formatMoney } from '@hotshoe/utils'
import {
  HsButton,
  HsDescriptions,
  HsPermission,
  HsProTable,
  HsQueryForm,
  useDownload,
  useForm,
  useTable
} from '@hotshoe/vue'
import { kit, request } from '@/hotshoe'
import { orderApi } from './api'
import { orderSchema, type Order } from './schema'

// Orders are not plain CRUD: no create or delete, a line-item detail and a shipping action, so
// the page is composed from the parts instead of HsCrudPage.
const query = useForm({ schema: orderSchema, view: 'query' })
const params = () => query.getPayload({ omitEmpty: true })
const table = useTable<Order>({
  request: orderApi.list,
  params,
  defaultSort: { prop: 'createTime', order: 'desc' }
})
const exporter = useDownload(orderApi.export!, { successMessage: '导出成功' })
const selected = shallowRef<Order[]>([])
const shippable = computed(() => selected.value.filter((order) => order.status === '1'))
const canShip = computed(() => kit.can('store:order:ship'))

const detail = shallowRef<Order>()
const detailOpen = shallowRef(false)
const itemsTotal = computed(() =>
  (detail.value?.items ?? []).reduce((sum, item) => sum + item.price * item.quantity, 0)
)

// Only the order asked for last opens: a slow answer must not replace a newer one.
let opening = 0
async function openDetail(row: Order) {
  const current = ++opening
  try {
    const order = await request.get<Order>(`/store/order/${row.orderId}`)
    if (current !== opening) return
    detail.value = order
    detailOpen.value = true
  } catch {
    // Reported by the request layer.
  }
}

async function ship(orders: Order[]) {
  const names = orders.length === 1 ? `订单 ${orders[0].orderNo}` : `选中的 ${orders.length} 个订单`
  try {
    await ElMessageBox.confirm(`确认将${names}标记为已发货吗？`, '订单发货', { type: 'warning' })
    const { msg } = await request.put<{ msg: string }>(
      `/store/order/ship/${orders.map((order) => order.orderId).join(',')}`
    )
    ElMessage.success(msg)
  } catch {
    return
  }
  if (detail.value && orders.some((order) => order.orderId === detail.value?.orderId)) {
    await openDetail(detail.value)
  }
  await table.refresh()
}
</script>

<template>
  <div class="page">
    <section class="page__card" aria-label="查询条件">
      <HsQueryForm
        :form="query"
        :loading="table.loading"
        @search="table.search()"
        @reset="table.search()"
      />
    </section>

    <section class="page__card" aria-label="订单列表">
      <HsProTable
        :table="table"
        :schema="orderSchema"
        row-key="orderId"
        :selection="canShip"
        :actions-width="140"
        @selection-change="selected = $event as Order[]"
      >
        <template #toolbar>
          <div class="orders__toolbar">
            <HsPermission permission="store:order:ship">
              <HsButton type="primary" :disabled="!shippable.length" @click="ship(shippable)">
                批量发货{{ shippable.length ? `（${shippable.length}）` : '' }}
              </HsButton>
            </HsPermission>
            <HsPermission permission="store:order:export">
              <HsButton :loading="exporter.loading" @click="exporter.run(params())">
                导出
              </HsButton>
            </HsPermission>
            <span v-if="selected.length > shippable.length" class="orders__hint">
              已忽略 {{ selected.length - shippable.length }} 个非待发货订单
            </span>
          </div>
        </template>
        <template #cell-orderNo="{ row }">
          <button type="button" class="orders__link" @click="openDetail(row as Order)">
            {{ row.orderNo }}
          </button>
        </template>
        <template #actions="{ row }">
          <HsButton variant="text" type="primary" size="small" @click="openDetail(row as Order)">
            详情
          </HsButton>
          <HsButton
            v-if="canShip && row.status === '1'"
            variant="text"
            type="primary"
            size="small"
            @click="ship([row as Order])"
          >
            发货
          </HsButton>
        </template>
      </HsProTable>
    </section>

    <ElDrawer
      v-model="detailOpen"
      :title="detail ? `订单详情 · ${detail.orderNo}` : '订单详情'"
      size="640px"
    >
      <template v-if="detail">
        <!-- The items are a sub table of the schema: the details show them read-only. -->
        <HsDescriptions :schema="orderSchema" :data="detail" :columns="2" />
        <p class="orders__total">合计 {{ formatMoney(itemsTotal) }}</p>
        <HsButton v-if="canShip && detail.status === '1'" type="primary" @click="ship([detail])">
          标记发货
        </HsButton>
      </template>
    </ElDrawer>
  </div>
</template>

<style scoped>
.orders__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.orders__hint {
  color: #92400e;
  font-size: 13px;
}

.orders__link {
  padding: 0;
  color: var(--el-color-primary);
  font: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}

.orders__total {
  margin: 12px 0 16px;
  font-weight: 600;
  text-align: right;
}
</style>
