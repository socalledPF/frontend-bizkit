<script setup lang="ts">
import { computed, onMounted, onUpdated, ref } from 'vue'
import { Uploader, type UploaderFileListItem } from 'vant'
import {
  fieldComponentEmits,
  fieldComponentProps,
  useHotshoe,
  useDisplayText,
  useUpload
} from '@hotshoe/vue'
import { labelMissing } from '../aria'

const props = defineProps(fieldComponentProps)
const emit = defineEmits(fieldComponentEmits)
const { t } = useHotshoe()
const text = useDisplayText(props, 'upload')
const { options, passthrough, entries, choose, remove, retry } = useUpload(props, (value) =>
  emit('update:modelValue', value)
)

// Vant's previews render the headless entries; its own delete icon is an unnamed div, so the
// cover slot carries named remove and retry buttons instead.
const statuses = { uploading: 'uploading', error: 'failed', done: '' } as const
const items = computed<Array<UploaderFileListItem & { uid: string; name: string }>>(() =>
  entries.value.map((entry) => ({
    uid: entry.uid,
    name: entry.name,
    url: entry.url,
    isImage: options.value.listType === 'picture' && Boolean(entry.url),
    status: statuses[entry.status],
    message:
      entry.status === 'uploading'
        ? `${Math.round(entry.percent)}%`
        : entry.status === 'error'
          ? entry.error
          : ''
  }))
)

// Vant's own max-count would silently drop extra files before our screening could report
// them, so only the picker's visibility follows the limit.
const full = computed(
  () => options.value.maxCount !== undefined && entries.value.length >= options.value.maxCount
)

function onRead(read: UploaderFileListItem | UploaderFileListItem[]) {
  const list = Array.isArray(read) ? read : [read]
  choose(list.flatMap((item) => (item.file ? [item.file] : [])))
}

// The picker's file input has no name of its own.
const root = ref<HTMLElement>()
const labelInput = () =>
  labelMissing(root.value, [['.van-uploader__input', 'aria-label', t('upload.select')]])
onMounted(labelInput)
onUpdated(labelInput)
</script>

<template>
  <span v-if="props.readonly" class="hs-field-readonly">{{ text }}</span>
  <div v-else ref="root" class="hs-upload" role="group" :aria-label="props.label">
    <Uploader
      v-bind="passthrough"
      :model-value="items"
      result-type="file"
      :accept="options.accept ?? ''"
      :multiple="options.multiple"
      :show-upload="!full"
      :disabled="props.disabled"
      :deletable="false"
      :preview-full-image="false"
      :after-read="onRead"
    >
      <template #preview-cover="item">
        <div class="hs-upload__cover">
          <span class="hs-upload__cover-name">{{ item.name }}</span>
          <button
            v-if="item.status === 'failed'"
            type="button"
            class="hs-upload__retry"
            :disabled="props.disabled"
            @click.stop="retry(item.uid)"
          >
            {{ t('upload.retry') }}
          </button>
          <button
            type="button"
            class="hs-upload__remove"
            :disabled="props.disabled"
            :aria-label="t('upload.remove', { name: item.name })"
            @click.stop="remove(item.uid)"
          >
            ×
          </button>
        </div>
      </template>
    </Uploader>
  </div>
</template>
