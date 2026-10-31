import { defineAdapter, type UIAdapter } from '@hotshoe/vue'
import { components } from './components'
import { createElementPlusFeedback } from './feedback'
import { fields } from './fields'

export function elementPlusAdapter(): UIAdapter {
  return defineAdapter({
    name: 'element-plus',
    contract: 7,
    platform: 'pc',
    fields,
    components,
    feedback: createElementPlusFeedback()
  })
}
