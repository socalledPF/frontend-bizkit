import { defineComponent, h, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import {
  CONTRACT_VERSION,
  HsProForm,
  HsProvider,
  createHotshoe,
  createDictStore,
  defineAdapter,
  proFormProps,
  useDict,
  useDisplayText,
  type UIAdapter
} from './index'

function adapter(components: UIAdapter['components'] = {}) {
  return defineAdapter({
    name: 'stub',
    contract: 7,
    platform: 'pc',
    fields: {},
    feedback: { message: vi.fn(), confirm: vi.fn(async () => true) },
    components
  })
}

describe('dict store', () => {
  it('caches, shares concurrent loads and resolves labels', async () => {
    const loader = vi.fn(async (type: string) => [{ label: `${type}-A`, value: 'a' }])
    const store = createDictStore(loader)

    const [first, second] = await Promise.all([store.load('sex'), store.load('sex')])
    await store.load('sex')

    expect(first).toBe(second)
    expect(loader).toHaveBeenCalledTimes(1)
    expect(store.options('sex')).toEqual([{ label: 'sex-A', value: 'a' }])
    expect(store.label('sex', 'a')).toBe('sex-A')
    expect(store.label('sex', 'z', '?')).toBe('?')

    await store.load('sex', true)
    expect(loader).toHaveBeenCalledTimes(2)
    store.clear('sex')
    expect(store.options('sex')).toEqual([])
    await store.load('a')
    await store.load('b')
    store.clear()
    expect(store.options('a')).toEqual([])
  })

  it('rejects clearly without a loader and retries after a failure', async () => {
    await expect(createDictStore().load('x')).rejects.toThrow('No dict loader')
    const loader = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce([])
    const store = createDictStore(loader)
    await expect(store.load('x')).rejects.toThrow('down')
    await expect(store.load('x')).resolves.toEqual([])
  })
})

describe('adapter components', () => {
  it('render the adapter implementation with props, listeners and slots', async () => {
    const ProForm = defineComponent({
      props: proFormProps,
      emits: ['custom'],
      setup(props, { emit, slots }) {
        return () =>
          h(
            'form',
            { 'data-columns': props.columns, onClick: () => emit('custom') },
            slots.actions?.()
          )
      }
    })
    const onCustom = vi.fn()
    const wrapper = mount(HsProForm, {
      props: { form: {} as never, columns: 3 },
      attrs: { onCustom },
      slots: { actions: () => 'go' },
      global: { plugins: [createHotshoe({ adapter: adapter({ ProForm }) })] }
    })

    expect(wrapper.find('form').attributes('data-columns')).toBe('3')
    expect(wrapper.text()).toBe('go')
    await wrapper.find('form').trigger('click')
    expect(onCustom).toHaveBeenCalled()
  })

  it('warn and render nothing when the adapter lacks the component', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const wrapper = mount(HsProvider, {
      global: { plugins: [createHotshoe({ adapter: adapter() })] }
    })

    expect(wrapper.element.nodeType).toBe(Node.COMMENT_NODE)
    expect(warn.mock.calls[0][0]).toContain('does not implement Provider')
    warn.mockRestore()
  })
})

describe('composables bound to the kit', () => {
  it('expose the dict store and localized display text', async () => {
    const kit = createHotshoe({
      adapter: adapter(),
      locale: { locale: 'en-US' },
      dict: async () => [{ label: 'Male', value: 'm' }]
    })
    const Probe = defineComponent({
      props: { modelValue: { type: null, default: undefined } },
      setup(props) {
        const dict = useDict()
        void dict.load('sex')
        const text = useDisplayText(
          {
            get modelValue() {
              return props.modelValue
            },
            options: []
          },
          'switch'
        )
        return () => h('span', `${text.value}|${dict.label('sex', 'm')}`)
      }
    })
    const wrapper = mount(Probe, { props: { modelValue: true }, global: { plugins: [kit] } })
    await vi.waitFor(() => expect(wrapper.text()).toBe('Yes|Male'))
    await wrapper.setProps({ modelValue: undefined })
    await nextTick()
    expect(wrapper.text()).toBe('-|Male')
  })
})

describe('contract version', () => {
  it('rejects adapters written for another contract version', () => {
    expect(CONTRACT_VERSION).toBe(7)
    expect(() => createHotshoe({ adapter: { ...adapter(), contract: 1 } })).toThrow(
      'Adapter "stub" implements contract v1, but @hotshoe/vue expects v7'
    )
  })
})
