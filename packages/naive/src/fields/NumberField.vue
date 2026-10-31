<script setup lang="ts">
import { computed, type InputHTMLAttributes } from 'vue'
import { NInputNumber } from 'naive-ui'
import { fieldComponentEmits, fieldComponentProps, useHotshoe, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const { t } = useHotshoe()
const text = useDisplayText(props, 'number')
const value = computed(() => (props.modelValue ?? null) as number | null)
const inputProps = computed<InputHTMLAttributes>(() => ({
  ...(props.fieldProps.inputProps as InputHTMLAttributes | undefined),
  'aria-label': props.label
}))
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <NInputNumber
    v-else
    class="hs-field-block"
    v-bind="props.fieldProps"
    :value="value"
    :placeholder="props.placeholder ?? ''"
    :disabled="props.disabled"
    :input-props="inputProps"
    @update:value="emit('update:modelValue', $event)"
  >
    <!-- Naive's stepper buttons carry only an icon; give them names for assistive tech. -->
    <template #minus-icon>
      <svg class="hs-stepper-icon" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M3 8h10" stroke="currentColor" stroke-width="1.5" />
      </svg>
      <span class="hs-sr-only">{{ t('common.decrease') }}</span>
    </template>
    <template #add-icon>
      <svg class="hs-stepper-icon" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M3 8h10M8 3v10" stroke="currentColor" stroke-width="1.5" />
      </svg>
      <span class="hs-sr-only">{{ t('common.increase') }}</span>
    </template>
  </NInputNumber>
</template>
