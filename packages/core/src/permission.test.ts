import { describe, expect, it, vi } from 'vitest'
import { evaluatePermission, matchesAccept, screenFiles } from './index'

describe('evaluatePermission', () => {
  const user = { permissions: () => ['system:user:list', 'system:user:add'], roles: () => ['ops'] }

  it('matches any by default and all on request, trimming and ignoring empty values', () => {
    expect(evaluatePermission({ permission: 'system:user:add' }, user)).toBe(true)
    expect(
      evaluatePermission({ permission: ['system:user:remove', ' system:user:list '] }, user)
    ).toBe(true)
    expect(
      evaluatePermission(
        { permission: ['system:user:remove', 'system:user:list'], match: 'all' },
        user
      )
    ).toBe(false)
    expect(evaluatePermission({ permission: 'system:user:remove' }, user)).toBe(false)
    expect(evaluatePermission({ permission: ['', '  '] }, user)).toBe(true)
    expect(evaluatePermission({}, {})).toBe(true)
  })

  it('requires both the permission and the role parts', () => {
    expect(evaluatePermission({ permission: 'system:user:add', roles: 'ops' }, user)).toBe(true)
    expect(evaluatePermission({ permission: 'system:user:add', roles: 'auditor' }, user)).toBe(
      false
    )
  })

  it('honours super permissions and roles, defaulting to RuoYi conventions', () => {
    expect(evaluatePermission({ permission: 'x:y:z' }, { permissions: () => ['*:*:*'] })).toBe(true)
    expect(evaluatePermission({ roles: 'auditor' }, { roles: () => ['admin'] })).toBe(true)
    expect(
      evaluatePermission(
        { permission: 'x' },
        { permissions: () => ['root'], superPermissions: ['root'] }
      )
    ).toBe(true)
  })

  it('delegates to a custom check with normalized grants', () => {
    const check = vi.fn(() => true)
    expect(evaluatePermission({ permission: 'a' }, { permissions: () => undefined, check })).toBe(
      true
    )
    expect(check).toHaveBeenCalledWith({ permission: 'a' }, { permissions: [], roles: [] })
  })
})

describe('upload screening', () => {
  const file = (name: string, size = 1, type = '') => ({ name, size, type })

  it('matches extensions and MIME types, case-insensitively', () => {
    expect(matchesAccept(file('A.PDF'), '.pdf')).toBe(true)
    expect(matchesAccept(file('a.png', 1, 'image/png'), 'image/*')).toBe(true)
    expect(matchesAccept(file('a.png', 1, 'image/png'), 'image/jpeg, .pdf')).toBe(false)
    expect(matchesAccept(file('a.csv', 1, 'text/csv'), 'text/csv')).toBe(true)
    expect(matchesAccept(file('anything'), '')).toBe(true)
  })

  it('rejects by count first, then type, then size', () => {
    const MB = 1024 * 1024
    const { accepted, rejected } = screenFiles(
      [file('a.pdf', MB), file('b.exe'), file('c.pdf', 3 * MB), file('d.pdf'), file('e.pdf')],
      { accept: '.pdf', maxSize: 2, maxCount: 3 },
      1
    )

    expect(accepted.map((f) => f.name)).toEqual(['a.pdf', 'd.pdf'])
    expect(rejected.map(({ file, reason }) => `${file.name}:${reason}`)).toEqual([
      'b.exe:type',
      'c.pdf:size',
      'e.pdf:count'
    ])
  })
})
