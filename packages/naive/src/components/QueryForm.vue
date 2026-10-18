<script setup lang="ts">
import { ref } from 'vue'
import { NButton, NForm, NFormItem } from 'naive-ui'
import { BizField, queryFormEmits, queryFormProps, useBizKit, useQueryLayout } from '@bizkit/vue'
import { restoreLabelWidth } from './labels'

const props = defineProps(queryFormProps)
const emit = defineEmits(queryFormEmits)
const { t } = useBizKit()
const root = ref<HTMLElement>()
const { columns, visible, collapsible, expanded, spanOf, toggle } = useQueryLayout(
  root,
  () => props.form.fields,
  { columns: () => props.columns, collapsedRows: () => props.collapsedRows }
)

function search() {
  emit('search', props.form.getPayload({ omitEmpty: true }))
}

function reset() {
  props.form.reset()
  emit('reset', props.form.getPayload({ omitEmpty: true }))
}
</script>

<template>
  <div ref="root" class="bk-query-form">
    <NForm
      label-placement="left"
      :label-width="props.labelWidth ?? 'auto'"
      :show-feedback="false"
      @submit.prevent="search"
    >
      <div class="bk-query-grid" :style="{ '--bk-query-columns': columns }">
        <NFormItem
          v-for="field in visible"
          :key="field.prop"
          :label="field.label"
          :style="{ gridColumn: `span ${spanOf(field)}` }"
          :data-prop="field.prop"
          @vue:mounted="restoreLabelWidth"
        >
          <slot
            :name="`field-${field.prop}`"
            v-bind="{
              field,
              model: props.form.model,
              value: props.form.model[field.prop],
              setValue: (value: unknown) => props.form.setValue(field.prop, value)
            }"
          >
            <BizField
              :value-type="field.valueType"
              :model-value="props.form.model[field.prop]"
              :options="field.options"
              :placeholder="field.placeholder"
              :label="field.label"
              :disabled="field.disabled"
              :loading="field.optionsLoading"
              :field-props="{ clearable: true, ...field.fieldProps }"
              @update:model-value="props.form.setValue(field.prop, $event)"
            />
          </slot>
        </NFormItem>
        <div class="bk-query-actions">
          <NButton type="primary" attr-type="submit" :loading="props.loading">
            {{ t('common.search') }}
          </NButton>
          <NButton attr-type="button" @click="reset">{{ t('common.reset') }}</NButton>
          <NButton
            v-if="collapsible"
            text
            type="primary"
            attr-type="button"
            class="bk-query-toggle"
            :aria-expanded="expanded"
            @click="toggle"
          >
            {{ t(expanded ? 'common.collapse' : 'common.expand') }}
            <svg class="bk-query-toggle__icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </NButton>
        </div>
      </div>
    </NForm>
  </div>
</template>
