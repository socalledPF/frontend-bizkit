import { NCascader, NDatePicker, NSelect, NTimePicker, NTreeSelect } from 'naive-ui'
import type { VueWrapper } from '@vue/test-utils'
import { runAdapterConformance } from '@hotshoe-internal/conformance'
import { naiveAdapter } from '../index'

// Naive reports changes through `onUpdate:*` props, which `$emit` reaches as well.
const emitFrom = async (wrapper: VueWrapper, component: object, event: string, value: unknown) => {
  ;(wrapper.findComponent(component as never) as VueWrapper).vm.$emit(event, value)
  await wrapper.vm.$nextTick()
}

runAdapterConformance(naiveAdapter, {
  selectOption: (wrapper, value) => emitFrom(wrapper, NSelect, 'update:value', value),
  selectOptions: (wrapper, values) => emitFrom(wrapper, NSelect, 'update:value', values),
  async clearSelect(wrapper) {
    // The icon only shows while hovering.
    await wrapper.find('.n-base-selection').trigger('mouseenter')
    await wrapper.find('.n-base-clear__clear').trigger('click')
  },
  pickDate: (wrapper, value) => emitFrom(wrapper, NDatePicker, 'update:formatted-value', value),
  pickDateRange: (wrapper, value) =>
    emitFrom(wrapper, NDatePicker, 'update:formatted-value', value),
  pickDatetime: (wrapper, value) => emitFrom(wrapper, NDatePicker, 'update:formatted-value', value),
  pickDatetimeRange: (wrapper, value) =>
    emitFrom(wrapper, NDatePicker, 'update:formatted-value', value),
  pickTime: (wrapper, value) => emitFrom(wrapper, NTimePicker, 'update:formatted-value', value),
  pickTreeNode: (wrapper, value) => emitFrom(wrapper, NTreeSelect, 'update:value', value),
  // Naive's cascader reports the picked leaf.
  pickCascaderPath: (wrapper, path) => emitFrom(wrapper, NCascader, 'update:value', path.at(-1)),
  searchRemote: (wrapper, keyword) => emitFrom(wrapper, NSelect, 'search', keyword),
  optionLabels: (wrapper) =>
    (
      (wrapper.findComponent(NSelect) as VueWrapper).props() as {
        options: Array<{ label: string }>
      }
    ).options.map((option) => option.label),
  async revealPassword(wrapper) {
    await wrapper.find('.n-input__eye').trigger('click')
  },
  isLoading: (wrapper) =>
    ((wrapper.findComponent(NSelect) as VueWrapper).props() as { loading?: boolean }).loading ===
    true
})
