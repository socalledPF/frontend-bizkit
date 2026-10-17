import { computed } from 'vue'
import type { FieldOption, ValueType } from '@bizkit/shared'
import { displayText } from '@bizkit/core'
import { useBizKit } from './context'

/** Read-only text for a field component, identical on every adapter. */
export function useDisplayText(
  props: { modelValue?: unknown; options: FieldOption[] },
  valueType: ValueType
) {
  const kit = useBizKit()
  return computed(() =>
    displayText(props.modelValue, { t: kit.t, valueType, options: props.options })
  )
}
