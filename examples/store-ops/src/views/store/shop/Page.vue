<script setup lang="ts">
import { BizCrudPage, type CrudPermissions } from '@bizkit/vue'
import { shopApi } from './api'
import { shopSchema } from './schema'

const permissions: CrudPermissions = {
  create: 'store:shop:add',
  update: 'store:shop:edit',
  remove: 'store:shop:remove',
  export: 'store:shop:export'
}
</script>

<template>
  <BizCrudPage
    :schema="shopSchema"
    :api="shopApi"
    entity="门店"
    row-key="shopId"
    title-prop="shopName"
    :permissions="permissions"
  />
</template>
