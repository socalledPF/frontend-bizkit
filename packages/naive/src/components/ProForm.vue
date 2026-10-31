<script setup lang="ts">
import { computed } from 'vue'
import { NForm, NFormItem } from 'naive-ui'
import { HsField, fieldBindings, proFormProps, type FormField } from '@hotshoe/vue'
import { restoreLabelWidth, useLabelLayout } from './labels'

const props = defineProps(proFormProps)
const { placement, align, width } = useLabelLayout(props)
const span = (field: FormField) => Math.min(field.span, props.columns)
// `true` would mark every field; `undefined` lets Naive mark the required ones.
const requireMark = computed(() => (props.readonly ? false : undefined))
</script>

<template>
  <NForm
    class="hs-pro-form"
    :label-placement="placement"
    :label-align="align"
    :label-width="width"
    :show-require-mark="requireMark"
    @submit.prevent
  >
    <div class="hs-form-grid" :style="{ '--hs-form-columns': props.columns }">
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
        <div class="hs-form-control">
          <slot
            :name="`field-${field.prop}`"
            v-bind="{
              field,
              model: props.form.model,
              value: props.form.model[field.prop],
              setValue: (value: unknown) => props.form.setValue(field.prop, value)
            }"
          >
            <HsField v-bind="fieldBindings(props.form, field, { readonly: props.readonly })" />
          </slot>
          <div v-if="field.tooltip && !props.readonly" class="hs-form-tip">
            {{ field.tooltip }}
          </div>
        </div>
      </NFormItem>
    </div>
    <slot name="actions" />
  </NForm>
</template>
