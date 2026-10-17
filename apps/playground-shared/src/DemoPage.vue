<script setup lang="ts">
import { ref } from 'vue'
import { BizField, useBizKit, useForm } from '@bizkit/vue'
import { demoSchema } from './schema'

const kit = useBizKit()
const form = useForm({ schema: demoSchema })
const readonly = ref(false)
const confirmResult = ref('')

async function save() {
  if (!(await form.validate())) return
  const confirmed = await kit.feedback.confirm({ content: `保存用户「${form.model.name}」？` })
  confirmResult.value = confirmed ? 'confirmed' : 'cancelled'
  if (confirmed) kit.feedback.message({ type: 'success', content: '已保存' })
}
</script>

<template>
  <section class="demo" aria-labelledby="demo-title">
    <h2 id="demo-title">用户信息</h2>
    <p class="pg-hint">
      每种内置字段类型各一个，校验与联动由 useForm 处理，页面只依赖 @bizkit/vue。
    </p>

    <div class="demo__form">
      <div
        v-for="field in form.fields"
        :key="field.prop"
        class="demo__row"
        :data-testid="`field-${field.prop}`"
      >
        <span class="demo__label">
          <span v-if="field.required && !readonly" class="demo__required" aria-hidden="true"
            >*</span
          >
          {{ field.label }}
        </span>
        <div class="demo__control">
          <BizField
            :value-type="field.valueType"
            :model-value="form.model[field.prop]"
            :options="field.options"
            :label="field.label"
            :placeholder="field.placeholder"
            :disabled="field.disabled"
            :loading="field.optionsLoading"
            :readonly="readonly"
            :field-props="field.fieldProps"
            @update:model-value="form.setValue(field.prop, $event)"
          />
          <p v-if="field.error" class="demo__error" role="alert">{{ field.error }}</p>
        </div>
      </div>
    </div>

    <div class="demo__actions">
      <label class="demo__toggle">
        <input v-model="readonly" type="checkbox" />
        只读模式
      </label>
      <button type="button" class="pg-button pg-button--primary" @click="save">保存</button>
    </div>

    <section class="demo__output" aria-label="当前模型">
      <pre data-testid="model">{{ JSON.stringify(form.model, null, 2) }}</pre>
      <p data-testid="confirm-result">{{ confirmResult }}</p>
    </section>
  </section>
</template>

<style>
.demo__form {
  display: grid;
  gap: 14px;
  padding: 16px;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
}

.demo__row {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
}

.demo__label {
  color: #374151;
  font-size: 14px;
}

.demo__required {
  margin-right: 2px;
  color: #dc2626;
}

.demo__error {
  margin: 4px 0 0;
  color: #dc2626;
  font-size: 12px;
}

.demo__actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 16px 0;
}

.demo__toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
}

.demo__output pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  margin: 0;
  padding: 12px;
  font-size: 13px;
  background: #f3f4f6;
  border-radius: 6px;
}
</style>
