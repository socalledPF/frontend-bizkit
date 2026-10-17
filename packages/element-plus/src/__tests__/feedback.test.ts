import { ElMessage, ElMessageBox } from 'element-plus'
import { describe, expect, it, vi } from 'vitest'
import { createElementPlusFeedback } from '../feedback'

vi.mock('element-plus', () => ({
  ElMessage: vi.fn(),
  ElMessageBox: { confirm: vi.fn() }
}))

const confirmOptions = {
  title: 'T',
  type: 'error',
  confirmText: 'Y',
  cancelText: 'N'
} as const

describe('Element Plus feedback', () => {
  it('maps message options and omits an unset duration', () => {
    const feedback = createElementPlusFeedback()

    feedback.message({ content: 'Saved', type: 'success' })
    feedback.message({ content: 'Hi', type: 'info', duration: 500 })

    expect(ElMessage).toHaveBeenNthCalledWith(1, { message: 'Saved', type: 'success' })
    expect(ElMessage).toHaveBeenNthCalledWith(2, { message: 'Hi', type: 'info', duration: 500 })
  })

  it('resolves confirm to true on confirm and false on cancel', async () => {
    const confirm = vi.mocked(ElMessageBox.confirm)
    // MessageBoxData is an object/string-literal intersection that cannot be built directly.
    confirm.mockResolvedValueOnce('confirm' as never).mockRejectedValueOnce('cancel')
    const feedback = createElementPlusFeedback()

    await expect(feedback.confirm({ content: 'Delete?', ...confirmOptions })).resolves.toBe(true)
    await expect(feedback.confirm({ content: 'Leave?', ...confirmOptions })).resolves.toBe(false)
    expect(confirm).toHaveBeenCalledWith('Delete?', 'T', {
      type: 'error',
      confirmButtonText: 'Y',
      cancelButtonText: 'N'
    })
  })
})
