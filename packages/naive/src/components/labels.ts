import { computed, type VNode } from 'vue'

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

/** A column width as pixels, for the `scroll-x` Naive needs to scroll a table sideways. */
export const toPixels = (value: string | number | undefined, fallback: number) =>
  typeof value === 'number' ? value : Number.parseFloat(value ?? '') || fallback

/**
 * Naive's auto label width clears a form item's inline width when it mounts, measures the label
 * and relies on the form's widest label changing to re-render every item. A field shown later
 * (expanded query fields, a `visible` flag turning true) is rarely the widest, so nothing
 * re-renders and its label falls out of line. Bind to `@vue:mounted`: one more render of the
 * item puts the width back.
 */
export const restoreLabelWidth = (vnode: VNode) => vnode.component?.proxy?.$forceUpdate()
