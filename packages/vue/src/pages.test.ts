import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Recordable } from '@hotshoe/shared'
import { defineSchema } from '@hotshoe/core'
import {
  HsCrudForm,
  HsStatusSwitch,
  buttonProps,
  createHotshoe,
  defineAdapter,
  fieldComponentProps,
  proFormProps,
  type CrudApi
} from './index'

// A switch field and the composites the pages need, honouring the contract without a UI library.
const Switch = defineComponent({
  props: fieldComponentProps,
  emits: ['update:modelValue'],
  setup:
    (props, { emit }) =>
    () =>
      h('button', {
        role: 'switch',
        'aria-checked': String(props.modelValue === true),
        'aria-label': props.label,
        'data-loading': String(Boolean(props.fieldProps.loading)),
        disabled: props.disabled,
        onClick: () => emit('update:modelValue', !props.modelValue)
      })
})

const Button = defineComponent({
  props: buttonProps,
  emits: ['click'],
  setup:
    (props, { emit, slots }) =>
    () =>
      h(
        'button',
        { disabled: props.disabled || props.loading, onClick: (e: MouseEvent) => emit('click', e) },
        slots.default?.()
      )
})

const ProForm = defineComponent({
  props: proFormProps,
  setup: (props) => () =>
    h(
      'form',
      { 'data-readonly': String(props.readonly) },
      props.form.fields.map((field) =>
        h(
          'label',
          { 'data-prop': field.prop },
          `${field.label}:${String(props.form.model[field.prop] ?? '')}`
        )
      )
    )
})

function kit(feedback: Recordable = {}) {
  return createHotshoe({
    adapter: defineAdapter({
      name: 'stub',
      contract: 7,
      platform: 'pc',
      fields: { switch: Switch },
      feedback: { message: vi.fn(), confirm: vi.fn(async () => true), ...feedback },
      components: { Button, ProForm }
    }),
    locale: { locale: 'en-US' }
  })
}

const flush = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  vi.restoreAllMocks()
})

describe('HsStatusSwitch', () => {
  function mountSwitch(props: Recordable, feedback: Recordable = {}) {
    const plugin = kit(feedback)
    const message = vi.spyOn(plugin.feedback, 'message')
    const confirm = vi.spyOn(plugin.feedback, 'confirm')
    const wrapper = mount(HsStatusSwitch, {
      props: { modelValue: true, request: vi.fn(async () => undefined), ...props },
      global: { plugins: [plugin] }
    })
    const control = () => wrapper.find('[role="switch"]')
    return { wrapper, message, confirm, control }
  }

  it('asks with custom words, or not at all, and can stay quiet on success', async () => {
    const custom = mountSwitch({
      activeText: 'list',
      inactiveText: 'unlist',
      confirm: (value: unknown) => `Set ${String(value)}?`
    })
    await custom.control().trigger('click')
    await flush()
    expect(custom.confirm).toHaveBeenCalledWith(expect.objectContaining({ content: 'Set false?' }))
    expect(custom.message).toHaveBeenCalledWith({ type: 'success', content: 'Done: unlist' })

    const plain = mountSwitch({ modelValue: false, confirm: false, successMessage: false })
    await plain.control().trigger('click')
    await flush()
    expect(plain.confirm).not.toHaveBeenCalled()
    expect(plain.message).not.toHaveBeenCalled()
    expect(plain.wrapper.emitted('update:modelValue')).toEqual([[true]])
  })

  it('asks without a name when none is given', async () => {
    const { control, confirm } = mountSwitch({})
    await control().trigger('click')
    await flush()

    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({ content: 'Are you sure you want to disable?' })
    )
  })

  it('shows saving and ignores more toggles until the backend answers', async () => {
    let finish!: () => void
    const request = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    const { control } = mountSwitch({ request, confirm: false })

    await control().trigger('click')
    await nextTick()
    expect(control().attributes()).toMatchObject({
      'data-loading': 'true',
      'aria-checked': 'false'
    })
    expect(control().attributes('disabled')).toBeDefined()
    // Dispatched directly: test-utils skips trigger() on disabled elements.
    control().element.dispatchEvent(new MouseEvent('click'))
    await flush()
    expect(request).toHaveBeenCalledTimes(1)

    finish()
    await flush()
    expect(control().attributes('data-loading')).toBe('false')
  })

  it('follows the value when the rows reload', async () => {
    const { wrapper, control } = mountSwitch({})
    await wrapper.setProps({ modelValue: false })

    expect(control().attributes('aria-checked')).toBe('false')
  })
})

interface User {
  id?: number
  name: string
}

const schema = defineSchema<User>([
  { prop: 'id', label: 'ID', form: false, detail: false },
  { prop: 'name', label: 'Name', rules: [{ required: true }] }
])

describe('HsCrudForm', () => {
  function mountForm(props: Recordable, api: Partial<CrudApi<User>>) {
    return mount(HsCrudForm, {
      props: { schema, api: { list: vi.fn(), ...api }, entity: 'user', ...props },
      global: { plugins: [kit()] }
    })
  }

  it('fills the form from the record when there is no detail endpoint', async () => {
    const wrapper = mountForm({ record: { id: 2, name: 'Grace' }, title: 'Grace' }, {})
    await flush()

    expect(wrapper.find('h2').text()).toBe('Grace')
    expect(wrapper.find('[data-prop="name"]').text()).toBe('Name:Grace')
    expect(wrapper.attributes('aria-labelledby')).toBe(wrapper.find('h2').attributes('id'))
  })

  it('loads the record again when it changes, keeping only the latest answer', async () => {
    const answers: Record<number, (user: User) => void> = {}
    const detail = vi.fn(
      (row: User) => new Promise<User>((resolve) => (answers[row.id!] = resolve))
    )
    const wrapper = mountForm({ record: { id: 1 } }, { detail })
    await flush()
    expect(wrapper.text()).toContain('Loading')

    await wrapper.setProps({ record: { id: 2 } })
    answers[2]({ id: 2, name: 'Grace' })
    answers[1]({ id: 1, name: 'Ada' })
    await flush()
    expect(wrapper.find('[data-prop="name"]').text()).toBe('Name:Grace')
  })

  it('keeps what the user typed when the parent re-renders an equal record', async () => {
    const detail = vi.fn(async (row: User) => ({ ...row, name: 'Ada' }))
    const tick = ref(0)
    const wrapper = mount(
      defineComponent({
        setup: () => () =>
          h('div', { 'data-tick': tick.value }, [
            h(HsCrudForm, { schema, api: { list: vi.fn(), detail }, record: { id: 1 } })
          ])
      }),
      { global: { plugins: [kit()] } }
    )
    await flush()
    wrapper.findComponent(ProForm).props('form').setValue('name', 'Typed')

    tick.value++
    await flush()
    expect(detail).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[data-prop="name"]').text()).toBe('Name:Typed')
  })

  it('keeps the page when saving fails', async () => {
    const update = vi.fn(async () => {
      throw new Error('409')
    })
    const wrapper = mountForm({ record: { id: 1, name: 'Ada' } }, { update })
    await flush()

    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Submit')!
      .trigger('click')
    await flush()
    expect(update).toHaveBeenCalled()
    expect(wrapper.emitted('saved')).toBeUndefined()
  })

  it('starts a fresh form when readonly changes on the same instance', async () => {
    const detailed = defineSchema<User>([
      { prop: 'id', label: 'ID', form: false },
      { prop: 'name', label: 'Name' }
    ])
    const wrapper = mount(HsCrudForm, {
      props: {
        schema: detailed,
        api: { list: vi.fn() },
        record: { id: 1, name: 'Ada' },
        readonly: true
      },
      global: { plugins: [kit()] }
    })
    await flush()
    expect(wrapper.findAll('label').map((label) => label.text())).toEqual(['ID:1', 'Name:Ada'])

    await wrapper.setProps({ readonly: false })
    await flush()
    expect(wrapper.findAll('label').map((label) => label.text())).toEqual(['Name:Ada'])
    expect(wrapper.find('form').attributes('data-readonly')).toBe('false')
  })

  it('adds the actions slot after the built-in buttons', async () => {
    const wrapper = mount(HsCrudForm, {
      props: { schema, api: { list: vi.fn() }, readonly: true, record: { name: 'Ada' } },
      slots: { actions: () => h('button', 'Print') },
      global: { plugins: [kit()] }
    })
    await flush()

    expect(wrapper.findAll('button').map((button) => button.text())).toEqual(['Close', 'Print'])
    expect(wrapper.find('form').attributes('data-readonly')).toBe('true')
  })
})

describe('HsCrudPage modes', () => {
  it('passes the drawer placement to its dialogs and drops them when switched to pages', async () => {
    const ModalForm = defineComponent({
      props: { placement: String, open: Boolean },
      setup: (props) => () => h('div', { class: 'modal', 'data-placement': props.placement })
    })
    const plugin = createHotshoe({
      adapter: defineAdapter({
        name: 'stub',
        contract: 7,
        platform: 'mobile',
        fields: {},
        feedback: { message: vi.fn(), confirm: vi.fn(async () => true) },
        components: { Button, ModalForm }
      })
    })
    const { HsCrudPage } = await import('./index')
    const api = { list: vi.fn(async () => []), update: vi.fn() }
    const mode = ref<'drawer' | 'page'>('drawer')
    const wrapper = mount(
      defineComponent({
        setup: () => () => h(HsCrudPage, { schema, api, mode: mode.value })
      }),
      { global: { plugins: [plugin] } }
    )
    await flush()
    expect(wrapper.findAll('.modal').map((modal) => modal.attributes('data-placement'))).toEqual([
      'drawer',
      'drawer'
    ])

    mode.value = 'page'
    await flush()
    expect(wrapper.findAll('.modal')).toHaveLength(0)
  })
})
