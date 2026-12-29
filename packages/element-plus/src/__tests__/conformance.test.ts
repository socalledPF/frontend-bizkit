import {
  ElCascader,
  ElDatePicker,
  ElOption,
  ElSelect,
  ElTimePicker,
  ElTreeSelect
} from 'element-plus'
import type { VueWrapper } from '@vue/test-utils'
import { runAdapterConformance } from '@hotshoe-internal/conformance'
import { elementPlusAdapter } from '../index'

const emitFrom = async (wrapper: VueWrapper, component: object, value: unknown) => {
  ;(wrapper.findComponent(component as never) as VueWrapper).vm.$emit('update:modelValue', value)
  await wrapper.vm.$nextTick()
}

runAdapterConformance(elementPlusAdapter, {
  selectOption: (wrapper, value) => emitFrom(wrapper, ElSelect, value),
  selectOptions: (wrapper, values) => emitFrom(wrapper, ElSelect, values),
  async clearSelect(wrapper) {
    // The icon only shows while hovering.
    await wrapper.findComponent(ElSelect).trigger('mouseenter')
    await wrapper.find('.el-select__clear').trigger('click')
  },
  pickDate: (wrapper, value) => emitFrom(wrapper, ElDatePicker, value),
  pickDateRange: (wrapper, value) => emitFrom(wrapper, ElDatePicker, value),
  pickDatetime: (wrapper, value) => emitFrom(wrapper, ElDatePicker, value),
  pickDatetimeRange: (wrapper, value) => emitFrom(wrapper, ElDatePicker, value),
  pickTime: (wrapper, value) => emitFrom(wrapper, ElTimePicker, value),
  pickTreeNode: (wrapper, value) => emitFrom(wrapper, ElTreeSelect, value),
  pickCascaderPath: (wrapper, path) => emitFrom(wrapper, ElCascader, path),
  async searchRemote(wrapper, keyword) {
    const select = wrapper.findComponent(ElSelect) as VueWrapper
    ;(select.props() as { remoteMethod: (query: string) => void }).remoteMethod(keyword)
    await wrapper.vm.$nextTick()
  },
  optionLabels: (wrapper) =>
    wrapper.findAllComponents(ElOption).map((option) => String(option.props('label'))),
  async revealPassword(wrapper) {
    await wrapper.find('.el-input__password').trigger('click')
  },
  isLoading: (wrapper) =>
    ((wrapper.findComponent(ElSelect) as VueWrapper).props() as { loading?: boolean }).loading ===
    true
})
