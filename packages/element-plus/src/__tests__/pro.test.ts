import { ElPagination } from 'element-plus'
import type { VueWrapper } from '@vue/test-utils'
import { runProConformance } from '@bizkit-internal/conformance'
import { elementPlusAdapter } from '../index'

runProConformance(elementPlusAdapter, {
  async changePage(wrapper, page) {
    ;(wrapper.findComponent(ElPagination) as VueWrapper).vm.$emit('update:current-page', page)
    await wrapper.vm.$nextTick()
  },
  // Element Plus draws the asterisk with CSS on `.is-required` items.
  isMarkedRequired: (wrapper, prop) =>
    wrapper.find(`[data-prop="${prop}"]`).classes().includes('is-required')
})
