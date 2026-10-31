import { createDiscreteApi } from 'naive-ui'
import type { AdapterFeedback } from '@hotshoe/vue'

export type NaiveFeedbackOptions = Parameters<typeof createDiscreteApi>[1]

/**
 * Uses Naive's discrete API so hosts need no message/dialog providers. The API mounts lazily
 * on first use, keeping imports side-effect free and SSR safe; `options` may be a getter so
 * the adapter can fill in the kit's theme and locale once it is installed.
 */
export function createNaiveFeedback(
  options?: NaiveFeedbackOptions | (() => NaiveFeedbackOptions)
): AdapterFeedback {
  const createApi = () =>
    createDiscreteApi(['message', 'dialog'], typeof options === 'function' ? options() : options)
  let api: ReturnType<typeof createApi> | undefined
  const getApi = () => (api ??= createApi())

  return {
    message({ content, type, duration }) {
      getApi().message.create(content, { type, ...(duration === undefined ? {} : { duration }) })
    },
    confirm({ content, title, type, confirmText, cancelText }) {
      return new Promise<boolean>((resolve) => {
        getApi().dialog.create({
          type,
          title,
          content,
          positiveText: confirmText,
          negativeText: cancelText,
          onPositiveClick: () => resolve(true),
          // Fires after every close; a confirmed promise is already settled by then.
          onAfterLeave: () => resolve(false)
        })
      })
    }
  }
}
