<script setup lang="ts">
import { ref } from 'vue'
import { ElButton, ElLink, ElProgress } from 'element-plus'
import {
  fieldComponentEmits,
  fieldComponentProps,
  useHotshoe,
  useDisplayText,
  useUpload
} from '@hotshoe/vue'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const { t } = useHotshoe()
const text = useDisplayText(props, 'upload')
const { options, passthrough, entries, choose, remove, retry } = useUpload(props, (value) =>
  emit('update:modelValue', value)
)
// A hidden native input does the picking; Element Plus' button triggers it and our list
// renders the headless state, so no second file state lives inside ElUpload.
const input = ref<HTMLInputElement>()

function onChange(event: Event) {
  const target = event.target as HTMLInputElement
  choose([...(target.files ?? [])])
  target.value = ''
}
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <div
    v-else
    class="hs-upload"
    :class="`hs-upload--${options.listType}`"
    role="group"
    :aria-label="props.label"
  >
    <input
      ref="input"
      class="hs-upload__input"
      type="file"
      tabindex="-1"
      aria-hidden="true"
      :accept="options.accept"
      :multiple="options.multiple"
      :disabled="props.disabled"
      @change="onChange"
    />
    <ElButton v-bind="passthrough" :disabled="props.disabled" @click="input?.click()">
      {{ t('upload.select') }}
    </ElButton>
    <ul v-if="entries.length" class="hs-upload__list">
      <li
        v-for="entry in entries"
        :key="entry.uid"
        class="hs-upload__item"
        :class="`is-${entry.status}`"
      >
        <img
          v-if="options.listType === 'picture' && entry.url"
          class="hs-upload__thumb"
          :src="entry.url"
          :alt="entry.name"
        />
        <ElLink
          v-else-if="entry.url"
          class="hs-upload__name"
          type="primary"
          :href="entry.url"
          target="_blank"
          rel="noopener"
        >
          {{ entry.name }}
        </ElLink>
        <span v-else class="hs-upload__name">{{ entry.name }}</span>
        <ElProgress
          v-if="entry.status === 'uploading'"
          class="hs-upload__progress"
          :percentage="entry.percent"
          :stroke-width="4"
          :aria-label="`${entry.name} ${t('upload.uploading')}`"
        />
        <span v-if="entry.status === 'error'" class="hs-upload__error">{{ entry.error }}</span>
        <ElButton
          v-if="entry.status === 'error'"
          link
          type="primary"
          :disabled="props.disabled"
          @click="retry(entry.uid)"
        >
          {{ t('upload.retry') }}
        </ElButton>
        <ElButton
          link
          type="danger"
          :disabled="props.disabled"
          :aria-label="t('upload.remove', { name: entry.name })"
          @click="remove(entry.uid)"
        >
          {{ t('upload.removeAction') }}
        </ElButton>
      </li>
    </ul>
  </div>
</template>
