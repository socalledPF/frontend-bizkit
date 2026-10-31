import { showConfirmDialog, showToast } from 'vant'
import type { AdapterFeedback, FeedbackType } from '@hotshoe/vue'

const toastTypes: Record<FeedbackType, 'text' | 'success' | 'fail'> = {
  info: 'text',
  warning: 'text',
  success: 'success',
  error: 'fail'
}

/** Vant dialogs carry no severity icon, so the confirm `type` is intentionally ignored. */
export function createVantFeedback(): AdapterFeedback {
  return {
    message({ content, type, duration }) {
      showToast({
        message: content,
        type: toastTypes[type],
        ...(duration === undefined ? {} : { duration })
      })
    },
    confirm({ content, title, confirmText, cancelText }) {
      return showConfirmDialog({
        title,
        message: content,
        confirmButtonText: confirmText,
        cancelButtonText: cancelText
      }).then(
        () => true,
        () => false
      )
    }
  }
}
