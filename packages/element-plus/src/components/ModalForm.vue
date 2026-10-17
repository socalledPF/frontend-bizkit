<script setup lang="ts">
import { ElButton, ElDialog } from 'element-plus'
import type { Recordable } from '@bizkit/shared'
import { modalFormEmits, modalFormProps, useBizKit } from '@bizkit/vue'
import ProForm from './ProForm.vue'

const props = defineProps(modalFormProps)
const emit = defineEmits(modalFormEmits)
const { t } = useBizKit()

async function submit() {
  let payload: Recordable = {}
  // A rejected submit keeps the dialog open; the request layer reports the failure.
  const saved = await props.form
    .submit(async (values) => {
      payload = values
      await props.submit?.(values)
    })
    .catch(() => false)
  if (!saved) return
  emit('success', payload)
  emit('update:open', false)
}
</script>

<template>
  <ElDialog
    class="bk-modal-form"
    :model-value="props.open"
    :title="props.title"
    :width="props.width"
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
  </ElDialog>
</template>
