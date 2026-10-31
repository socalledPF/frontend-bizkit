import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { DatePicker } from 'vant'
import type { ValueType } from '@hotshoe/shared'
import { HsField, createHotshoe } from '@hotshoe/vue'
import { vantAdapter } from '../index'
import { dateBounds, splitDatetime } from '../fields/picker'

const mounted: VueWrapper[] = []
afterEach(() => mounted.splice(0).forEach((wrapper) => wrapper.unmount()))

async function openField(valueType: ValueType, props: Record<string, unknown>) {
  const wrapper = mount(HsField, {
    props: { valueType, ...props },
    attachTo: document.body,
    global: { plugins: [createHotshoe({ adapter: vantAdapter() })] }
  })
  mounted.push(wrapper)
  await wrapper.find('.van-field').trigger('click')
  await nextTick()
  return wrapper.findAllComponents(DatePicker) as VueWrapper[]
}

const yearOf = (picker: VueWrapper, prop: 'minDate' | 'maxDate') =>
  (picker.props() as Record<string, Date>)[prop].getFullYear()

describe('Vant date pickers', () => {
  it('widen their window to the value, so confirming never moves it', async () => {
    const [date] = await openField('date', { modelValue: '2001-05-01' })
    expect(yearOf(date, 'minDate')).toBe(2001)

    const [datetime] = await openField('datetime', { modelValue: '2060-05-01 10:00:00' })
    expect(yearOf(datetime, 'maxDate')).toBe(2060)

    const range = await openField('datetimeRange', {
      modelValue: ['2001-01-01 08:00:00', '2061-01-01 08:00:00']
    })
    expect(range.map((picker) => [yearOf(picker, 'minDate'), yearOf(picker, 'maxDate')])).toEqual([
      [2001, 2061],
      [2001, 2061]
    ])
  })

  it('give fieldProps.picker to the date pickers of date-time fields', async () => {
    const minDate = new Date(1990, 0, 1)
    const [datetime] = await openField('datetime', { fieldProps: { picker: { minDate } } })
    const range = await openField('datetimeRange', { fieldProps: { picker: { minDate } } })

    for (const picker of [datetime, ...range]) expect(yearOf(picker, 'minDate')).toBe(1990)
  })

  it('read date-times the way backends often send them', () => {
    expect(splitDatetime('2026-10-17 09:30:05')).toEqual({
      date: ['2026', '10', '17'],
      time: ['09', '30', '05']
    })
    expect(splitDatetime('2026-10-17T09:30')).toEqual({
      date: ['2026', '10', '17'],
      time: ['09', '30', '00']
    })
    expect(splitDatetime('2026-10-17')).toBeUndefined()
    const year = new Date().getFullYear()
    expect(dateBounds([undefined]).minDate.getFullYear()).toBe(year - 10)
  })
})
