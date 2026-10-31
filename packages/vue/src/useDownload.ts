import { inject, reactive, ref } from 'vue'
import type { MaybePromise } from '@hotshoe/shared'
import { downloadBlob } from '@hotshoe/utils'
import { HOTSHOE_KEY } from './context'

/** What a download request resolves to; `RequestClient.download()` results fit as they are. */
export interface DownloadFile {
  data: Blob | ArrayBuffer | string
  fileName?: string
}

export interface UseDownloadOptions<Args extends unknown[]> {
  /** Used when the response carries no file name. */
  fileName?: string | ((...args: Args) => string)
  /** Shown through the kit's feedback after a successful download. */
  successMessage?: string
  onError?: (error: unknown) => void
}

/**
 * Wraps an export/download request: tracks `loading`, ignores repeated clicks while one is
 * running and saves the file. `run` resolves whether the file was saved and never rejects;
 * request errors are usually reported by the request layer already.
 */
export function useDownload<Args extends unknown[]>(
  request: (...args: Args) => MaybePromise<DownloadFile | Blob>,
  options: UseDownloadOptions<Args> = {}
) {
  const kit = inject(HOTSHOE_KEY, null)
  const loading = ref(false)

  async function run(...args: Args) {
    if (loading.value) return false
    loading.value = true
    try {
      const result = await request(...args)
      const file = result instanceof Blob ? { data: result } : result
      const fallback =
        typeof options.fileName === 'function' ? options.fileName(...args) : options.fileName
      downloadBlob(file.data, file.fileName || fallback || 'download')
      if (options.successMessage) {
        kit?.feedback.message({ type: 'success', content: options.successMessage })
      }
      return true
    } catch (error) {
      options.onError?.(error)
      return false
    } finally {
      loading.value = false
    }
  }

  return reactive({ loading, run })
}
