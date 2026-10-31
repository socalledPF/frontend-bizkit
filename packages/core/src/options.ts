import type { FieldOption } from '@hotshoe/shared'

/** One option of a tree, with where it sits. */
export interface FlatOption {
  option: FieldOption
  /** 0 for roots. */
  depth: number
  /** From the root down to and including `option`. */
  path: FieldOption[]
}

/** Every option of a tree in display order (parents before their children). */
export function flattenOptions(options: readonly FieldOption[]): FlatOption[] {
  const result: FlatOption[] = []
  const walk = (nodes: readonly FieldOption[], parents: FieldOption[]) => {
    for (const option of nodes) {
      const path = [...parents, option]
      result.push({ option, depth: parents.length, path })
      if (option.children?.length) walk(option.children, path)
    }
  }
  walk(options, [])
  return result
}

/** The option holding `value` anywhere in a tree. */
export function findOption(
  options: readonly FieldOption[],
  value: unknown
): FieldOption | undefined {
  for (const option of options) {
    if (option.value === value) return option
    const found = option.children?.length ? findOption(option.children, value) : undefined
    if (found) return found
  }
  return undefined
}

/** The options from a root down to the one holding `value`; empty when it is not in the tree. */
export function findOptionPath(options: readonly FieldOption[], value: unknown): FieldOption[] {
  for (const option of options) {
    if (option.value === value) return [option]
    const rest = option.children?.length ? findOptionPath(option.children, value) : []
    if (rest.length) return [option, ...rest]
  }
  return []
}
