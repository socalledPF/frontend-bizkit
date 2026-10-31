import { dateEnUS, dateZhCN, enUS, zhCN } from 'naive-ui'
import { toNaiveOverrides } from '@hotshoe/theme'
import { defineAdapter, type UIAdapter } from '@hotshoe/vue'
import { components } from './components'
import { createNaiveFeedback, type NaiveFeedbackOptions } from './feedback'
import { fields } from './fields'

export interface NaiveAdapterOptions {
  /**
   * Forwarded to `createDiscreteApi`. When omitted, messages and dialogs follow the kit's
   * locale and theme, matching what `HsProvider` applies to the page.
   */
  feedback?: NaiveFeedbackOptions
}

export function naiveAdapter(options: NaiveAdapterOptions = {}): UIAdapter {
  let discrete = options.feedback
  return defineAdapter({
    name: 'naive',
    contract: 7,
    platform: 'pc',
    fields,
    components,
    // Discrete messages render in their own app, outside any NConfigProvider.
    feedback: createNaiveFeedback(() => discrete),
    install(_app, kit) {
      if (options.feedback) return
      const chinese = kit.t.locale.toLowerCase().startsWith('zh')
      discrete = {
        configProviderProps: {
          locale: chinese ? zhCN : enUS,
          dateLocale: chinese ? dateZhCN : dateEnUS,
          themeOverrides: kit.theme ? toNaiveOverrides(kit.theme) : undefined
        }
      }
    }
  })
}
