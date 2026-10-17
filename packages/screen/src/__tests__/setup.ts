import { vi } from 'vitest'

vi.mock('echarts/core', async (importOriginal) => {
  const { fakeInit } = await import('./fake-echarts')
  return {
    ...(await importOriginal<object>()),
    use: vi.fn(),
    init: vi.fn(fakeInit),
    registerMap: vi.fn()
  }
})
