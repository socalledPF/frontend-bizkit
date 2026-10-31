<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { useChartEnv } from '@hotshoe/charts'
import { formatDate } from '@hotshoe/utils'

const props = withDefaults(
  defineProps<{
    /** `formatDate` pattern. */
    format?: string
    /** Show the weekday in the kit locale. */
    week?: boolean
  }>(),
  { format: 'YYYY-MM-DD HH:mm:ss', week: true }
)

const { t } = useChartEnv()
const now = shallowRef(new Date())
const text = computed(() => formatDate(now.value, props.format))
const weekday = computed(() =>
  new Intl.DateTimeFormat(t.locale, { weekday: 'long' }).format(now.value)
)
let timer: ReturnType<typeof setTimeout> | undefined

// Tick on the second boundary so the display never lags the system clock by most of a second.
function tick() {
  now.value = new Date()
  timer = setTimeout(tick, 1000 - (now.value.getTime() % 1000))
}

onMounted(tick)
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <time class="hs-clock" :datetime="now.toISOString()">
    <span>{{ text }}</span>
    <span v-if="week" class="hs-clock__week">{{ weekday }}</span>
  </time>
</template>
