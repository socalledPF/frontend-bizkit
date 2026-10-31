<script setup lang="ts">
import { computed } from 'vue'
import { NButton } from 'naive-ui'
import { buttonEmits, buttonProps } from '@hotshoe/vue'

const props = defineProps(buttonProps)
const emit = defineEmits(buttonEmits)
const type = computed(() => (props.type === 'danger' ? 'error' : props.type))

// Loading must not trigger the action again, whatever the library does with the native button.
function click(event: MouseEvent) {
  if (!props.loading && !props.disabled) emit('click', event)
}
</script>

<template>
  <NButton
    :type="type"
    :text="props.variant === 'text'"
    :size="props.size === 'small' ? 'small' : 'medium'"
    :loading="props.loading"
    :disabled="props.disabled"
    :attr-type="props.nativeType"
    :block="props.block"
    @click="click"
  >
    <slot />
  </NButton>
</template>
