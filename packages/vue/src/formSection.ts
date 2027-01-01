import { nextTick } from 'vue'
import type { Recordable } from '@hotshoe/shared'
import type { FormController } from './useForm'

/**
 * Some fields of a form, for showing one form in several groups: give each `HsProForm` a
 * section. Only `fields` is narrowed, in the order of the schema; values, validation and
 * submitting are those of the whole form.
 */
export function formSection<M extends object = Recordable>(
  form: FormController<M>,
  props: readonly Extract<keyof M, string>[]
): FormController<M> {
  return new Proxy(form, {
    get: (target, key) =>
      key === 'fields'
        ? target.fields.filter((field) => props.includes(field.prop))
        : Reflect.get(target, key)
  })
}

/**
 * Brings the first field with an error into view and focuses its control, e.g. after `submit`
 * resolved to `false` in a form longer than the screen. `root` is the element holding the form,
 * or all its sections. Resolves to whether there was such a field.
 */
export async function focusFirstError(
  form: Pick<FormController<any>, 'errors'>,
  root: ParentNode | null | undefined
): Promise<boolean> {
  // The errors of a sub table's cells are found by their messages, which render first.
  await nextTick()
  const invalid = Object.keys(form.errors).map((key) => key.split('.')[0])
  // Every adapter marks the row of a field with `data-prop`.
  const row = [...(root?.querySelectorAll<HTMLElement>('[data-prop]') ?? [])].find((element) =>
    invalid.includes(element.dataset.prop!)
  )
  if (!row) return false
  row.scrollIntoView?.({ block: 'center' })
  const control = row.querySelector('.hs-sub-table__error')?.parentElement ?? row
  for (const element of control.querySelectorAll<HTMLElement>(
    'input, textarea, select, button, [tabindex]:not([tabindex="-1"])'
  )) {
    element.focus({ preventScroll: true })
    // Hidden and disabled ones do not take it.
    if (document.activeElement === element) break
  }
  return true
}
