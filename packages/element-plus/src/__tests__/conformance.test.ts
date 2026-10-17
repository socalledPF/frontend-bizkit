import { ElDatePicker, ElSelect } from 'element-plus'
import type { VueWrapper } from '@vue/test-utils'
import { runAdapterConformance } from '@bizkit-internal/conformance'
import { elementPlusAdapter } from '../index'

const emitFrom = async (wrapper: VueWrapper, component: object, value: unknown) => {
  ;(wrapper.findComponent(component as never) as VueWrapper).vm.$emit('update:modelValue', value)
  await wrapper.vm.$nextTick()
}

runAdapterConformance(elementPlusAdapter, {
  selectOption: (wrapper, value) => emitFrom(wrapper, ElSelect, value),
  pickDate: (wrapper, value) => emitFrom(wrapper, ElDatePicker, value),
  pickDateRange: (wrapper, value) => emitFrom(wrapper, ElDatePicker, value),
  isLoading: (wrapper) =>
    ((wrapper.findComponent(ElSelect) as VueWrapper).props() as { loading?: boolean }).loading ===
    true
})
