import { NDataTable, NPagination } from 'naive-ui'
import type { VueWrapper } from '@vue/test-utils'
import { runProConformance } from '@hotshoe-internal/conformance'
import { naiveAdapter } from '../index'

runProConformance(naiveAdapter, {
  async changePage(wrapper, page) {
    ;(wrapper.findComponent(NPagination) as VueWrapper).vm.$emit('update:page', page)
    await wrapper.vm.$nextTick()
  },
  isMarkedRequired: (wrapper, prop) =>
    wrapper.find(`[data-prop="${prop}"] .n-form-item-label__asterisk`).exists(),
  async sortBy(wrapper, prop, order) {
    ;(wrapper.findComponent(NDataTable) as VueWrapper).vm.$emit('update:sorter', {
      columnKey: prop,
      order: order ? (order === 'asc' ? 'ascend' : 'descend') : false,
      sorter: true
    })
    await wrapper.vm.$nextTick()
  },
  isDrawer: (dialog) => dialog.classList.contains('n-drawer'),
  tableSize(wrapper) {
    const { size } = (wrapper.findComponent(NDataTable) as VueWrapper).props() as {
      size: 'small' | 'medium' | 'large'
    }
    return size === 'medium' ? 'default' : size
  }
})
