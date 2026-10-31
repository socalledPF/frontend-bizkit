import { computed, inject, provide, toValue, type InjectionKey, type MaybeRefOrGetter } from 'vue'
import { createTranslator } from '@hotshoe/core'
import { lightTokens, type ThemeTokens } from '@hotshoe/theme'
import { HOTSHOE_KEY } from '@hotshoe/vue'

const CHART_THEME_KEY: InjectionKey<() => ThemeTokens> = Symbol('hotshoe-chart-theme')
const CHART_INIT_KEY: InjectionKey<() => ChartInitOptions> = Symbol('hotshoe-chart-init')

/** ECharts init options a container can impose on the charts inside it. */
export interface ChartInitOptions {
  /** Canvas resolution; a scaled-up stage raises it so charts stay sharp. */
  devicePixelRatio?: number
}
const fallbackTranslator = createTranslator()

/**
 * Themes the charts below this component, e.g. a dark screen inside a light app. Takes a ref
 * or getter so charts follow a theme switch.
 */
export function provideChartTheme(tokens: MaybeRefOrGetter<ThemeTokens>): void {
  provide(CHART_THEME_KEY, () => toValue(tokens))
}

/** Sets init options for the charts below this component; charts are recreated when they change. */
export function provideChartInit(options: MaybeRefOrGetter<ChartInitOptions>): void {
  provide(CHART_INIT_KEY, () => toValue(options))
}

/**
 * Language and theme for charts. Charts work without `createHotshoe` (a standalone screen),
 * falling back to zh-CN and the light tokens.
 */
export function useChartEnv() {
  const kit = inject(HOTSHOE_KEY, null)
  const local = inject(CHART_THEME_KEY, null)
  const init = inject(CHART_INIT_KEY, null)
  return {
    t: kit?.t ?? fallbackTranslator,
    tokens: computed(() => local?.() ?? kit?.theme ?? lightTokens),
    init: computed<ChartInitOptions>(() => init?.() ?? {})
  }
}
