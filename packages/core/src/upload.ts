/** Upload limits a field accepts through `fieldProps`; the adapters never forward them. */
export interface UploadLimits {
  /** Like the `accept` attribute: extensions (`.pdf`) and MIME types (`image/*`). */
  accept?: string
  /** Megabytes per file. */
  maxSize?: number
  /** Files in total, already uploaded ones included. */
  maxCount?: number
}

/** Whether a file matches an `accept` list; an empty list accepts everything. */
export function matchesAccept(file: { name: string; type?: string }, accept?: string) {
  const rules = (accept ?? '')
    .split(',')
    .map((rule) => rule.trim().toLowerCase())
    .filter(Boolean)
  if (!rules.length) return true
  const name = file.name.toLowerCase()
  const type = (file.type ?? '').toLowerCase()
  return rules.some((rule) =>
    rule.startsWith('.')
      ? name.endsWith(rule)
      : rule.endsWith('/*')
        ? type.startsWith(rule.slice(0, -1))
        : type === rule
  )
}

export type UploadRejection = 'count' | 'type' | 'size'

/**
 * Splits newly chosen files into accepted ones and rejections, keeping the total within
 * `maxCount` (counting `current` files) and each file within `accept` and `maxSize`.
 */
export function screenFiles<F extends { name: string; type?: string; size: number }>(
  files: F[],
  limits: UploadLimits,
  current = 0
) {
  const accepted: F[] = []
  const rejected: Array<{ file: F; reason: UploadRejection }> = []
  for (const file of files) {
    if (limits.maxCount !== undefined && current + accepted.length >= limits.maxCount) {
      rejected.push({ file, reason: 'count' })
    } else if (!matchesAccept(file, limits.accept)) {
      rejected.push({ file, reason: 'type' })
    } else if (limits.maxSize !== undefined && file.size > limits.maxSize * 1024 * 1024) {
      rejected.push({ file, reason: 'size' })
    } else {
      accepted.push(file)
    }
  }
  return { accepted, rejected }
}
