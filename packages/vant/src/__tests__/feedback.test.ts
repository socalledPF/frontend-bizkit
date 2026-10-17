import { showConfirmDialog, showToast } from 'vant'
import { describe, expect, it, vi } from 'vitest'
import { createVantFeedback } from '../feedback'

vi.mock('vant', () => ({ showToast: vi.fn(), showConfirmDialog: vi.fn() }))

describe('Vant feedback', () => {
  it('maps feedback types onto toast types', () => {
    const feedback = createVantFeedback()

    feedback.message({ content: 'a', type: 'info' })
    feedback.message({ content: 'b', type: 'success' })
    feedback.message({ content: 'c', type: 'error', duration: 500 })
    feedback.message({ content: 'd', type: 'warning' })

    expect(vi.mocked(showToast).mock.calls.map(([options]) => options)).toEqual([
      { message: 'a', type: 'text' },
      { message: 'b', type: 'success' },
      { message: 'c', type: 'fail', duration: 500 },
      { message: 'd', type: 'text' }
    ])
  })

  it('resolves confirm to true on confirm and false on cancel', async () => {
    const dialog = vi.mocked(showConfirmDialog)
    dialog.mockResolvedValueOnce('confirm').mockRejectedValueOnce('cancel')
    const feedback = createVantFeedback()

    const texts = {
      title: '提示',
      type: 'warning',
      confirmText: '确定',
      cancelText: '取消'
    } as const
    await expect(feedback.confirm({ content: 'Delete?', ...texts })).resolves.toBe(true)
    await expect(
      feedback.confirm({
        ...texts,
        content: 'Leave?',
        title: 'T',
        confirmText: 'Y',
        cancelText: 'N'
      })
    ).resolves.toBe(false)
    expect(dialog).toHaveBeenNthCalledWith(1, {
      title: '提示',
      message: 'Delete?',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
    expect(dialog).toHaveBeenNthCalledWith(2, {
      title: 'T',
      message: 'Leave?',
      confirmButtonText: 'Y',
      cancelButtonText: 'N'
    })
  })
})
