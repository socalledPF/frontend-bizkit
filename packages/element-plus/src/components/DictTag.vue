<script setup lang="ts">
import { computed, warn, watch } from 'vue'
import { formatDisplay } from '@hotshoe/core'
import { useHotshoe } from '@hotshoe/vue'
import ValueDisplay from './ValueDisplay.vue'

/** A dictionary value as tables show it, with its label and colour, for anywhere else. */
defineOptions({ name: 'HsDictTag' })
const props = defineProps({
  /** Dictionary type, e.g. `sys_normal_disable`. */
  type: { type: String, required: true },
  /** One value, or several in an array. */
  value: { type: null, default: undefined }
})
const { dict, t } = useHotshoe()
// Loaded once for the whole app.
watch(
  () => props.type,
  (type) =>
    dict
      .load(type)
      .catch((error) => warn(`[hotshoe] Failed to load the dict "${type}": ${String(error)}`)),
  { immediate: true }
)
const items = computed(() => formatDisplay(props.value, { t, options: dict.options(props.type) }))
</script>

<template>
  <ValueDisplay :items="items" />
</template>
