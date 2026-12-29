import { reactive, warn } from 'vue'
import type { FieldOption, FieldOptionsSource } from '@hotshoe/shared'
import type { HotshoeContext } from './context'

interface OptionField<M> {
  prop: string
  dict?: string
  options?: FieldOptionsSource<M>
}

export interface OptionsEntry {
  options: FieldOption[]
  loading: boolean
}

const empty: OptionsEntry = Object.freeze({ options: [], loading: false }) as OptionsEntry

/**
 * Resolves static, async and dictionary options per field; stale loads are discarded. A field's
 * loader runs when its options are first read, so a form that is never shown (an edit dialog
 * the user may not open, or lacks the permission for) never calls it.
 */
export function useFieldOptions<M>(fields: OptionField<M>[], model: M, kit: HotshoeContext | null) {
  const state = reactive<Record<string, OptionsEntry>>({})
  const versions = new Map<string, number>()
  const requested = new Set<string>()
  const loads = (field: OptionField<M>) =>
    Boolean(field.dict) || typeof field.options === 'function'
  for (const field of fields) {
    if (Array.isArray(field.options)) state[field.prop] = { options: field.options, loading: false }
    else if (loads(field)) state[field.prop] = { options: [], loading: true }
  }

  async function load(field: OptionField<M>) {
    const source = field.options
    if (Array.isArray(source)) {
      state[field.prop] = { options: source, loading: false }
      return
    }
    if (!field.dict && typeof source !== 'function') return
    const version = (versions.get(field.prop) ?? 0) + 1
    versions.set(field.prop, version)
    state[field.prop] ??= { options: [], loading: false }
    // Re-read through the reactive proxy; `??=` evaluates to the raw object.
    const entry = state[field.prop]
    entry.loading = true
    try {
      const options = field.dict
        ? await (kit
            ? kit.dict.load(field.dict)
            : Promise.reject(new Error('createHotshoe() is required for dict fields')))
        : await (source as Exclude<FieldOptionsSource<M>, FieldOption[]>)({ model })
      if (versions.get(field.prop) === version) entry.options = options
    } catch (error) {
      warn(`[hotshoe] Failed to load options for "${field.prop}": ${String(error)}`)
    } finally {
      if (versions.get(field.prop) === version) entry.loading = false
    }
  }

  return {
    get(prop: string): OptionsEntry {
      if (!requested.has(prop)) {
        requested.add(prop)
        const field = fields.find((candidate) => candidate.prop === prop)
        // Read during render; the load starts right after it rather than writing state inside it.
        if (field && loads(field)) queueMicrotask(() => void load(field))
      }
      return state[prop] ?? empty
    },
    reload(prop: string) {
      const field = fields.find((candidate) => candidate.prop === prop)
      if (!field) return
      requested.add(prop)
      // The current options belong to the previous value of a dependency: never offer them while
      // the new ones load, or after loading them failed. Dictionaries do not depend on the model.
      if (!field.dict && typeof field.options === 'function') {
        state[prop] = { options: [], loading: true }
      }
      void load(field)
    }
  }
}
