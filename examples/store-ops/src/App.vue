<script setup lang="ts">
import { BizProvider } from '@bizkit/vue'
</script>

<template>
  <BizProvider>
    <RouterView />
  </BizProvider>
</template>
