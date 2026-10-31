<script setup lang="ts">
import { computed } from 'vue'
import { NButton, NDrawer, NDrawerContent, NModal } from 'naive-ui'
import type { Recordable } from '@hotshoe/shared'
import { modalFormEmits, modalFormProps, useHotshoe } from '@hotshoe/vue'
import { toCssLength } from './labels'
import { labelMissing } from './aria'
import ProForm from './ProForm.vue'

const props = defineProps(modalFormProps)
const emit = defineEmits(modalFormEmits)
const { t } = useHotshoe()
const style = computed(() => ({ width: toCssLength(props.width), maxWidth: 'calc(100vw - 32px)' }))
// The card preset and the drawer render role="dialog" and receive our attrs, so `aria-label`
// names them.

// The card header uses role="heading" without the required aria-level.
function completeHeadings() {
  labelMissing(document, [['.hs-modal-form [role="heading"]', 'aria-level', '2']])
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
  <NDrawer
    v-if="props.placement === 'drawer'"
    class="hs-modal-form hs-modal-form--drawer"
    placement="right"
    :show="props.open"
    :width="props.width"
    :aria-label="props.title"
    @update:show="emit('update:open', $event)"
    @after-leave="props.form.clearErrors()"
  >
    <NDrawerContent :title="props.title" closable>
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
        <div class="hs-modal-form__footer">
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
    </NDrawerContent>
  </NDrawer>
  <NModal
    v-else
    class="hs-modal-form"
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
      <div class="hs-modal-form__footer">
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
