import { reactive, warn } from 'vue'
import type { FieldOption, FieldOptionsSource } from '@bizkit/shared'
import type { BizKitContext } from './context'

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

/** Resolves static, async and dictionary options per field; stale loads are discarded. */
export function useFieldOptions<M>(fields: OptionField<M>[], model: M, kit: BizKitContext | null) {
  const state = reactive<Record<string, OptionsEntry>>({})
  const versions = new Map<string, number>()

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
            : Promise.reject(new Error('createBizKit() is required for dict fields')))
        : await (source as Exclude<FieldOptionsSource<M>, FieldOption[]>)({ model })
      if (versions.get(field.prop) === version) entry.options = options
    } catch (error) {
      warn(`[bizkit] Failed to load options for "${field.prop}": ${String(error)}`)
    } finally {
      if (versions.get(field.prop) === version) entry.loading = false
    }
  }

  fields.forEach((field) => void load(field))

  return {
    get: (prop: string): OptionsEntry => state[prop] ?? empty,
    reload(prop: string) {
      const field = fields.find((candidate) => candidate.prop === prop)
      if (field) void load(field)
    }
  }
}
