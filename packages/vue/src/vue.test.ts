import { defineComponent, h, nextTick, resolveComponent } from 'vue'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  HsField,
  createHotshoe,
  defineAdapter,
  fieldComponentEmits,
  fieldComponentProps,
  useHotshoe,
  type UIAdapter
} from './index'

const TextStub = defineComponent({
  name: 'TextStub',
  props: fieldComponentProps,
  emits: fieldComponentEmits,
  setup(props, { emit }) {
    return () =>
      h('input', {
        class: 'text-stub',
        value: props.modelValue,
        placeholder: props.placeholder,
        'aria-label': props.label,
        disabled: props.disabled,
        readonly: props.readonly,
        'data-extra': props.fieldProps.extra,
        onInput: (event: Event) =>
          emit('update:modelValue', (event.target as HTMLInputElement).value)
      })
  }
})

const SwitchStub = defineComponent({
  name: 'SwitchStub',
  props: fieldComponentProps,
  setup: () => () => h('span', { class: 'switch-stub' })
})

function createAdapter(overrides: Partial<UIAdapter> = {}) {
  return defineAdapter({
    name: 'stub',
    contract: 7,
    platform: 'pc',
    fields: { text: TextStub },
    feedback: {
      message: vi.fn(),
      confirm: vi.fn(async () => true)
    },
    ...overrides
  })
}

function mountField(kit = createHotshoe({ adapter: createAdapter() }), props = {}) {
  return mount(HsField, { props, global: { plugins: [kit] } })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('createHotshoe', () => {
  it('provides the kit, registers HsField globally and runs the adapter install hook', () => {
    const install = vi.fn()
    const kit = createHotshoe({ adapter: createAdapter({ install }) })
    const Probe = defineComponent({
      setup() {
        const context = useHotshoe()
        return () => h('span', context.adapter.name)
      }
    })
    const Host = defineComponent({
      setup: () => () => [h(Probe), h(resolveComponent('HsField'))]
    })
    const wrapper = mount(Host, { global: { plugins: [kit] } })

    expect(wrapper.text()).toContain('stub')
    expect(wrapper.find('.text-stub').exists()).toBe(true)
    expect(install).toHaveBeenCalledWith(expect.anything(), kit)
  })

  it('lets host fields and feedback override the adapter defaults', async () => {
    const message = vi.fn()
    const adapter = createAdapter()
    const kit = createHotshoe({ adapter, fields: { text: SwitchStub }, feedback: { message } })

    kit.feedback.message({ content: 'saved' })
    await kit.feedback.confirm({ content: 'sure?' })

    expect(kit.resolveField('text')).toBe(SwitchStub)
    expect(message).toHaveBeenCalledWith({ type: 'info', content: 'saved' })
    expect(adapter.feedback.message).not.toHaveBeenCalled()
  })

  it('fills confirm texts from the active locale and keeps explicit ones', async () => {
    const adapter = createAdapter()
    const zh = createHotshoe({ adapter })
    const en = createHotshoe({ adapter, locale: { locale: 'en-US' } })

    await zh.feedback.confirm({ content: 'a' })
    await en.feedback.confirm({ content: 'b', type: 'error', confirmText: 'Delete' })

    expect(adapter.feedback.confirm).toHaveBeenNthCalledWith(1, {
      content: 'a',
      title: '提示',
      type: 'warning',
      confirmText: '确定',
      cancelText: '取消'
    })
    expect(adapter.feedback.confirm).toHaveBeenNthCalledWith(2, {
      content: 'b',
      title: 'Confirm',
      type: 'error',
      confirmText: 'Delete',
      cancelText: 'Cancel'
    })
    expect(en.t('common.search')).toBe('Search')
  })

  it('throws a clear error when used without the plugin', () => {
    const Probe = defineComponent({
      setup() {
        useHotshoe()
        return () => null
      }
    })
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(() => mount(Probe)).toThrow('createHotshoe() is not installed')
  })
})

describe('HsField', () => {
  it('passes the field contract through and re-emits model updates', async () => {
    const wrapper = mountField(undefined, {
      modelValue: 'Ada',
      placeholder: 'Name',
      label: 'User name',
      disabled: true,
      fieldProps: { extra: 'x' }
    })
    const input = wrapper.find('input')

    expect(input.element.value).toBe('Ada')
    expect(input.attributes('placeholder')).toBe('Name')
    expect(input.attributes('aria-label')).toBe('User name')
    expect(input.attributes('disabled')).toBeDefined()
    expect(input.attributes('data-extra')).toBe('x')

    await wrapper.setProps({ disabled: false })
    await input.setValue('Grace')
    expect(wrapper.emitted('update:modelValue')).toEqual([['Grace']])
  })

  it('re-renders when a field is registered after mount', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const kit = createHotshoe({ adapter: createAdapter() })
    const wrapper = mountField(kit, { valueType: 'switch' })

    expect(wrapper.element.nodeType).toBe(Node.COMMENT_NODE)
    expect(warn.mock.calls[0][0]).toContain('No field component for valueType "switch"')

    kit.registerField('switch', SwitchStub)
    await nextTick()
    expect(wrapper.find('.switch-stub').exists()).toBe(true)
  })
})
