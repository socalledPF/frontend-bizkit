<script setup lang="ts">
import { computed } from 'vue'
import { ElForm, ElFormItem } from 'element-plus'
import { BizField, proFormProps, type FormField } from '@bizkit/vue'

const props = defineProps(proFormProps)
const labelWidth = computed(() =>
  typeof props.labelWidth === 'number' ? `${props.labelWidth}px` : (props.labelWidth ?? 'auto')
)
const span = (field: FormField) => Math.min(field.span, props.columns)
</script>

<template>
  <ElForm
    class="bk-pro-form"
    :label-width="labelWidth"
    :label-position="props.labelPosition"
    @submit.prevent
  >
    <div class="bk-form-grid" :style="{ '--bk-form-columns': props.columns }">
      <ElFormItem
        v-for="field in props.form.fields"
        :key="field.prop"
        :label="field.label"
        :required="field.required && !props.readonly"
        :error="field.error"
        :style="{ gridColumn: `span ${span(field)}` }"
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
            :readonly="props.readonly"
            :field-props="field.fieldProps"
            @update:model-value="props.form.setValue(field.prop, $event)"
          />
        </slot>
        <div v-if="field.tooltip && !props.readonly" class="bk-form-tip">{{ field.tooltip }}</div>
      </ElFormItem>
    </div>
    <slot name="actions" />
  </ElForm>
</template>
