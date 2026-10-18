<script setup lang="ts">
defineProps<{
  /** Sidebar group the page sits in, shown as a breadcrumb. */
  group: string
  title: string
  titleId: string
  description: string
  /** The library APIs the page demonstrates. */
  apis?: string[]
}>()
</script>

<template>
  <div class="pg-page-header">
    <div class="pg-page-header__text">
      <p class="pg-page-header__crumb">{{ group }} / {{ title }}</p>
      <h1 :id="titleId" class="pg-page-header__title">{{ title }}<slot name="title-extra" /></h1>
      <p class="pg-page-header__description">{{ description }}</p>
      <ul v-if="apis?.length" class="pg-apis" aria-label="用到的 API">
        <li v-for="api in apis" :key="api">
          <code>{{ api }}</code>
        </li>
      </ul>
    </div>
    <div v-if="$slots.actions" class="pg-page-header__actions">
      <slot name="actions" />
    </div>
  </div>
</template>
