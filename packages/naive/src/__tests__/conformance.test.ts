import { NDatePicker, NSelect } from 'naive-ui'
import type { VueWrapper } from '@vue/test-utils'
import { runAdapterConformance } from '@bizkit-internal/conformance'
import { naiveAdapter } from '../index'

// Naive reports changes through `onUpdate:*` props, which `$emit` reaches as well.
const emitFrom = async (wrapper: VueWrapper, component: object, event: string, value: unknown) => {
  ;(wrapper.findComponent(component as never) as VueWrapper).vm.$emit(event, value)
  await wrapper.vm.$nextTick()
}

runAdapterConformance(naiveAdapter, {
  selectOption: (wrapper, value) => emitFrom(wrapper, NSelect, 'update:value', value),
  pickDate: (wrapper, value) => emitFrom(wrapper, NDatePicker, 'update:formatted-value', value),
  pickDateRange: (wrapper, value) =>
    emitFrom(wrapper, NDatePicker, 'update:formatted-value', value),
  isLoading: (wrapper) =>
    ((wrapper.findComponent(NSelect) as VueWrapper).props() as { loading?: boolean }).loading ===
    true
})
