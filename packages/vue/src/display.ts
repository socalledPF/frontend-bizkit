import { computed } from 'vue'
import type { FieldOption, ValueType } from '@hotshoe/shared'
import { displayText } from '@hotshoe/core'
import { useHotshoe } from './context'

/** Read-only text for a field component, identical on every adapter. */
export function useDisplayText(
  props: { modelValue?: unknown; options: FieldOption[] },
  valueType: ValueType
) {
  const kit = useHotshoe()
  return computed(() =>
    displayText(props.modelValue, { t: kit.t, valueType, options: props.options })
  )
}
