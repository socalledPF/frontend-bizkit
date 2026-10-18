<script setup lang="ts">
import { computed } from 'vue'
import { NForm, NFormItem } from 'naive-ui'
import { BizField, proFormProps, type FormField } from '@bizkit/vue'
import { restoreLabelWidth, useLabelLayout } from './labels'

const props = defineProps(proFormProps)
const { placement, align, width } = useLabelLayout(props)
const span = (field: FormField) => Math.min(field.span, props.columns)
// `true` would mark every field; `undefined` lets Naive mark the required ones.
const requireMark = computed(() => (props.readonly ? false : undefined))
</script>

<template>
  <NForm
    class="bk-pro-form"
    :label-placement="placement"
    :label-align="align"
    :label-width="width"
    :show-require-mark="requireMark"
    @submit.prevent
  >
    <div class="bk-form-grid" :style="{ '--bk-form-columns': props.columns }">
      <NFormItem
        v-for="field in props.form.fields"
        :key="field.prop"
        :label="field.label"
        :required="field.required"
        :feedback="field.error"
        :validation-status="field.error ? 'error' : undefined"
        :style="{ gridColumn: `span ${span(field)}` }"
        :data-prop="field.prop"
        @vue:mounted="restoreLabelWidth"
      >
        <div class="bk-form-control">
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
              :readonly="props.readonly"
              :field-props="field.fieldProps"
              @update:model-value="props.form.setValue(field.prop, $event)"
            />
          </slot>
          <div v-if="field.tooltip && !props.readonly" class="bk-form-tip">
            {{ field.tooltip }}
          </div>
        </div>
      </NFormItem>
    </div>
    <slot name="actions" />
  </NForm>
</template>
