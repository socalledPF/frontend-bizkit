<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { BizCrudForm } from '@bizkit/vue'
import { shopApi } from './api'
import { shopSchema } from './schema'

// One route each for creating, editing and viewing a store; the key comes from the URL and
// `shopApi.detail` loads the rest, so a reloaded or shared link shows the same store.
const props = defineProps<{ shopId?: string; readonly?: boolean }>()
const router = useRouter()
const record = computed(() => (props.shopId ? { shopId: Number(props.shopId) } : undefined))
const back = () => router.push({ name: 'shop' })
</script>

<template>
  <div class="page">
    <section class="page__card">
      <BizCrudForm
        :schema="shopSchema"
        :api="shopApi"
        entity="门店"
        :record="record"
        :readonly="props.readonly"
        @saved="back"
        @cancel="back"
      />
    </section>
  </div>
</template>
