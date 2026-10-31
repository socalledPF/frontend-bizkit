<script setup lang="ts">
import { useHotshoe } from '@hotshoe/vue'

// The picker's toolbar for sheets that are not a Picker, so every popup field reads the same.
const props = defineProps({ title: { type: String, default: undefined } })
const emit = defineEmits<{ cancel: []; confirm: [] }>()
const { t } = useHotshoe()
</script>

<template>
  <div class="van-picker__toolbar">
    <button type="button" class="van-picker__cancel van-haptics-feedback" @click="emit('cancel')">
      {{ t('common.cancel') }}
    </button>
    <div class="van-picker__title van-ellipsis">{{ props.title }}</div>
    <button
      type="button"
      class="van-picker__confirm van-haptics-feedback hs-sheet-confirm"
      @click="emit('confirm')"
    >
      {{ t('common.confirm') }}
    </button>
  </div>
</template>
