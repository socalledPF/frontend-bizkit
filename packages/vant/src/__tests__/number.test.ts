import { h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { HsField, createHotshoe } from '@hotshoe/vue'
import { vantAdapter } from '../index'

function mountNumber(initial: unknown) {
  const model = ref<unknown>(initial)
  const wrapper = mount(
    () =>
      h(HsField, {
        valueType: 'number',
        modelValue: model.value,
        'onUpdate:modelValue': (value: unknown) => (model.value = value)
      }),
    { attachTo: document.body, global: { plugins: [createHotshoe({ adapter: vantAdapter() })] } }
  )
  const input = wrapper.find('input')
  return { wrapper, model, input, element: input.element as HTMLInputElement }
}

describe('Vant number field', () => {
  it('keeps a decimal as it is being typed', async () => {
    const { wrapper, model, input, element } = mountNumber(1.5)

    // Backspace, then 7. Rewriting `1.` as the number 1 would make it 17.
    await input.setValue(element.value.slice(0, -1))
    await nextTick()
    expect(element.value).toBe('1.')
    await input.setValue(`${element.value}7`)
    expect(model.value).toBe(1.7)

    await input.setValue('2.')
    await input.trigger('blur')
    expect(element.value).toBe('2')
    wrapper.unmount()
  })

  it('follows a model changed from outside', async () => {
    const { wrapper, model, input, element } = mountNumber(1.5)

    await input.setValue('3')
    model.value = 20
    await nextTick()
    expect(element.value).toBe('20')
    model.value = null
    await nextTick()
    expect(element.value).toBe('')
    wrapper.unmount()
  })
})
