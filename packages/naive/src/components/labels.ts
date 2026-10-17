import { computed } from 'vue'

/** Maps the contract's label position onto Naive's placement + alignment pair. */
export function useLabelLayout(props: {
  labelPosition: 'left' | 'right' | 'top'
  labelWidth?: string | number
}) {
  return {
    placement: computed(() => (props.labelPosition === 'top' ? 'top' : 'left')),
    align: computed(() => (props.labelPosition === 'left' ? 'left' : 'right')),
    width: computed(() => props.labelWidth ?? 'auto')
  }
}

export const toCssLength = (value: string | number | undefined) =>
  typeof value === 'number' ? `${value}px` : value
