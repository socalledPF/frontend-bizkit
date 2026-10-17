<script setup lang="ts">
import { computed } from 'vue'
import { NButton, NModal } from 'naive-ui'
import type { Recordable } from '@bizkit/shared'
import { modalFormEmits, modalFormProps, useBizKit } from '@bizkit/vue'
import { toCssLength } from './labels'
import { labelMissing } from './aria'
import ProForm from './ProForm.vue'

const props = defineProps(modalFormProps)
const emit = defineEmits(modalFormEmits)
const { t } = useBizKit()
const style = computed(() => ({ width: toCssLength(props.width), maxWidth: 'calc(100vw - 32px)' }))
// The card preset renders role="dialog" and receives our attrs, so `aria-label` names it.

// The card header uses role="heading" without the required aria-level.
function completeHeadings() {
  labelMissing(document, [['.bk-modal-form [role="heading"]', 'aria-level', '2']])
}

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
  <NModal
    class="bk-modal-form"
    preset="card"
    :show="props.open"
    :title="props.title"
    :aria-label="props.title"
    :style="style"
    @update:show="emit('update:open', $event)"
    @after-enter="completeHeadings"
    @after-leave="props.form.clearErrors()"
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
      <div class="bk-modal-form__footer">
        <NButton @click="emit('update:open', false)">
          {{ props.cancelText ?? t(props.readonly ? 'common.close' : 'common.cancel') }}
        </NButton>
        <NButton
          v-if="!props.readonly"
          type="primary"
          :loading="props.form.submitting"
          @click="submit"
        >
          {{ props.submitText ?? t('common.submit') }}
        </NButton>
      </div>
    </template>
  </NModal>
</template>
