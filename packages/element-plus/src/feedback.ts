import { ElMessage, ElMessageBox } from 'element-plus'
import type { AdapterFeedback } from '@hotshoe/vue'

export function createElementPlusFeedback(): AdapterFeedback {
  return {
    message({ content, type, duration }) {
      ElMessage({ message: content, type, ...(duration === undefined ? {} : { duration }) })
    },
    confirm({ content, title, type, confirmText, cancelText }) {
      return ElMessageBox.confirm(content, title, {
        type,
        confirmButtonText: confirmText,
        cancelButtonText: cancelText
      }).then(
        () => true,
        () => false
      )
    }
  }
}
