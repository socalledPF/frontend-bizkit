import { computed, defineComponent, h, ref, watch, type PropType } from 'vue'
import type { MaybePromise } from '@bizkit/shared'
import { BizField } from './BizField'
import { useBizKit } from './context'

export const statusSwitchProps = {
  /** The record's current value, e.g. RuoYi's `'0'` (normal) or `'1'` (disabled). */
  modelValue: { type: null, default: undefined },
  activeValue: { type: null, default: true },
  inactiveValue: { type: null, default: false },
  /** Saves the new value; when it rejects, the switch goes back (the request layer reports why). */
  request: {
    type: Function as PropType<(value: unknown) => MaybePromise<unknown>>,
    required: true
  },
  /** Accessible name of the switch, e.g. `user003 账号启用`. */
  label: { type: String, default: undefined },
  /** The record named in the confirmation, e.g. `user003`. */
  name: { type: String, default: undefined },
  /** The record's noun in the confirmation, e.g. `用户`. */
  entity: { type: String, default: '' },
  /** Words for turning it on and off; default 启用 / 停用. */
  activeText: { type: String, default: undefined },
  inactiveText: { type: String, default: undefined },
  /** Ask first (default), never, or with your own text for the value about to be saved. */
  confirm: {
    type: [Boolean, Function] as PropType<boolean | ((value: unknown) => string)>,
    default: true
  },
  /** Show `{action}成功` once saved. */
  successMessage: { type: Boolean, default: true },
  disabled: { type: Boolean, default: false }
} as const

export const statusSwitchEmits = {
  'update:modelValue': (_value: unknown) => true,
  /** After the backend accepted the new value. */
  change: (_value: unknown) => true
}

/**
 * A status toggled in place, e.g. in a table cell: confirms, shows the new state at once, saves
 * it and goes back when saving fails. Write the saved value back into the row on `change` —
 * with the `update` of `BizCrudPage`'s cell slots, or `table.updateRow` — so edit dialogs and
 * later reloads agree with the backend; the switch follows `modelValue` whenever it changes.
 * Built on the `switch` field, so it runs on every adapter.
 */
export const BizStatusSwitch = defineComponent({
  name: 'BizStatusSwitch',
  props: statusSwitchProps,
  emits: statusSwitchEmits,
  setup(props, { emit }) {
    const kit = useBizKit()
    const { t } = kit
    const shown = ref<unknown>(props.modelValue)
    const saving = ref(false)
    watch(
      () => props.modelValue,
      (value) => (shown.value = value)
    )
    const on = computed(() => shown.value === props.activeValue)

    async function toggle(checked: unknown) {
      if (saving.value) return
      const previous = shown.value
      const next = checked ? props.activeValue : props.inactiveValue
      const action = checked
        ? (props.activeText ?? t('status.enable'))
        : (props.inactiveText ?? t('status.disable'))
      if (props.confirm) {
        const content =
          typeof props.confirm === 'function'
            ? props.confirm(next)
            : props.name
              ? t('status.confirmNamed', { action, entity: props.entity, name: props.name })
              : t('status.confirm', { action })
        if (!(await kit.feedback.confirm({ content }))) return
      }
      shown.value = next
      saving.value = true
      try {
        await props.request(next)
      } catch {
        shown.value = previous
        return
      } finally {
        saving.value = false
      }
      emit('update:modelValue', next)
      emit('change', next)
      if (props.successMessage) {
        kit.feedback.message({ type: 'success', content: t('status.success', { action }) })
      }
    }

    // Every adapter's switch takes `loading` through fieldProps.
    return () =>
      h(BizField, {
        valueType: 'switch',
        modelValue: on.value,
        label: props.label,
        disabled: props.disabled || saving.value,
        fieldProps: { loading: saving.value },
        'onUpdate:modelValue': toggle
      })
  }
})
