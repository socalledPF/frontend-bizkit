<script setup lang="ts">
import { computed, useSlots } from 'vue'
import { Button } from 'vant'
import { buttonEmits, buttonProps } from '@hotshoe/vue'

const props = defineProps(buttonProps)
const emit = defineEmits(buttonEmits)
const slots = useSlots()
// Vant hides the label while loading unless loading-text is set; keep the accessible name.
const label = computed(() =>
  slots
    .default?.()
    .map((node) => (typeof node.children === 'string' ? node.children : ''))
    .join('')
    .trim()
)

function click(event: MouseEvent) {
  if (!props.loading && !props.disabled) emit('click', event)
}
</script>

<template>
  <Button
    :class="{ 'hs-text-button': props.variant === 'text' }"
    :type="props.type"
    :size="props.size === 'small' ? 'small' : 'normal'"
    :loading="props.loading"
    :loading-text="label"
    :disabled="props.disabled"
    :native-type="props.nativeType"
    :block="props.block"
    @click="click"
  >
    <slot />
  </Button>
</template>
