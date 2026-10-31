import { defineAdapter, type UIAdapter } from '@hotshoe/vue'
import { components } from './components'
import { createVantFeedback } from './feedback'
import { fields } from './fields'

export function vantAdapter(): UIAdapter {
  return defineAdapter({
    name: 'vant',
    contract: 7,
    platform: 'mobile',
    fields,
    components,
    feedback: createVantFeedback()
  })
}
