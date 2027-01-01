import { defineComponent, h, watch, type PropType } from 'vue'
import type { MaybePromise, Recordable, UploadItem, UploadRequest } from '@hotshoe/shared'
import { HsButton, HsModalForm } from './components'
import { useHotshoe } from './context'
import { useDownload, type DownloadFile } from './useDownload'
import { useForm } from './useForm'

/** Sends the chosen spreadsheet; resolve `{ message }` to replace the default success text. */
export type ImportRequest = (
  file: File,
  options: { updateSupport: boolean }
) => MaybePromise<unknown>

export const importDialogProps = {
  open: { type: Boolean, default: false },
  title: { type: String, default: undefined },
  request: { type: Function as PropType<ImportRequest>, required: true },
  /** Downloads the import template; shows a "download template" action when given. */
  template: {
    type: Function as PropType<() => MaybePromise<DownloadFile | Blob>>,
    default: undefined
  },
  accept: { type: String, default: '.xlsx,.xls' },
  /** Megabytes. */
  maxSize: { type: Number, default: undefined },
  updateLabel: { type: String, default: undefined },
  /** Shown below the file, e.g. what updating does with empty cells. */
  tooltip: { type: String, default: undefined }
} as const

/** Keeps the picked file locally; the dialog sends it on submit together with the options. */
const keepLocal: UploadRequest = async (file) => ({
  name: file.name,
  size: file.size,
  type: file.type,
  file
})

const messageOf = (result: unknown) =>
  result && typeof result === 'object' && typeof (result as Recordable).message === 'string'
    ? ((result as Recordable).message as string)
    : undefined

/**
 * Spreadsheet import: pick one file, choose whether existing records are updated, submit.
 * Built from `HsModalForm` and an `upload` field, so it renders on every adapter.
 */
export const HsImportDialog = defineComponent({
  name: 'HsImportDialog',
  props: importDialogProps,
  emits: {
    'update:open': (_open: boolean) => true,
    success: (_result: unknown) => true
  },
  setup(props, { emit }) {
    const kit = useHotshoe()
    const { t } = kit
    const form = useForm<{ file: UploadItem[]; updateSupport: boolean }>({
      schema: [
        {
          prop: 'file',
          label: t('import.file'),
          form: { tooltip: props.tooltip },
          valueType: 'upload',
          defaultValue: [],
          rules: [{ required: true }],
          fieldProps: {
            accept: props.accept,
            maxSize: props.maxSize,
            maxCount: 1,
            request: keepLocal
          }
        },
        {
          prop: 'updateSupport',
          label: props.updateLabel ?? t('import.updateSupport'),
          valueType: 'switch',
          defaultValue: false
        }
      ]
    })
    const template = props.template ? useDownload(props.template) : undefined
    let result: unknown

    watch(
      () => props.open,
      (open) => open && form.reset()
    )

    async function submit(values: Recordable) {
      const [picked] = values.file as UploadItem[]
      result = await props.request(picked.file!, { updateSupport: Boolean(values.updateSupport) })
      kit.feedback.message({ type: 'success', content: messageOf(result) ?? t('import.success') })
    }

    return () =>
      h(
        HsModalForm,
        {
          open: props.open,
          title: props.title ?? t('import.title'),
          form,
          submit,
          submitText: t('import.submit'),
          'onUpdate:open': (open: boolean) => emit('update:open', open),
          onSuccess: () => emit('success', result)
        },
        template
          ? {
              actions: () =>
                h(
                  HsButton,
                  {
                    variant: 'text',
                    type: 'primary',
                    loading: template.loading,
                    onClick: () => void template.run()
                  },
                  () => t('import.template')
                )
            }
          : undefined
      )
  }
})
