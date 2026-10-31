import type { Recordable } from '@hotshoe/shared'
import { isPlainObject } from '@hotshoe/utils'

/** Deep-clones plain data (objects, arrays, dates) and keeps everything else by reference. */
export function cloneValue<T>(value: T): T {
  if (value instanceof Date) return new Date(value.getTime()) as T
  if (Array.isArray(value)) return value.map((item) => cloneValue(item)) as T
  if (isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, cloneValue(item)])
    ) as T
  }
  return value
}

export function isEqualValue(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true
  if (left instanceof Date && right instanceof Date) return left.getTime() === right.getTime()
  if (Array.isArray(left) && Array.isArray(right)) {
    return left.length === right.length && left.every((item, i) => isEqualValue(item, right[i]))
  }
  if (isPlainObject(left) && isPlainObject(right)) {
    const keys = Object.keys(left)
    return (
      keys.length === Object.keys(right).length &&
      keys.every((key) => Object.hasOwn(right, key) && isEqualValue(left[key], right[key]))
    )
  }
  return false
}

export function isEmptyValue(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    value === '' ||
    (Array.isArray(value) && value.length === 0)
  )
}

/** A sub table row as an object: anything else from a backend (`null`) reads as an empty row. */
export const asRow = (row: unknown): Recordable =>
  row !== null && typeof row === 'object' && !Array.isArray(row) ? (row as Recordable) : {}
