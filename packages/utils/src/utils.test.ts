// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  copyText,
  debounce,
  downloadBlob,
  findTreeNode,
  formatDate,
  formatMoney,
  formatCompact,
  formatPercent,
  getFileExt,
  getFileNameFromHeader,
  isEmpty,
  isPlainObject,
  listToTree,
  once,
  safeJsonParse,
  sleep,
  throttle,
  treeToList,
  uuid
} from './index'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('@hotshoe/utils', () => {
  it('checks empty values', () => {
    expect(isEmpty(null)).toBe(true)
    expect(isEmpty('  ')).toBe(true)
    expect(isEmpty([])).toBe(true)
    expect(isEmpty({})).toBe(true)
    expect(isEmpty(new Map())).toBe(true)
    expect(isEmpty(new Set([1]))).toBe(false)
    expect(isEmpty(0)).toBe(false)
    expect(isPlainObject(Object.create(null))).toBe(true)
    expect(isPlainObject(new Date())).toBe(false)
  })

  it('parses json safely', () => {
    expect(safeJsonParse<{ ok: boolean }>('{"ok":true}')?.ok).toBe(true)
    expect(safeJsonParse('bad json', { ok: false })).toEqual({ ok: false })
    expect(safeJsonParse(undefined, 'fallback')).toBe('fallback')
  })

  it('formats date and money', () => {
    expect(formatDate(new Date(2026, 5, 26, 9, 8, 7))).toBe('2026-06-26 09:08:07')
    expect(formatMoney(-1234.5, { prefix: '¥' })).toBe('-¥1,234.50')
    expect(formatDate('invalid')).toBe('')
    expect(formatDate(new Date(2026, 0, 2), 'DD/MM/YYYY')).toBe('02/01/2026')
    expect(formatMoney(null, { nullText: '--' })).toBe('--')
    expect(formatMoney('invalid', { nullText: 'N/A' })).toBe('N/A')
    expect(formatMoney(1200, { precision: 0, thousands: false, suffix: '元' })).toBe('1200元')
    expect(formatPercent(0.126, { precision: 1 })).toBe('12.6%')
    expect(formatPercent('', { nullText: '--' })).toBe('--')
    expect(formatPercent('invalid', { nullText: 'N/A' })).toBe('N/A')
    expect(formatCompact(12_900)).toBe('1.3万')
    expect(formatCompact(-250_000_000, { precision: 2 })).toBe('-2.5亿')
    expect(formatCompact(12_900, { locale: 'en-US' })).toBe('12.9K')
    expect(formatCompact(3_200_000_000, { locale: 'en-US' })).toBe('3.2B')
    expect(formatCompact(999.5, { locale: 'en-US', precision: 0 })).toBe('1K')
    expect(formatCompact(null, { nullText: '--' })).toBe('--')
    expect(formatCompact('x', { nullText: '--' })).toBe('--')
    // Shares the unit picked for another magnitude.
    expect(formatCompact(9_139, { scaleBy: 12_000 })).toBe('0.9万')
    expect(formatCompact(9_139, { scaleBy: 9_999 })).toBe('9,139')
  })

  it('keeps the own unit of values that the shared one would show as zero', () => {
    expect(formatCompact(320, { scaleBy: 12_000 })).toBe('320')
    expect(formatCompact(-320, { scaleBy: 12_000 })).toBe('-320')
    expect(formatCompact(0, { scaleBy: 12_000 })).toBe('0')
    expect(formatCompact(52_000, { scaleBy: 300_000_000 })).toBe('5.2万')
    expect(formatCompact(30, { scaleBy: 12_900, locale: 'en-US' })).toBe('30')
    expect(formatCompact(320, { scaleBy: 12_000, precision: 2 })).toBe('0.03万')
  })

  it('moves to the next unit when rounding reaches it', () => {
    expect(formatCompact(99_999_999)).toBe('1亿')
    expect(formatCompact(9_999.99)).toBe('1万')
    expect(formatCompact(9_940)).toBe('9,940')
    expect(formatCompact(999_999, { locale: 'en-US' })).toBe('1M')
    expect(formatCompact(-99_999_999)).toBe('-1亿')
  })

  it('drops the sign of values that round to zero', () => {
    expect(formatMoney(-0.001)).toBe('0.00')
    expect(formatMoney(-0.004, { prefix: '¥' })).toBe('¥0.00')
    expect(formatMoney(-0.005)).toBe('-0.01')
    expect(formatPercent(-0.00001)).toBe('0.00%')
    expect(formatPercent(-0.001, { precision: 1 })).toBe('-0.1%')
    expect(formatCompact(-0.01)).toBe('0')
    // Half a step rounds away from zero on both sides.
    expect(formatCompact(-0.05)).toBe('-0.1')
    expect(formatCompact(-500, { scaleBy: 12_000 })).toBe('-0.1万')
  })

  it("keeps the year of a placeholder date, e.g. .NET's 0001-01-01", () => {
    expect(formatDate('0001-01-01', 'YYYY-MM-DD')).toBe('0001-01-01')
    expect(formatDate('0099-12-31')).toBe('0099-12-31 00:00:00')
  })

  it('reads a date without a time as that day in the local timezone', () => {
    const timezone = process.env.TZ
    process.env.TZ = 'America/New_York'
    try {
      expect(formatDate('2024-01-01', 'YYYY-MM-DD')).toBe('2024-01-01')
      expect(formatDate('2024-01-01')).toBe('2024-01-01 00:00:00')
      expect(formatDate('2024-03', 'YYYY-MM-DD')).toBe('2024-03-01')
      expect(formatDate('2024-01-01 08:30:00')).toBe('2024-01-01 08:30:00')
      expect(formatDate('2024-01-01T08:30:00Z')).toBe('2024-01-01 03:30:00')
      expect(formatDate('2024-13-45')).toBe('')
    } finally {
      process.env.TZ = timezone
    }
  })

  it('converts list and tree structures', () => {
    const tree = listToTree([
      { id: 1, parentId: 0, name: 'root' },
      { id: 2, parentId: 1, name: 'child' }
    ])

    expect(tree).toHaveLength(1)
    expect(treeToList(tree).map((item) => item.id)).toEqual([1, 2])
    expect(findTreeNode(tree, (item) => item.id === 2)?.name).toBe('child')
    expect(findTreeNode(tree, (item) => item.id === 3)).toBeUndefined()

    const custom = listToTree(
      [
        { key: 'root', parent: null, nodes: 'discarded' },
        { key: 'leaf', parent: 'root' }
      ],
      { idKey: 'key', parentKey: 'parent', childrenKey: 'nodes', rootParentValues: [null] }
    )
    expect(treeToList(custom, { childrenKey: 'nodes' }).map((item) => item.key)).toEqual([
      'root',
      'leaf'
    ])
  })

  it('parses file extension and content-disposition filename', () => {
    expect(getFileExt('/download/report.xlsx?token=1')).toBe('xlsx')
    expect(getFileNameFromHeader("attachment; filename*=UTF-8''%E6%B5%8B%E8%AF%95.xlsx")).toBe(
      '测试.xlsx'
    )
    expect(getFileNameFromHeader('attachment; filename="report.csv"')).toBe('report.csv')
    expect(getFileExt('.env')).toBe('')
    expect(getFileExt('file.')).toBe('')
    expect(getFileNameFromHeader(null)).toBe('')
    expect(getFileNameFromHeader('inline')).toBe('')
    expect(getFileNameFromHeader("attachment; filename*=UTF-8''bad%ZZ.txt")).toBe('bad%ZZ.txt')
  })

  it('debounces calls', () => {
    vi.useFakeTimers()
    const fn = vi.fn()
    const debounced = debounce(fn, 100)

    debounced('first')
    debounced('second')
    vi.advanceTimersByTime(99)
    expect(fn).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)

    expect(fn).toHaveBeenCalledTimes(1)
    expect(fn).toHaveBeenCalledWith('second')
  })

  it('flushes and cancels debounced calls', () => {
    vi.useFakeTimers()
    const fn = vi.fn((value: number) => value * 2)
    const debounced = debounce(fn, 100)
    debounced(3)
    expect(debounced.flush()).toBe(6)
    expect(debounced.flush()).toBe(6)
    debounced(4)
    debounced.cancel()
    vi.runAllTimers()
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('throttles calls with trailing execution', () => {
    vi.useFakeTimers()
    const fn = vi.fn()
    const throttled = throttle(fn, 100)

    throttled('first')
    throttled('second')
    expect(fn).toHaveBeenCalledTimes(1)
    expect(fn).toHaveBeenCalledWith('first')

    vi.advanceTimersByTime(100)
    expect(fn).toHaveBeenCalledTimes(2)
    expect(fn).toHaveBeenLastCalledWith('second')
  })

  it('supports trailing-only, no-trailing and canceled throttles', () => {
    vi.useFakeTimers()
    vi.setSystemTime(1000)
    const trailingFn = vi.fn()
    const trailing = throttle(trailingFn, 100, { leading: false })
    trailing('first')
    expect(trailingFn).not.toHaveBeenCalled()
    vi.advanceTimersByTime(100)
    expect(trailingFn).toHaveBeenCalledWith('first')

    const leadingFn = vi.fn()
    const leading = throttle(leadingFn, 100, { trailing: false })
    leading('one')
    leading('two')
    vi.advanceTimersByTime(100)
    expect(leadingFn).toHaveBeenCalledTimes(1)
    leading.cancel()
    leading('three')
    expect(leadingFn).toHaveBeenLastCalledWith('three')
  })

  it('downloads blobs and revokes their object URLs', () => {
    vi.useFakeTimers()
    const createObjectURL = vi.fn(() => 'blob:file-1')
    const revokeObjectURL = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)

    downloadBlob('content', 'report.txt', { type: 'text/plain', revokeDelay: 50 })
    expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob))
    expect(click).toHaveBeenCalled()
    vi.advanceTimersByTime(50)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:file-1')
  })

  it('runs once, sleeps, creates UUIDs and copies text', async () => {
    const fn = vi.fn((value: number) => value * 2)
    const onlyOnce = once(fn)
    expect(onlyOnce(2)).toBe(4)
    expect(onlyOnce(5)).toBe(4)
    expect(fn).toHaveBeenCalledTimes(1)

    vi.useFakeTimers()
    const task = sleep(20)
    vi.advanceTimersByTime(20)
    await task
    expect(uuid()).toMatch(/^[0-9a-f-]{36}$/i)

    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    await copyText('hello')
    expect(writeText).toHaveBeenCalledWith('hello')
  })
})
