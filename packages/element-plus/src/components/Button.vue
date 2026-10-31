<script setup lang="ts">
import { computed } from 'vue'
import { ElButton } from 'element-plus'
import { buttonEmits, buttonProps } from '@hotshoe/vue'

const props = defineProps(buttonProps)
const emit = defineEmits(buttonEmits)
const type = computed(() => (props.type === 'default' ? undefined : props.type))

// Loading must not trigger the action again, whatever the library does with the native button.
function click(event: MouseEvent) {
  if (!props.loading && !props.disabled) emit('click', event)
}
</script>

<template>
  <ElButton
    :class="{ 'hs-button--block': props.block }"
    :type="type"
    :link="props.variant === 'text'"
    :size="props.size"
    :loading="props.loading"
    :disabled="props.disabled"
    :native-type="props.nativeType"
    @click="click"
  >
    <slot />
  </ElButton>
</template>
