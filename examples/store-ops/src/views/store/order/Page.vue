<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { ElDrawer, ElMessage, ElMessageBox, ElTable, ElTableColumn } from 'element-plus'
import { formatMoney } from '@bizkit/utils'
import {
  BizButton,
  BizDescriptions,
  BizPermission,
  BizProTable,
  BizQueryForm,
  useDownload,
  useForm,
  useTable
} from '@bizkit/vue'
import { kit, request } from '@/bizkit'
import { orderApi } from './api'
import { orderSchema, type Order } from './schema'

// Orders are not plain CRUD: no create or delete, a line-item detail and a shipping action, so
// the page is composed from the parts instead of BizCrudPage.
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

async function openDetail(row: Order) {
  try {
    detail.value = await request.get<Order>(`/store/order/${row.orderId}`)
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
      <BizQueryForm
        :form="query"
        :loading="table.loading"
        @search="table.search()"
        @reset="table.search()"
      />
    </section>

    <section class="page__card" aria-label="订单列表">
      <BizProTable
        :table="table"
        :schema="orderSchema"
        row-key="orderId"
        :selection="canShip"
        :actions-width="140"
        @selection-change="selected = $event as Order[]"
      >
        <template #toolbar>
          <div class="orders__toolbar">
            <BizPermission permission="store:order:ship">
              <BizButton type="primary" :disabled="!shippable.length" @click="ship(shippable)">
                批量发货{{ shippable.length ? `（${shippable.length}）` : '' }}
              </BizButton>
            </BizPermission>
            <BizPermission permission="store:order:export">
              <BizButton :loading="exporter.loading" @click="exporter.run(params())">
                导出
              </BizButton>
            </BizPermission>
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
          <BizButton variant="text" type="primary" size="small" @click="openDetail(row as Order)">
            详情
          </BizButton>
          <BizButton
            v-if="canShip && row.status === '1'"
            variant="text"
            type="primary"
            size="small"
            @click="ship([row as Order])"
          >
            发货
          </BizButton>
        </template>
      </BizProTable>
    </section>

    <ElDrawer
      v-model="detailOpen"
      :title="detail ? `订单详情 · ${detail.orderNo}` : '订单详情'"
      size="640px"
    >
      <template v-if="detail">
        <BizDescriptions :schema="orderSchema" :data="detail" :columns="2" />
        <h3 class="orders__subtitle">商品明细</h3>
        <ElTable :data="detail.items" border size="small">
          <ElTableColumn prop="productName" label="商品" min-width="160" />
          <ElTableColumn prop="sku" label="SKU" width="100" />
          <ElTableColumn label="单价" width="100" align="right">
            <template #default="{ row }">{{ formatMoney(row.price) }}</template>
          </ElTableColumn>
          <ElTableColumn prop="quantity" label="数量" width="70" align="right" />
          <ElTableColumn label="小计" width="110" align="right">
            <template #default="{ row }">{{ formatMoney(row.price * row.quantity) }}</template>
          </ElTableColumn>
        </ElTable>
        <p class="orders__total">合计 {{ formatMoney(itemsTotal) }}</p>
        <BizButton v-if="canShip && detail.status === '1'" type="primary" @click="ship([detail])">
          标记发货
        </BizButton>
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

.orders__subtitle {
  margin: 20px 0 8px;
  font-size: 15px;
}

.orders__total {
  margin: 12px 0 16px;
  font-weight: 600;
  text-align: right;
}
</style>
