import { NPagination } from 'naive-ui'
import type { VueWrapper } from '@vue/test-utils'
import { runProConformance } from '@bizkit-internal/conformance'
import { naiveAdapter } from '../index'

runProConformance(naiveAdapter, {
  async changePage(wrapper, page) {
    ;(wrapper.findComponent(NPagination) as VueWrapper).vm.$emit('update:page', page)
    await wrapper.vm.$nextTick()
  },
  isMarkedRequired: (wrapper, prop) =>
    wrapper.find(`[data-prop="${prop}"] .n-form-item-label__asterisk`).exists()
})
