import { computed, onBeforeUnmount, ref, shallowReactive, shallowRef, warn, watch } from 'vue'
import type { FieldOption, FieldOptionValue } from '@hotshoe/shared'
import { displayText, isEmptyValue } from '@hotshoe/core'
import { debounce } from '@hotshoe/utils'
import type { FieldRemote } from './contracts'
import { useHotshoe } from './context'

/**
 * Headless state for `remoteSelect` fields, shared by every adapter. Searches run through
 * `remote.search` (debounced, older ones aborted); `remote.resolve` fetches the labels of values
 * no search has returned yet, so an edit form shows the saved choice by name. Every option
 * seen is remembered, so the picked one keeps its label when later searches leave it out.
 */
export function useRemoteSelect(props: {
  modelValue?: unknown
  options: FieldOption[]
  loading: boolean
  remote?: FieldRemote
}) {
  const { t } = useHotshoe()
  const known = shallowReactive(new Map<FieldOptionValue, FieldOption>())
  const results = shallowRef<FieldOption[]>()
  const searching = ref(false)
  let searchControl: AbortController | undefined
  let resolveControl: AbortController | undefined

  const remember = (options: readonly FieldOption[]) => {
    for (const option of options) known.set(option.value, option)
  }
  watch(() => props.options, remember, { immediate: true })

  async function run(keyword: string) {
    if (!props.remote) return
    searchControl?.abort()
    const control = (searchControl = new AbortController())
    searching.value = true
    try {
      const found = await props.remote.search(keyword, { signal: control.signal })
      if (control.signal.aborted) return
      remember(found)
      results.value = found
    } catch (error) {
      if (!control.signal.aborted) warn(`[hotshoe] Remote search failed: ${String(error)}`)
    } finally {
      if (searchControl === control) searching.value = false
    }
  }
  const later = debounce(run, props.remote?.debounce ?? 300)

  // A new search (the form rebinds it when the field's dependencies change) makes the earlier
  // results stale: forget them, so the next opening searches again.
  watch(
    () => props.remote,
    () => {
      later.cancel()
      searchControl?.abort()
      searching.value = false
      results.value = undefined
    }
  )

  /** Searches as the user types; an empty keyword runs at once. */
  function search(keyword: string) {
    later.cancel()
    if (keyword) later(keyword)
    else void run('')
  }

  /** Call when the dropdown opens: the first opening lists what an empty search returns. */
  function open() {
    if (!results.value && !searching.value) void run('')
  }

  watch(
    () => props.modelValue,
    async (value) => {
      const resolve = props.remote?.resolve
      if (!resolve || isEmptyValue(value) || known.has(value as FieldOptionValue)) return
      resolveControl?.abort()
      const control = (resolveControl = new AbortController())
      try {
        const found = await resolve([value as FieldOptionValue], { signal: control.signal })
        if (!control.signal.aborted) remember(found)
      } catch (error) {
        if (!control.signal.aborted)
          warn(`[hotshoe] Resolving remote options failed: ${String(error)}`)
      }
    },
    { immediate: true }
  )

  onBeforeUnmount(() => {
    later.cancel()
    searchControl?.abort()
    resolveControl?.abort()
  })

  /** The latest results (before any search, the field's own options) plus the picked option. */
  const options = computed(() => {
    const list = results.value ?? props.options
    const picked = isEmptyValue(props.modelValue)
      ? undefined
      : known.get(props.modelValue as FieldOptionValue)
    return picked && !list.some((option) => option.value === picked.value)
      ? [picked, ...list]
      : list
  })
  const text = computed(() =>
    displayText(props.modelValue, { t, valueType: 'remoteSelect', options: [...known.values()] })
  )

  return {
    options,
    loading: computed(() => searching.value || props.loading),
    /** Read-only text of the value, by its label once known. */
    text,
    search,
    open
  }
}
