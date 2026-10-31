import type { InjectionKey } from 'vue'

/** What a panel needs from the chart inside it. */
export interface ChartHandle {
  resize(): void
  /** A PNG of the current chart on the theme's surface color. */
  toDataURL(): string | undefined
}

export const CHART_PANEL_KEY: InjectionKey<{ register(handle: ChartHandle | undefined): void }> =
  Symbol('hotshoe-chart-panel')
