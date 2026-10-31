import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { HsField, createHotshoe } from '@hotshoe/vue'
import { vantAdapter } from '../index'

function mountSwitch(props: Record<string, unknown>) {
  return mount(HsField, {
    props: { valueType: 'switch', ...props },
    global: { plugins: [createHotshoe({ adapter: vantAdapter() })] }
  })
}

describe('Vant switch keyboard support', () => {
  it('toggles with the Space key and keeps the page from scrolling', async () => {
    const wrapper = mountSwitch({ modelValue: false })
    const control = wrapper.find('[role="switch"]')
    const keydown = new KeyboardEvent('keydown', { key: ' ', cancelable: true })

    control.element.dispatchEvent(keydown)
    await control.trigger('keyup', { key: ' ' })

    expect(keydown.defaultPrevented).toBe(true)
    expect(wrapper.emitted('update:modelValue')).toEqual([[true]])
  })

  it('ignores Space while disabled and other keys always', async () => {
    const disabled = mountSwitch({ modelValue: false, disabled: true })
    const enabled = mountSwitch({ modelValue: false })

    await disabled.find('[role="switch"]').trigger('keyup', { key: ' ' })
    await enabled.find('[role="switch"]').trigger('keyup', { key: 'a' })

    expect(disabled.emitted('update:modelValue')).toBeUndefined()
    expect(enabled.emitted('update:modelValue')).toBeUndefined()
  })
})

describe('Vant date range window', () => {
  it('spans the last year to next quarter, widened to include the current value', async () => {
    const { Calendar } = await import('vant')
    const mountRange = (modelValue?: [string, string]) =>
      mount(HsField, {
        props: { valueType: 'dateRange', modelValue },
        global: { plugins: [createHotshoe({ adapter: vantAdapter() })] }
      })
    const today = new Date()

    const plain = mountRange().findComponent(Calendar)
    expect(plain.props('minDate')).toEqual(new Date(today.getFullYear() - 1, today.getMonth(), 1))
    expect(plain.props('maxDate')).toEqual(new Date(today.getFullYear(), today.getMonth() + 4, 0))

    const old = mountRange(['2001-02-03', '2001-03-04']).findComponent(Calendar)
    expect(old.props('minDate')).toEqual(new Date(2001, 1, 3))
  })
})

describe('Vant popup fields', () => {
  it('open from the keyboard and never while disabled', async () => {
    const { Popup } = await import('vant')
    const mountSelect = (disabled: boolean) =>
      mount(HsField, {
        props: { valueType: 'select', options: [{ label: 'A', value: 'a' }], disabled },
        global: { plugins: [createHotshoe({ adapter: vantAdapter() })] }
      })

    const enabled = mountSelect(false)
    await enabled.find('input').trigger('keydown', { key: 'Enter' })
    expect(enabled.findComponent(Popup).props('show')).toBe(true)
    expect(enabled.find('[role="button"]').exists()).toBe(false)

    const disabled = mountSelect(true)
    await disabled.find('input').trigger('keydown', { key: ' ' })
    await disabled.find('.van-field').trigger('click')
    expect(disabled.findComponent(Popup).props('show')).toBe(false)
  })
})

describe('Vant overlays', () => {
  it('names the click-to-close overlay of popup fields', async () => {
    const wrapper = mount(HsField, {
      props: { valueType: 'select', options: [{ label: 'A', value: 'a' }] },
      attachTo: document.body,
      global: { plugins: [createHotshoe({ adapter: vantAdapter() })] }
    })
    await wrapper.find('.van-field').trigger('click')

    expect(document.body.querySelector('.van-overlay')?.getAttribute('aria-label')).toBe('关闭')
    wrapper.unmount()
  })
})
