import { computed, defineComponent, h, warn, type PropType } from 'vue'
import type { ValueType } from '@hotshoe/shared'
import { fieldComponentEmits, fieldComponentProps } from './contracts'
import { useHotshoe } from './context'

/** Renders whichever component the active adapter registered for `valueType`. */
export const HsField = defineComponent({
  name: 'HsField',
  inheritAttrs: false,
  props: {
    valueType: { type: String as PropType<ValueType>, default: 'text' },
    ...fieldComponentProps
  },
  emits: fieldComponentEmits,
  setup(props, { attrs, emit, slots }) {
    const kit = useHotshoe()
    const component = computed(() => kit.resolveField(props.valueType))

    return () => {
      if (!component.value) {
        warn(
          `[hotshoe] No field component for valueType "${props.valueType}" on adapter "${kit.adapter.name}".`
        )
        return null
      }
      return h(
        component.value,
        {
          ...attrs,
          modelValue: props.modelValue,
          options: props.options,
          placeholder: props.placeholder,
          label: props.label,
          disabled: props.disabled,
          loading: props.loading,
          readonly: props.readonly,
          fieldProps: props.fieldProps,
          remote: props.remote,
          columns: props.columns,
          errors: props.errors,
          'onUpdate:modelValue': (value: unknown) => emit('update:modelValue', value)
        },
        slots
      )
    }
  }
})
