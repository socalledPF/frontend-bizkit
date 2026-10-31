<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { ElButton, ElPopover } from 'element-plus'
import { popoverEmits, popoverProps } from '@hotshoe/vue'

const props = defineProps(popoverProps)
const emit = defineEmits(popoverEmits)
const trigger = ref<{ ref?: HTMLElement }>()
const panel = ref<HTMLElement>()

function close(refocus = false) {
  emit('update:open', false)
  if (refocus) trigger.value?.ref?.focus()
}

// Fully controlled: Element Plus' own triggers stay out, so `open` is the only source of truth.
function onPointerDown(event: PointerEvent) {
  const target = event.target as Node
  const popper = panel.value?.closest('.hs-popover') ?? panel.value
  if (!trigger.value?.ref?.contains(target) && !popper?.contains(target)) close()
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
  <!-- With role="dialog" Element Plus names the panel and wires the trigger's ARIA state. -->
  <ElPopover
    role="dialog"
    :aria-label="props.title ?? props.label"
    :visible="props.open"
    :placement="props.placement"
    :width="props.width"
    :teleported="false"
    popper-class="hs-popover"
  >
    <template #reference>
      <ElButton
        ref="trigger"
        :link="props.variant === 'text'"
        :size="props.size"
        aria-haspopup="dialog"
        :aria-expanded="props.open"
        @click="emit('update:open', !props.open)"
      >
        {{ props.label }}
      </ElButton>
    </template>
    <div ref="panel" class="hs-popover__panel">
      <slot />
    </div>
  </ElPopover>
</template>
