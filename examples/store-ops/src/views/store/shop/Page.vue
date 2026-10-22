<script setup lang="ts">
import { useRouter } from 'vue-router'
import { BizCrudPage, type CrudPermissions } from '@bizkit/vue'
import { shopApi } from './api'
import { shopSchema, type Shop } from './schema'

const permissions: CrudPermissions = {
  create: 'store:shop:add',
  update: 'store:shop:edit',
  remove: 'store:shop:remove',
  export: 'store:shop:export'
}

// A store has many fields and a photo: it is edited on a page of its own (see FormView).
const router = useRouter()
const open = (name: 'shop-edit' | 'shop-view', row: object) =>
  router.push({ name, params: { shopId: (row as Shop).shopId } })
</script>

<template>
  <BizCrudPage
    :schema="shopSchema"
    :api="shopApi"
    entity="门店"
    row-key="shopId"
    title-prop="shopName"
    :permissions="permissions"
    mode="page"
    @create="router.push({ name: 'shop-create' })"
    @edit="open('shop-edit', $event)"
    @view="open('shop-view', $event)"
  />
</template>
