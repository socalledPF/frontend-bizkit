<script setup lang="ts">
import { computed } from 'vue'
import { NDatePicker } from 'naive-ui'
import { fieldComponentEmits, fieldComponentProps, useHotshoe, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const { t } = useHotshoe()
const text = useDisplayText(props, 'datetimeRange')
const value = computed(() => (props.modelValue ?? null) as [string, string] | null)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <NDatePicker
    v-else
    class="hs-field-block"
    type="datetimerange"
    value-format="yyyy-MM-dd HH:mm:ss"
    separator="~"
    clearable
    :start-placeholder="t('common.startTime')"
    :end-placeholder="t('common.endTime')"
    v-bind="props.fieldProps"
    :formatted-value="value"
    :aria-label="props.label"
    :disabled="props.disabled"
    @update:formatted-value="emit('update:modelValue', $event ?? null)"
  />
</template>
