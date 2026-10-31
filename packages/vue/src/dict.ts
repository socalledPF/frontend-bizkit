import { reactive } from 'vue'
import type { DictLoader, FieldOption } from '@hotshoe/shared'

export type { DictLoader }

/** App-scoped dictionary cache shared by every form, table and tag. */
export interface DictStore {
  /** Cached options, reactive; empty until loaded. */
  options(type: string): FieldOption[]
  /** Loads once and caches; concurrent calls share one request. */
  load(type: string, force?: boolean): Promise<FieldOption[]>
  label(type: string, value: unknown, fallback?: string): string
  clear(type?: string): void
}

export function createDictStore(loader?: DictLoader): DictStore {
  const cache = reactive<Record<string, FieldOption[]>>({})
  const pending = new Map<string, Promise<FieldOption[]>>()

  return {
    options: (type) => cache[type] ?? [],
    load(type, force = false) {
      if (!force && cache[type]) return Promise.resolve(cache[type])
      if (!force && pending.has(type)) return pending.get(type)!
      if (!loader) {
        return Promise.reject(new Error(`[hotshoe] No dict loader configured for "${type}".`))
      }
      const task = Promise.resolve(loader(type))
        .then((options) => {
          cache[type] = options
          return options
        })
        .finally(() => {
          if (pending.get(type) === task) pending.delete(type)
        })
      pending.set(type, task)
      return task
    },
    label: (type, value, fallback = '') =>
      cache[type]?.find((option) => option.value === value)?.label ?? fallback,
    clear(type) {
      for (const key of type ? [type] : Object.keys(cache)) delete cache[key]
    }
  }
}
