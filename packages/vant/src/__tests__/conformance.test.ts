import { Calendar, DatePicker, Picker } from 'vant'
import type { VueWrapper } from '@vue/test-utils'
import { runAdapterConformance } from '@bizkit-internal/conformance'
import { vantAdapter } from '../index'

/** Opens the popup through its field, then confirms inside the picker that appears. */
async function confirmIn(wrapper: VueWrapper, picker: object, payload: unknown) {
  await wrapper.find('.van-field').trigger('click')
  // Calendar measures its scroll position in the next frame; let it run while still mounted.
  await new Promise(requestAnimationFrame)
  ;(wrapper.findComponent(picker as never) as VueWrapper).vm.$emit('confirm', payload)
  await wrapper.vm.$nextTick()
}

const day = (value: string) => {
  const [year, month, date] = value.split('-').map(Number)
  return new Date(year, month - 1, date)
}

runAdapterConformance(vantAdapter, {
  selectOption: (wrapper, value) => confirmIn(wrapper, Picker, { selectedValues: [value] }),
  pickDate: (wrapper, value) =>
    confirmIn(wrapper, DatePicker, { selectedValues: value.split('-') }),
  pickDateRange: (wrapper, [start, end]) => confirmIn(wrapper, Calendar, [day(start), day(end)]),
  isLoading: (wrapper) => wrapper.find('.van-field .van-loading').exists()
})
