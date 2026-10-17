import { createDiscreteApi } from 'naive-ui'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createNaiveFeedback } from '../feedback'

const api = {
  message: { create: vi.fn() },
  dialog: { create: vi.fn() }
}

vi.mock('naive-ui', () => ({ createDiscreteApi: vi.fn(() => api) }))

beforeEach(() => {
  vi.clearAllMocks()
})

describe('Naive feedback', () => {
  it('creates the discrete API lazily, once, with the given options', () => {
    const options = { configProviderProps: {} }
    const feedback = createNaiveFeedback(options)
    expect(createDiscreteApi).not.toHaveBeenCalled()

    feedback.message({ content: 'Saved', type: 'success' })
    feedback.message({ content: 'Hi', type: 'info', duration: 500 })

    expect(createDiscreteApi).toHaveBeenCalledTimes(1)
    expect(createDiscreteApi).toHaveBeenCalledWith(['message', 'dialog'], options)
    expect(api.message.create).toHaveBeenNthCalledWith(1, 'Saved', { type: 'success' })
    expect(api.message.create).toHaveBeenNthCalledWith(2, 'Hi', { type: 'info', duration: 500 })
  })

  it('resolves confirm to true on the positive button and false on any other close', async () => {
    const feedback = createNaiveFeedback()

    const confirmed = feedback.confirm({
      content: 'Delete?',
      title: '提示',
      type: 'warning',
      confirmText: '确定',
      cancelText: '取消'
    })
    const first = api.dialog.create.mock.calls[0][0]
    first.onPositiveClick()
    first.onAfterLeave()
    await expect(confirmed).resolves.toBe(true)

    const dismissed = feedback.confirm({
      content: 'Leave?',
      title: 'T',
      type: 'error',
      confirmText: 'Y',
      cancelText: 'N'
    })
    const second = api.dialog.create.mock.calls[1][0]
    second.onAfterLeave()
    await expect(dismissed).resolves.toBe(false)

    expect(first).toMatchObject({
      type: 'warning',
      title: '提示',
      content: 'Delete?',
      positiveText: '确定',
      negativeText: '取消'
    })
    expect(second).toMatchObject({
      type: 'error',
      title: 'T',
      positiveText: 'Y',
      negativeText: 'N'
    })
  })
})
