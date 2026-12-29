<script setup lang="ts">
import { computed } from 'vue'
import { ElButton, ElDialog, ElDrawer } from 'element-plus'
import { modalFormEmits, modalFormProps, useHotshoe, useModalForm } from '@hotshoe/vue'
import ProForm from './ProForm.vue'

const props = defineProps(modalFormProps)
const emit = defineEmits(modalFormEmits)
const { t } = useHotshoe()
const { submit } = useModalForm(props, emit)
// A drawer slides in from the right, as wide as a dialog would be.
const frame = computed(() =>
  props.placement === 'drawer'
    ? { is: ElDrawer, attrs: { size: props.width, direction: 'rtl' } }
    : { is: ElDialog, attrs: { width: props.width } }
)
</script>

<template>
  <component
    :is="frame.is"
    v-bind="frame.attrs"
    class="hs-modal-form"
    :class="`hs-modal-form--${props.placement}`"
    :model-value="props.open"
    :title="props.title"
    append-to-body
    @update:model-value="emit('update:open', $event)"
    @closed="props.form.clearErrors()"
  >
    <ProForm
      :form="props.form"
      :columns="props.columns"
      :label-width="props.labelWidth"
      :readonly="props.readonly"
    >
      <template v-for="(_, name) in $slots" #[name]="scope">
        <slot :name="name" v-bind="scope ?? {}" />
      </template>
    </ProForm>
    <template #footer>
      <ElButton @click="emit('update:open', false)">
        {{ props.cancelText ?? t(props.readonly ? 'common.close' : 'common.cancel') }}
      </ElButton>
      <ElButton
        v-if="!props.readonly"
        type="primary"
        :loading="props.form.submitting"
        @click="submit"
      >
        {{ props.submitText ?? t('common.submit') }}
      </ElButton>
    </template>
  </component>
</template>
