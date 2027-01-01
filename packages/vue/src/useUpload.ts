import { computed, inject, onBeforeUnmount, ref, shallowRef, warn, watch } from 'vue'
import type { Recordable, UploadItem, UploadRequest } from '@hotshoe/shared'
import { screenFiles, type UploadLimits } from '@hotshoe/core'
import { useHotshoe } from './context'
import { REPORT_UPLOADS, type UnfinishedUploads } from './uploads'

/** One row of an upload field: a completed file, or one still uploading or failed. */
export interface UploadEntry {
  uid: string
  name: string
  url?: string
  size?: number
  type?: string
  status: 'uploading' | 'done' | 'error'
  /** 0–100 */
  percent: number
  /** The message to show for failed uploads. */
  error?: string
}

export interface UploadFieldOptions extends UploadLimits {
  listType: 'text' | 'picture'
  multiple: boolean
}

const semanticKeys = ['accept', 'maxSize', 'maxCount', 'listType', 'multiple', 'request']

/**
 * Headless state for `upload` fields, shared by every adapter: screens picked files against
 * the field's limits, sends them through the kit's uploader in parallel, tracks progress and
 * failures, and emits only completed files as the value; the form hears of the others and waits
 * for them. With `maxCount: 1` another pick replaces the file. Limits come from `fieldProps`
 * (`accept`, `maxSize` in MB, `maxCount`, `listType`, `multiple`), as does `request`, which
 * replaces the kit's uploader for this field; `passthrough` is the rest.
 */
export function useUpload(
  props: { modelValue?: unknown; fieldProps: Recordable; disabled: boolean; readonly: boolean },
  emit: (value: UploadItem[]) => void
) {
  const kit = useHotshoe()
  const uploader = () => (props.fieldProps.request as UploadRequest | undefined) ?? kit.upload
  const options = computed<UploadFieldOptions>(() => {
    const { accept, maxSize, maxCount, listType, multiple } = props.fieldProps
    return {
      accept: accept as string | undefined,
      maxSize: maxSize as number | undefined,
      maxCount: maxCount as number | undefined,
      listType: listType === 'picture' ? 'picture' : 'text',
      multiple: (multiple as boolean | undefined) ?? maxCount !== 1
    }
  })
  const passthrough = computed(() =>
    Object.fromEntries(
      Object.entries(props.fieldProps).filter(([key]) => !semanticKeys.includes(key))
    )
  )

  const single = () => options.value.maxCount === 1

  // Completions can land before the parent writes the value back; build on what we emitted.
  const emitted = shallowRef<UploadItem[]>()
  watch(
    () => props.modelValue,
    () => (emitted.value = undefined)
  )
  const committed = computed<UploadItem[]>(
    () => emitted.value ?? (Array.isArray(props.modelValue) ? props.modelValue : [])
  )
  const commit = (next: UploadItem[]) => {
    emitted.value = next
    emit(next)
  }

  const pending = ref<Array<UploadEntry & { file: File }>>([])
  const controllers = new Map<string, AbortController>()
  let sequence = 0

  const entries = computed<UploadEntry[]>(() => [
    ...committed.value.map((item, index) => ({
      uid: `done-${index}-${item.id ?? item.url ?? item.name}`,
      name: item.name,
      url: item.url,
      size: item.size,
      type: item.type,
      status: 'done' as const,
      percent: 100
    })),
    ...pending.value.map(({ file: _file, ...entry }) => entry)
  ])

  const patch = (uid: string, change: Partial<UploadEntry>) => {
    pending.value = pending.value.map((entry) =>
      entry.uid === uid ? { ...entry, ...change } : entry
    )
  }

  function start(file: File, uid = `upload-${++sequence}`) {
    const controller = new AbortController()
    controllers.set(uid, controller)
    pending.value = [
      ...pending.value,
      {
        uid,
        name: file.name,
        size: file.size,
        type: file.type,
        status: 'uploading',
        percent: 0,
        file
      }
    ]
    uploader()!(file, {
      signal: controller.signal,
      // All sent is not done: a proxy may have the file long before the backend answers.
      onProgress: (percent) => patch(uid, { percent: Math.max(0, Math.min(99, percent)) })
    }).then(
      (item) => {
        if (controllers.get(uid) !== controller) return
        controllers.delete(uid)
        // In this order the file is never missing from both.
        commit([
          ...(single() ? [] : committed.value),
          { size: file.size, type: file.type, ...item }
        ])
        pending.value = pending.value.filter((entry) => entry.uid !== uid)
      },
      () => {
        if (controllers.get(uid) !== controller) return
        controllers.delete(uid)
        patch(uid, { status: 'error', error: kit.t('upload.failed') })
      }
    )
  }

  /** Screens and uploads newly picked files. */
  function choose(files: File[]) {
    if (props.disabled || props.readonly || !files.length) return
    const uploading = pending.value.filter((entry) => entry.status === 'uploading').length
    const { accepted, rejected } = screenFiles(
      files,
      options.value,
      single() ? 0 : committed.value.length + uploading
    )
    for (const { file, reason } of rejected) {
      const max = reason === 'count' ? options.value.maxCount : options.value.maxSize
      kit.feedback.message({
        type: 'error',
        content: kit.t(`upload.${reason}`, { name: file.name, max })
      })
    }
    if (!accepted.length) return
    if (!uploader()) {
      warn('[hotshoe] `upload` fields need createHotshoe({ upload }).')
      kit.feedback.message({ type: 'error', content: kit.t('upload.unavailable') })
      return
    }
    // The completed file stays until its replacement is uploaded, which may fail.
    if (single()) pending.value.forEach((entry) => remove(entry.uid))
    accepted.forEach((file) => start(file))
  }

  /** Removes a completed file from the value, or cancels/discards a pending one. */
  function remove(uid: string) {
    if (props.disabled || props.readonly) return
    controllers.get(uid)?.abort()
    controllers.delete(uid)
    if (pending.value.some((entry) => entry.uid === uid)) {
      pending.value = pending.value.filter((entry) => entry.uid !== uid)
      return
    }
    const index = entries.value.findIndex((entry) => entry.uid === uid)
    if (index >= 0) commit(committed.value.filter((_, position) => position !== index))
  }

  /** Uploads a failed file again. */
  function retry(uid: string) {
    const entry = pending.value.find((candidate) => candidate.uid === uid)
    if (!entry || entry.status !== 'error') return
    pending.value = pending.value.filter((candidate) => candidate.uid !== uid)
    start(entry.file, uid)
  }

  const report = inject(REPORT_UPLOADS, undefined)
  const source = {}
  const unfinished = computed<UnfinishedUploads | undefined>(() => {
    if (!pending.value.length) return undefined
    return pending.value.some((entry) => entry.status === 'uploading') ? 'uploading' : 'error'
  })
  // Sync, so that a form submitted right after the pick already knows.
  watch(unfinished, (state) => report?.(source, state), { flush: 'sync' })

  onBeforeUnmount(() => {
    report?.(source)
    controllers.forEach((controller) => controller.abort())
    controllers.clear()
  })

  return { options, passthrough, entries, choose, remove, retry }
}
