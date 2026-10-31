import type { PermissionOptions, PermissionQuery, PermissionRequirement } from '@hotshoe/shared'

const toList = (value: PermissionRequirement | undefined | null) =>
  (typeof value === 'string' ? [value] : [...(value ?? [])])
    .map((item) => String(item).trim())
    .filter(Boolean)

/**
 * Whether the current user satisfies `query`. Front-end checks only shape the UI: every
 * protected operation must still be authorized by the backend.
 */
export function evaluatePermission(query: PermissionQuery, options: PermissionOptions = {}) {
  const grants = { permissions: toList(options.permissions?.()), roles: toList(options.roles?.()) }
  if (options.check) return options.check(query, grants)
  const all = query.match === 'all'
  const matches = (
    required: PermissionRequirement | undefined,
    granted: string[],
    superValues: readonly string[]
  ) => {
    const expected = toList(required)
    if (!expected.length || superValues.some((value) => granted.includes(value))) return true
    return all
      ? expected.every((value) => granted.includes(value))
      : expected.some((value) => granted.includes(value))
  }
  return (
    matches(query.permission, grants.permissions, options.superPermissions ?? ['*:*:*']) &&
    matches(query.roles, grants.roles, options.superRoles ?? ['admin'])
  )
}
