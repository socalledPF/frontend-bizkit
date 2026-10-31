<script setup lang="ts">
import type { PropType } from 'vue'
import { Field, Loading, Popup } from 'vant'
import type { Recordable } from '@hotshoe/shared'
import { useHotshoe } from '@hotshoe/vue'
import { namedOverlay } from '../overlay'

const props = defineProps({
  text: { type: String, required: true },
  label: { type: String, default: undefined },
  placeholder: { type: String, default: undefined },
  disabled: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
  fieldAttrs: { type: Object as PropType<Recordable>, default: () => ({}) },
  /** Calendar is a popup itself, so its fields skip the wrapping Popup. */
  popup: { type: Boolean, default: true }
})
const open = defineModel<boolean>('open', { default: false })
const { t } = useHotshoe()

// No is-link/clickable on the Field: they make the cell a role="button" around the input
// (nested interactive controls). The focusable input opens the popup by click, Enter or Space.
function show() {
  if (!props.disabled) open.value = true
}
</script>

<template>
  <div class="hs-popup-field" @keydown.enter.space.prevent="show">
    <Field
      v-bind="props.fieldAttrs"
      :model-value="props.text"
      readonly
      :right-icon="props.loading ? undefined : 'arrow'"
      :placeholder="props.placeholder"
      :label="props.label"
      label-class="hs-sr-only"
      :disabled="props.disabled"
      @click="show"
    >
      <template v-if="props.loading" #right-icon>
        <Loading size="16" />
      </template>
    </Field>
    <Popup
      v-if="props.popup"
      v-model:show="open"
      position="bottom"
      round
      teleport="body"
      :overlay-props="namedOverlay(t('common.close'))"
    >
      <slot />
    </Popup>
    <slot v-else />
  </div>
</template>
