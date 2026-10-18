<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { BizField, useBizKit, useForm } from '@bizkit/vue'
import PageHeader from './PageHeader.vue'
import PgIcon from './PgIcon.vue'
import { demoSchema } from './schema'

const kit = useBizKit()
const mobile = kit.adapter.platform === 'mobile'
const form = useForm({ schema: demoSchema })
const readonly = ref(false)
const confirmResult = ref('')
const columns = shallowRef<1 | 2>(2)
// Set once the form has been validated, so rules show passed instead of pending.
const checked = shallowRef(false)
const wide = new Set(['textarea', 'upload'])

async function save() {
  checked.value = true
  if (!(await form.validate())) return
  const confirmed = await kit.feedback.confirm({ content: `保存用户「${form.model.name}」？` })
  confirmResult.value = confirmed ? 'confirmed' : 'cancelled'
  if (confirmed) kit.feedback.message({ type: 'success', content: '已保存' })
}

function reset() {
  form.reset()
  checked.value = false
}

const json = computed(() => JSON.stringify(form.model, null, 2))
// Colors the JSON without changing its text, which tests read back.
const tokens = computed(() => {
  const pattern =
    /("(?:\\.|[^"\\])*")(\s*:)?|\b(?:true|false)\b|\bnull\b|-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi
  const result: Array<{ text: string; kind?: string }> = []
  let last = 0
  for (const match of json.value.matchAll(pattern)) {
    if (match.index > last) result.push({ text: json.value.slice(last, match.index) })
    const [text, string, colon] = match
    const kind = string
      ? colon
        ? 'key'
        : 'string'
      : /^(?:true|false)$/.test(text)
        ? 'boolean'
        : text === 'null'
          ? 'null'
          : 'number'
    if (colon) result.push({ text: string, kind }, { text: colon })
    else result.push({ text, kind })
    last = match.index + text.length
  }
  result.push({ text: json.value.slice(last) })
  return result
})

async function copy() {
  // Absent outside secure contexts.
  if (!navigator.clipboard) return
  await navigator.clipboard.writeText(json.value)
  kit.feedback.message({ type: 'success', content: '模型已复制' })
}

// What each rule in demoSchema checks, shown next to its current outcome.
const rules = [
  { prop: 'name', label: '姓名', rule: '必填' },
  { prop: 'age', label: '年龄', rule: '18–65' },
  { prop: 'attachments', label: '附件', rule: '≤ 5 MB，最多 3 个' }
] as const
const validation = computed(() =>
  rules.map((item) => {
    const error = form.errors[item.prop]
    const state = error ? 'failed' : checked.value ? 'passed' : 'pending'
    const text = error ?? (checked.value ? `通过 · ${item.rule}` : item.rule)
    return { ...item, state, text } as const
  })
)
const linkage = computed(() => [
  {
    label: '昵称',
    state: form.model.enabled ? '可填写' : '已禁用',
    rule: '“启用”关闭时禁用'
  },
  {
    label: '接收通知',
    state: form.model.enabled ? '已显示' : '已隐藏',
    rule: '“启用”打开时显示'
  }
])
</script>

<template>
  <section class="demo" aria-labelledby="fields-title">
    <PageHeader
      group="组件"
      title="字段"
      title-id="fields-title"
      description="每种内置字段类型各一个，校验与联动由 useForm 处理，页面只依赖 @bizkit/vue。"
      :apis="['useForm', 'BizField', 'defineSchema']"
    >
      <template #actions>
        <label class="pg-switch">
          <input v-model="readonly" type="checkbox" role="switch" />
          只读模式
        </label>
        <button type="button" class="pg-button" @click="reset">重置</button>
        <button type="button" class="pg-button pg-button--primary" @click="save">保存</button>
      </template>
    </PageHeader>

    <div class="demo__body">
      <section class="pg-card demo__card" aria-labelledby="demo-title">
        <header class="pg-card__header">
          <h2 id="demo-title" class="pg-card__title">用户信息</h2>
          <span class="pg-card__meta">{{ form.fields.length }} 个字段</span>
          <div
            v-if="!mobile"
            class="pg-segmented pg-segmented--small demo__columns"
            role="group"
            aria-label="表单列数"
          >
            <button type="button" :aria-pressed="columns === 1" @click="columns = 1">1 列</button>
            <button type="button" :aria-pressed="columns === 2" @click="columns = 2">2 列</button>
          </div>
        </header>

        <div class="demo__form" :class="{ 'demo__form--two': columns === 2 && !mobile }">
          <div
            v-for="field in form.fields"
            :key="field.prop"
            class="demo__row"
            :class="{ 'demo__row--wide': wide.has(field.valueType) }"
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
              <p v-if="field.error" class="demo__error" role="alert">
                <PgIcon name="failed" :size="12" />{{ field.error }}
              </p>
            </div>
          </div>
        </div>
      </section>

      <aside class="demo__inspector" aria-label="检查器">
        <section class="pg-card demo__model" aria-labelledby="model-title">
          <header class="pg-card__header">
            <h2 id="model-title" class="pg-card__title">实时模型</h2>
            <code class="pg-card__meta">form.model</code>
            <button
              type="button"
              class="pg-button pg-button--icon demo__copy"
              aria-label="复制模型"
              title="复制模型"
              @click="copy"
            >
              <PgIcon name="copy" :size="14" />
            </button>
          </header>
          <pre
            data-testid="model"
          ><span v-for="(token, index) in tokens" :key="index" :class="token.kind && `is-${token.kind}`">{{ token.text }}</span></pre>
          <p class="demo__confirm" data-testid="confirm-result">{{ confirmResult }}</p>
        </section>

        <section class="pg-card demo__list" aria-labelledby="rules-title">
          <h2 id="rules-title" class="pg-card__title">校验</h2>
          <ul>
            <li v-for="item in validation" :key="item.prop" :class="`is-${item.state}`">
              <PgIcon :name="item.state" :size="14" />
              <span class="demo__list-label">{{ item.label }}</span>
              <span>{{ item.text }}</span>
            </li>
          </ul>
        </section>

        <section class="pg-card demo__list" aria-labelledby="linkage-title">
          <h2 id="linkage-title" class="pg-card__title">联动</h2>
          <ul>
            <li v-for="item in linkage" :key="item.label">
              <span class="demo__list-label">{{ item.label }}</span>
              <span class="demo__state">{{ item.state }}</span>
              <span>{{ item.rule }}</span>
            </li>
          </ul>
        </section>
      </aside>
    </div>
  </section>
</template>

<style>
.demo__body {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 20px;
}

.demo__card {
  flex: 999 1 520px;
}

.demo__columns {
  margin-left: auto;
}

.demo__form {
  display: grid;
  gap: 18px 32px;
  padding: 20px;
}

.demo__form--two {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.demo__form--two .demo__row--wide {
  grid-column: 1 / -1;
}

.demo__row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
}

.demo__label {
  color: #374151;
  text-align: right;
}

.demo__required {
  margin-right: 2px;
  color: #dc2626;
}

.demo__error {
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 4px 0 0;
  color: #dc2626;
  font-size: 12px;
}

.demo__inspector {
  display: flex;
  flex: 1 1 300px;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.demo__model {
  overflow: hidden;
}

.demo__model .pg-card__header {
  padding: 8px 8px 8px 16px;
}

.demo__copy {
  width: 28px;
  height: 28px;
  margin-left: auto;
  color: var(--pg-muted);
  border-color: transparent;
}

/* Wraps instead of scrolling: a scrolling box would need its own keyboard focus. */
.demo__model pre {
  margin: 0;
  padding: 14px 16px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  color: #e2e8f0;
  font-family: var(--pg-mono);
  font-size: 12.5px;
  line-height: 1.7;
  background: #0f172a;
}

.demo__model .is-key {
  color: #7dd3fc;
}

.demo__model .is-string {
  color: #fcd34d;
}

.demo__model .is-boolean {
  color: #f9a8d4;
}

.demo__model .is-number {
  color: #a5b4fc;
}

.demo__model .is-null {
  color: #94a3b8;
}

.demo__confirm:empty {
  display: none;
}

.demo__confirm {
  margin: 0;
  padding: 8px 16px;
  color: var(--pg-muted);
  font-size: 12px;
}

.demo__list {
  padding: 12px 16px;
}

.demo__list ul {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 8px 0 0;
  padding: 0;
  color: var(--pg-text-2);
  font-size: 13px;
  list-style: none;
}

.demo__list li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
}

.demo__list-label {
  min-width: 56px;
  color: var(--pg-text);
}

.demo__list .is-failed {
  color: #dc2626;
}

.demo__list .is-passed .pg-icon {
  color: #16a34a;
}

.demo__list .is-pending .pg-icon {
  color: #9ca3af;
}

.demo__state {
  padding: 0 6px;
  color: var(--pg-text-2);
  font-size: 12px;
  background: #f3f4f6;
  border-radius: 4px;
}

.pg--mobile .demo__label {
  text-align: left;
}

.pg--mobile .demo__form {
  padding: 16px;
}
</style>
