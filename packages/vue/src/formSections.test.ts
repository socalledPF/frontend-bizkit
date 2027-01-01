import { defineComponent, h, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineSchema } from '@hotshoe/core'
import { focusFirstError, formSection, useForm, type FormController } from './index'

interface Limits {
  min: number | undefined
  max: number | undefined
  name: string
}

const schema = defineSchema<Limits>([
  { prop: 'name', label: 'Name', rules: [{ required: true }] },
  { prop: 'min', label: 'Min', valueType: 'number', rules: [{ required: true }] },
  {
    prop: 'max',
    label: 'Max',
    valueType: 'number',
    rules: [
      { required: true },
      {
        validator: (value, { min }) => Number(value) > Number(min) || 'Must exceed Min',
        revalidateOn: ['min']
      }
    ]
  }
])

/** Renders each form the way the adapters do: one `data-prop` row per field. */
function setup(render?: (form: FormController<Limits>) => unknown) {
  let form!: FormController<Limits>
  const wrapper = mount(
    defineComponent({
      setup() {
        form = useForm<Limits>({ schema })
        return () => h('div', [render?.(form) as never])
      }
    }),
    { attachTo: document.body }
  )
  return { form, wrapper }
}

const row = (prop: string, children: unknown[]) =>
  h('div', { 'data-prop': prop }, children as never)
const flush = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  document.body.innerHTML = ''
})

describe('revalidateOn', () => {
  it('checks a field again when a field its rule reads changes', async () => {
    const { form } = setup()
    form.setValues({ name: 'a', min: 5, max: 3 })
    // Not before the field was validated, like a change of its own value.
    form.setValue('min', 6)
    await flush()
    expect(form.errors).toEqual({})

    expect(await form.validate()).toBe(false)
    expect(form.errors).toEqual({ max: 'Must exceed Min' })
    form.setValue('min', 1)
    await flush()
    expect(form.errors).toEqual({})
    form.setValue('min', 9)
    await flush()
    expect(form.errors).toEqual({ max: 'Must exceed Min' })
  })

  it('starts over with the next record', async () => {
    const { form } = setup()
    await form.validate()
    form.reset({ name: 'b', min: 9, max: 1 })
    await flush()
    expect(form.errors).toEqual({})
  })
})

describe('formSection', () => {
  it('shows some fields of a form that stays one', async () => {
    const { form } = setup()
    const section = formSection(form, ['max', 'name'])

    // In the order of the schema, whatever the order asked for.
    expect(section.fields.map((field) => field.prop)).toEqual(['name', 'max'])
    section.setValue('name', 'Ada')
    expect(form.model.name).toBe('Ada')
    expect(section.dirty).toBe(true)

    const save = vi.fn()
    expect(await section.submit(save)).toBe(false)
    expect(form.errors.min).toBeTruthy()
    form.setValues({ min: 1, max: 2 })
    expect(await section.submit(save)).toBe(true)
    expect(save).toHaveBeenCalledWith({ name: 'Ada', min: 1, max: 2 })
  })

  it('renders again when its fields change', async () => {
    const { form, wrapper } = setup((current) =>
      formSection(current, ['name']).fields.map((field) => h('p', field.error ?? 'fine'))
    )
    expect(wrapper.text()).toBe('fine')
    await form.validate()
    await nextTick()
    expect(wrapper.text()).not.toBe('fine')
  })
})

describe('focusFirstError', () => {
  it('goes to the first field with an error, in the order of the page', async () => {
    const scrolled = vi.fn()
    const { form, wrapper } = setup(() => [
      row('max', [h('input', { id: 'max' })]),
      row('name', [
        h('input', { id: 'off', disabled: true }),
        h('div', { tabindex: -1 }, h('textarea', { id: 'name' }))
      ]),
      row('min', [h('input', { id: 'min' })])
    ])
    wrapper.find('[data-prop="name"]').element.scrollIntoView = scrolled
    expect(await focusFirstError(form, wrapper.element)).toBe(false)

    form.setValues({ max: 3, min: 1 })
    await form.validate()
    expect(await focusFirstError(form, wrapper.element)).toBe(true)
    expect(document.activeElement?.id).toBe('name')
    expect(scrolled).toHaveBeenCalledOnce()
  })

  it('goes to the cell of a sub table that has the error', async () => {
    const { wrapper } = setup(() => [
      row('items', [
        h('div', [h('input', { id: 'first' })]),
        h('div', [h('input', { id: 'second' }), h('div', { class: 'hs-sub-table__error' }, 'x')])
      ])
    ])
    const form = { errors: { 'items.1.price': 'x' } } as unknown as FormController
    expect(await focusFirstError(form, wrapper.element)).toBe(true)
    expect(document.activeElement?.id).toBe('second')
  })

  it('leaves the focus alone when the page does not show the field', async () => {
    const { form, wrapper } = setup(() => row('other', [h('input')]))
    await form.validate()
    expect(await focusFirstError(form, wrapper.element)).toBe(false)
    expect(await focusFirstError(form, undefined)).toBe(false)
    expect(document.activeElement).toBe(document.body)
  })
})
