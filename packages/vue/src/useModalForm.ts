import { watch } from 'vue'
import type { MaybePromise, Recordable } from '@hotshoe/shared'
import type { FormController } from './useForm'

/**
 * The submit handler of a `ModalForm`, shared by every adapter: validates and saves through
 * `props.submit`, reports `success` and closes. A rejected save keeps the dialog open (the
 * request layer reports the failure), and a save that finishes after the user has closed the
 * dialog leaves alone whatever it was opened for since.
 */
export function useModalForm(
  props: {
    open: boolean
    form: FormController<any>
    submit?: (payload: Recordable) => MaybePromise<unknown>
  },
  emit: {
    (event: 'success', payload: Recordable): void
    (event: 'update:open', open: boolean): void
  }
) {
  let session = 0
  watch(
    () => props.open,
    () => session++,
    { flush: 'sync' }
  )

  async function submit() {
    const current = session
    let payload: Recordable = {}
    const saved = await props.form
      .submit(async (values) => {
        payload = values
        await props.submit?.(values)
      })
      .catch(() => false)
    if (!saved) return
    emit('success', payload)
    if (current === session) emit('update:open', false)
  }

  return { submit }
}
