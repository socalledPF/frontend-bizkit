import { defineComponent, h, type InjectionKey } from 'vue'
import type { UploadItem } from '@hotshoe/shared'
import { displayText } from '@hotshoe/core'
import { useHotshoe } from './context'

/** Files an upload control holds outside its value: some on their way, or only failed ones. */
export type UnfinishedUploads = 'uploading' | 'error'

/** Each control reports under a `source` of its own; without a state it holds none any more. */
export type ReportUploads = (source: object, state?: UnfinishedUploads) => void

/** From `HsField` to the `useUpload` below it, which may sit in a cell of a sub table. */
export const REPORT_UPLOADS: InjectionKey<ReportUploads | undefined> = Symbol('hotshoe-uploads')

/**
 * The value of an `upload` field, read-only: names that open their file, or thumbnails for
 * `listType: 'picture'`. Plain links and images, so every adapter shows the same.
 */
export const HsUploadFiles = defineComponent({
  name: 'HsUploadFiles',
  props: {
    modelValue: { type: null, default: undefined },
    listType: { type: String, default: 'text' }
  },
  setup(props) {
    const { t } = useHotshoe()

    return () => {
      const { modelValue: value } = props
      const picture = props.listType === 'picture'
      const files = (Array.isArray(value) ? value : []) as UploadItem[]
      const show = ({ name, url }: UploadItem) =>
        url
          ? h(
              'a',
              { class: 'hs-upload__link', href: url, target: '_blank', rel: 'noopener' },
              picture ? h('img', { class: 'hs-upload__thumb', src: url, alt: name }) : name
            )
          : name
      return h(
        'span',
        { class: ['hs-field-readonly', picture && files.length && 'hs-upload__thumbs'] },
        files.length
          ? files.flatMap((file, index) => (index && !picture ? [', ', show(file)] : [show(file)]))
          : displayText(value, { t, valueType: 'upload' })
      )
    }
  }
})
