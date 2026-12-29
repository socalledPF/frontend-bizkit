<script setup lang="ts">
import { Button, Popup } from 'vant'
import { modalFormEmits, modalFormProps, useHotshoe, useModalForm } from '@hotshoe/vue'
import { namedOverlay } from '../overlay'
import ProForm from './ProForm.vue'

// A bottom sheet on mobile whatever the `placement`: full width, so `width` and `columns` do
// not apply. The popup root is role="dialog" and receives our attrs, so `aria-label` names it.
// Vant's close icon and its click-to-close overlay are unnamed role="button"s: the icon is
// replaced by the cancel button and the overlay is named.
const props = defineProps(modalFormProps)
const emit = defineEmits(modalFormEmits)
const { t } = useHotshoe()
const { submit } = useModalForm(props, emit)
</script>

<template>
  <Popup
    class="hs-modal-form hs-sheet"
    :show="props.open"
    position="bottom"
    round
    teleport="body"
    aria-modal="true"
    :aria-label="props.title"
    :overlay-props="namedOverlay(t('common.close'))"
    @update:show="emit('update:open', $event)"
    @closed="props.form.clearErrors()"
  >
    <h2 v-if="props.title" class="hs-sheet__title">{{ props.title }}</h2>
    <div class="hs-sheet__body">
      <ProForm :form="props.form" :label-width="props.labelWidth" :readonly="props.readonly">
        <template v-for="(_, name) in $slots" #[name]="scope">
          <slot :name="name" v-bind="scope ?? {}" />
        </template>
      </ProForm>
    </div>
    <div class="hs-sheet__footer">
      <Button block native-type="button" @click="emit('update:open', false)">
        {{ props.cancelText ?? t(props.readonly ? 'common.close' : 'common.cancel') }}
      </Button>
      <Button
        v-if="!props.readonly"
        block
        type="primary"
        native-type="button"
        :loading="props.form.submitting"
        :loading-text="props.submitText ?? t('common.submit')"
        @click="submit"
      >
        {{ props.submitText ?? t('common.submit') }}
      </Button>
    </div>
  </Popup>
</template>
