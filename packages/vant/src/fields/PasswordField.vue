<script setup lang="ts">
import { computed, ref } from 'vue'
import { Field, Icon } from 'vant'
import { fieldComponentEmits, fieldComponentProps, useHotshoe, useDisplayText } from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const { t } = useHotshoe()
const text = useDisplayText(props, 'password')
const value = computed(() => (props.modelValue ?? '') as string)
const revealed = ref(false)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <Field
    v-else
    autocomplete="new-password"
    v-bind="props.fieldProps"
    :type="revealed ? 'text' : 'password'"
    :model-value="value"
    :placeholder="props.placeholder"
    :label="props.label"
    label-class="hs-sr-only"
    :disabled="props.disabled"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <template #right-icon>
      <button
        type="button"
        class="hs-password-toggle"
        :aria-label="t(revealed ? 'password.hide' : 'password.show')"
        :aria-pressed="revealed"
        :disabled="props.disabled"
        @click="revealed = !revealed"
      >
        <Icon :name="revealed ? 'eye-o' : 'closed-eye'" />
      </button>
    </template>
  </Field>
</template>
