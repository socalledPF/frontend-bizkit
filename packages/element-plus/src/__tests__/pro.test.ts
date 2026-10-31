import { ElPagination } from 'element-plus'
import type { VueWrapper } from '@vue/test-utils'
import { runProConformance } from '@hotshoe-internal/conformance'
import { elementPlusAdapter } from '../index'

runProConformance(elementPlusAdapter, {
  async changePage(wrapper, page) {
    ;(wrapper.findComponent(ElPagination) as VueWrapper).vm.$emit('update:current-page', page)
    await wrapper.vm.$nextTick()
  },
  // Element Plus draws the asterisk with CSS on `.is-required` items.
  isMarkedRequired: (wrapper, prop) =>
    wrapper.find(`[data-prop="${prop}"]`).classes().includes('is-required'),
  // Header carets set their order, and clear it when clicked again.
  async sortBy(wrapper, prop, order) {
    const header = wrapper.find(`th.hs-col-${prop}`)
    const current = header.classes().includes('ascending')
      ? 'ascending'
      : header.classes().includes('descending')
        ? 'descending'
        : undefined
    const caret = order ? (order === 'asc' ? 'ascending' : 'descending') : current
    await header.find(`.sort-caret.${caret}`).trigger('click')
  },
  isDrawer: (dialog) => dialog.classList.contains('el-drawer'),
  tableSize(wrapper) {
    const classes = wrapper.find('.el-table').classes()
    return classes.includes('el-table--small')
      ? 'small'
      : classes.includes('el-table--large')
        ? 'large'
        : 'default'
  }
})
