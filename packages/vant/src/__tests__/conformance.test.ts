import {
  Calendar,
  Cascader,
  CheckboxGroup,
  DatePicker,
  Picker,
  PickerGroup,
  Search,
  TimePicker
} from 'vant'
import type { VueWrapper } from '@vue/test-utils'
import { findOptionPath } from '@hotshoe/core'
import type { FieldOption } from '@hotshoe/shared'
import { runAdapterConformance } from '@hotshoe-internal/conformance'
import { vantAdapter } from '../index'

/** Opens the popup through its field and lets the popup content mount. */
async function openPopup(wrapper: VueWrapper) {
  await wrapper.find('.van-field').trigger('click')
  // Calendar measures its scroll position in the next frame; let it run while still mounted.
  await new Promise(requestAnimationFrame)
}

/** Opens the popup through its field, then confirms inside the picker that appears. */
async function confirmIn(wrapper: VueWrapper, picker: object, payload: unknown) {
  await openPopup(wrapper)
  ;(wrapper.findComponent(picker as never) as VueWrapper).vm.$emit('confirm', payload)
  await wrapper.vm.$nextTick()
}

const day = (value: string) => {
  const [year, month, date] = value.split('-').map(Number)
  return new Date(year, month - 1, date)
}

/** `YYYY-MM-DD HH:mm:ss` as the confirm payloads of a date picker and a time picker. */
const moment = (value: string) => {
  const [date, time] = value.split(' ')
  return [{ selectedValues: date.split('-') }, { selectedValues: time.split(':') }]
}

runAdapterConformance(vantAdapter, {
  selectOption: (wrapper, value) => confirmIn(wrapper, Picker, { selectedValues: [value] }),
  async selectOptions(wrapper, values) {
    await openPopup(wrapper)
    ;(wrapper.findComponent(CheckboxGroup) as VueWrapper).vm.$emit('update:modelValue', values)
    await wrapper.vm.$nextTick()
    ;(document.querySelector('.hs-sheet-confirm') as HTMLButtonElement).click()
    await wrapper.vm.$nextTick()
  },
  pickDate: (wrapper, value) =>
    confirmIn(wrapper, DatePicker, { selectedValues: value.split('-') }),
  pickDateRange: (wrapper, [start, end]) => confirmIn(wrapper, Calendar, [day(start), day(end)]),
  pickDatetime: (wrapper, value) => confirmIn(wrapper, PickerGroup, moment(value)),
  pickDatetimeRange: (wrapper, [start, end]) =>
    confirmIn(wrapper, PickerGroup, [...moment(start), ...moment(end)]),
  pickTime: (wrapper, value) =>
    confirmIn(wrapper, TimePicker, { selectedValues: value.split(':') }),
  pickTreeNode: (wrapper, value) => confirmIn(wrapper, Picker, { selectedValues: [value] }),
  async pickCascaderPath(wrapper, path) {
    await openPopup(wrapper)
    const cascader = wrapper.findComponent(Cascader) as VueWrapper
    const { options } = cascader.props() as { options: FieldOption[] }
    const selectedOptions = findOptionPath(options, path.at(-1))
    cascader.vm.$emit('finish', { value: path.at(-1), selectedOptions, tabIndex: path.length - 1 })
    await wrapper.vm.$nextTick()
  },
  async searchRemote(wrapper, keyword) {
    await openPopup(wrapper)
    ;(wrapper.findComponent(Search) as VueWrapper).vm.$emit('update:modelValue', keyword)
    await wrapper.vm.$nextTick()
  },
  optionLabels: (wrapper) =>
    (
      (wrapper.findComponent(Picker) as VueWrapper).props() as { columns: Array<{ text: string }> }
    ).columns.map((column) => column.text),
  async revealPassword(wrapper) {
    await wrapper.find('.hs-password-toggle').trigger('click')
  },
  isLoading: (wrapper) => wrapper.find('.van-field .van-loading').exists()
})
