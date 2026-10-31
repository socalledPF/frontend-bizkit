<script setup lang="ts">
import { onBeforeUnmount, ref, useId, watch } from 'vue'
import { NButton, NPopover } from 'naive-ui'
import { popoverEmits, popoverProps } from '@hotshoe/vue'

const props = defineProps(popoverProps)
const emit = defineEmits(popoverEmits)
const id = useId()
const trigger = ref<{ $el?: HTMLElement }>()
const panel = ref<HTMLElement>()

function close(refocus = false) {
  emit('update:open', false)
  if (refocus) trigger.value?.$el?.focus()
}

// Manual trigger: `open` is the only source of truth, so Escape and outside clicks are ours.
function onPointerDown(event: PointerEvent) {
  const target = event.target as Node
  const popover = panel.value?.closest('.n-popover') ?? panel.value
  if (!trigger.value?.$el?.contains(target) && !popover?.contains(target)) close()
}
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') close(true)
}
function listen(on: boolean) {
  if (on) {
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeydown)
  } else {
    document.removeEventListener('pointerdown', onPointerDown, true)
    document.removeEventListener('keydown', onKeydown)
  }
}
watch(() => props.open, listen, { immediate: true })
onBeforeUnmount(() => listen(false))
</script>

<template>
  <!-- Rendered in place (`to` false) so the panel follows its trigger in the tab order. -->
  <NPopover
    trigger="manual"
    :show="props.open"
    :placement="props.placement"
    :style="{ width: typeof props.width === 'number' ? `${props.width}px` : props.width }"
    :to="false"
    class="hs-popover"
  >
    <template #trigger>
      <NButton
        ref="trigger"
        :text="props.variant === 'text'"
        :size="props.size === 'small' ? 'small' : 'medium'"
        aria-haspopup="dialog"
        :aria-expanded="props.open"
        :aria-controls="id"
        @click="emit('update:open', !props.open)"
      >
        {{ props.label }}
      </NButton>
    </template>
    <div
      :id="id"
      ref="panel"
      role="dialog"
      :aria-label="props.title ?? props.label"
      class="hs-popover__panel"
    >
      <slot />
    </div>
  </NPopover>
</template>
