import { vi } from 'vitest'

/** A stand-in for an ECharts instance; jsdom has no canvas to draw on. */
export interface FakeChart {
  element: HTMLElement
  theme: Record<string, any>
  options: { renderer: string }
  setOption: ReturnType<typeof vi.fn>
  clear: ReturnType<typeof vi.fn>
  resize: ReturnType<typeof vi.fn>
  dispose: ReturnType<typeof vi.fn>
  getDataURL: ReturnType<typeof vi.fn>
  on: ReturnType<typeof vi.fn>
  emit(event: string, params: unknown): void
}

export const charts: FakeChart[] = []

export function fakeInit(
  element: HTMLElement,
  theme: Record<string, any>,
  options: { renderer: string }
) {
  const handlers = new Map<string, (params: unknown) => void>()
  const chart: FakeChart = {
    element,
    theme,
    options,
    setOption: vi.fn(),
    clear: vi.fn(),
    resize: vi.fn(),
    dispose: vi.fn(),
    getDataURL: vi.fn(() => 'data:image/png;base64,AAAA'),
    on: vi.fn((event: string, handler: (params: unknown) => void) => handlers.set(event, handler)),
    emit: (event, params) => handlers.get(event)?.(params)
  }
  charts.push(chart)
  return chart
}
