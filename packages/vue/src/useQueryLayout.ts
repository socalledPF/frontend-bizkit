import { computed, onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

export interface QueryLayoutOptions {
  /** Most columns per row on wide containers. */
  columns: () => number
  /** Rows shown while collapsed, including the row holding the actions. */
  collapsedRows: () => number
  /** Narrowest a field may get before a column is dropped; default 260px. */
  minFieldWidth?: number
}

/**
 * Responsive grid for query forms: columns follow the container width, and when collapsed
 * only the fields fitting in `collapsedRows` stay visible, leaving the last cell for actions.
 */
export function useQueryLayout<F extends { span: number }>(
  container: Ref<HTMLElement | undefined>,
  fields: () => F[],
  options: QueryLayoutOptions
) {
  const width = ref(0)
  const expanded = ref(false)
  let observer: ResizeObserver | undefined
  let frame = 0

  onMounted(() => {
    if (!container.value || typeof ResizeObserver === 'undefined') return
    observer = new ResizeObserver(([entry]) => {
      // Relayout in the next frame: changing columns inside the callback resizes the
      // container again and trips "ResizeObserver loop completed" errors.
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => (width.value = entry.contentRect.width))
    })
    observer.observe(container.value)
  })
  onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
    observer?.disconnect()
  })

  const columns = computed(() => {
    const max = Math.max(1, options.columns())
    if (!width.value) return max
    return Math.min(max, Math.max(1, Math.floor(width.value / (options.minFieldWidth ?? 260))))
  })
  // The actions take one cell; always keep at least one field visible on narrow screens.
  const capacity = computed(() =>
    Math.max(1, columns.value * Math.max(1, options.collapsedRows()) - 1)
  )
  const spanOf = (field: F) => Math.min(Math.max(1, field.span), columns.value)
  const totalSpan = computed(() => fields().reduce((sum, field) => sum + spanOf(field), 0))
  const collapsible = computed(() => totalSpan.value > capacity.value)
  const visible = computed(() => {
    if (!collapsible.value || expanded.value) return fields()
    let used = 0
    return fields().filter((field) => (used += spanOf(field)) <= capacity.value)
  })

  /** Fields folded away while collapsed, e.g. for a "more filters (3)" toggle. */
  const hiddenCount = computed(() =>
    collapsible.value && !expanded.value ? fields().length - visible.value.length : 0
  )

  return {
    columns,
    expanded,
    collapsible,
    visible,
    hiddenCount,
    spanOf,
    toggle: () => (expanded.value = !expanded.value)
  }
}
