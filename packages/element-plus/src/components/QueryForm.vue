<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton, ElForm, ElFormItem } from 'element-plus'
import { BizField, queryFormEmits, queryFormProps, useBizKit, useQueryLayout } from '@bizkit/vue'

const props = defineProps(queryFormProps)
const emit = defineEmits(queryFormEmits)
const { t } = useBizKit()
const root = ref<HTMLElement>()
const { columns, visible, collapsible, expanded, spanOf, toggle } = useQueryLayout(
  root,
  () => props.form.fields,
  { columns: () => props.columns, collapsedRows: () => props.collapsedRows }
)
const labelWidth = computed(() =>
  typeof props.labelWidth === 'number' ? `${props.labelWidth}px` : (props.labelWidth ?? 'auto')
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
    <ElForm :label-width="labelWidth" @submit.prevent="search">
      <div class="bk-query-grid" :style="{ '--bk-query-columns': columns }">
        <ElFormItem
          v-for="field in visible"
          :key="field.prop"
          :label="field.label"
          :style="{ gridColumn: `span ${spanOf(field)}` }"
          :data-prop="field.prop"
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
        </ElFormItem>
        <div class="bk-query-actions">
          <ElButton type="primary" native-type="submit" :loading="props.loading">
            {{ t('common.search') }}
          </ElButton>
          <ElButton @click="reset">{{ t('common.reset') }}</ElButton>
          <ElButton
            v-if="collapsible"
            link
            type="primary"
            class="bk-query-toggle"
            :aria-expanded="expanded"
            @click="toggle"
          >
            {{ t(expanded ? 'common.collapse' : 'common.expand') }}
            <svg class="bk-query-toggle__icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </ElButton>
        </div>
      </div>
    </ElForm>
  </div>
</template>
