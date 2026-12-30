import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { NConfigProvider, zhCN } from 'naive-ui'
import { defineSchema } from '@hotshoe/core'
import type { ValueType } from '@hotshoe/shared'
import {
  HsField,
  HsProForm,
  HsProTable,
  HsProvider,
  HsQueryForm,
  createHotshoe,
  useForm,
  useTable,
  type FormController
} from '@hotshoe/vue'
import { naiveAdapter } from '../index'

const createDiscreteApi = vi.hoisted(() => vi.fn())
vi.mock('naive-ui', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createDiscreteApi: createDiscreteApi.mockImplementation(() => ({
    message: { create: vi.fn() },
    dialog: { create: vi.fn() }
  }))
}))

const schema = defineSchema<{ id: number; name: string }>([{ prop: 'name', label: 'Name' }])
const flush = () => new Promise((resolve) => setTimeout(resolve))

function mountTable(options: Parameters<typeof createHotshoe>[0], onSelectionChange = vi.fn()) {
  return mount(
    defineComponent({
      setup() {
        const table = useTable({
          request: async () => ({ rows: [{ id: 1, name: 'Ada' }], total: 42 })
        })
        return () =>
          h(HsProvider, null, {
            default: () => h(HsProTable, { table, schema, selection: true, onSelectionChange })
          })
      }
    }),
    { attachTo: document.body, global: { plugins: [createHotshoe(options)] } }
  )
}

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('style')
})

describe('Naive Provider', () => {
  it('follows the kit locale and applies theme overrides', async () => {
    const zh = mountTable({ adapter: naiveAdapter(), theme: { colorPrimary: '#409eff' } })
    const en = mountTable({ adapter: naiveAdapter(), locale: { locale: 'en-US' } })
    await flush()

    const provider = zh.findComponent(NConfigProvider)
    expect(provider.props('locale')).toBe(zhCN)
    expect(provider.props('themeOverrides')).toMatchObject({ common: { primaryColor: '#409eff' } })
    expect(zh.find('.n-pagination').text()).toContain('共 42 条')
    expect(zh.find('.n-pagination').text()).toContain('页')
    expect(en.find('.n-pagination').text()).toContain('42 in total')
    expect(en.findComponent(NConfigProvider).props('themeOverrides')).toBeUndefined()
    expect(document.documentElement.style.getPropertyValue('--hs-color-primary')).toBe('#409eff')
  })
})

describe('Naive ProTable', () => {
  it('reports selected rows', async () => {
    const onSelectionChange = vi.fn()
    const wrapper = mountTable({ adapter: naiveAdapter() }, onSelectionChange)
    await flush()

    await wrapper.find('.n-data-table-tbody .n-checkbox').trigger('click')
    expect(onSelectionChange).toHaveBeenLastCalledWith([{ id: 1, name: 'Ada' }])
  })

  it('names the selection checkboxes and the quick jumper Naive leaves unlabeled', async () => {
    const wrapper = mountTable({ adapter: naiveAdapter() })
    await flush()

    const label = (selector: string) => wrapper.find(selector).attributes('aria-label')
    expect(label('.n-data-table-th--selection [role="checkbox"]')).toBe('全选')
    expect(label('.n-data-table-td--selection [role="checkbox"]')).toBe('选择行')
    expect(label('.n-pagination-quick-jumper input')).toBe('跳转页码')
  })

  it('makes a body that scrolls sideways a focusable region', async () => {
    // jsdom has no layout: report a body wider than its box.
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (
      this: HTMLElement
    ) {
      return this.classList.contains('n-scrollbar-container') ? 900 : 0
    })
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(320)
    const wrapper = mountTable({ adapter: naiveAdapter() })
    await flush()
    await new Promise(requestAnimationFrame)

    const body = wrapper.find('.n-data-table-base-table-body .n-scrollbar-container')
    expect(body.attributes()).toMatchObject({
      tabindex: '0',
      role: 'region',
      'aria-label': '表格内容'
    })
  })
})

describe('Naive form labels', () => {
  interface Person {
    name: string
    email: string
    city: string
    extra: boolean
    nickname: string
  }
  const people = defineSchema<Person>([
    { prop: 'name', label: 'Name', query: true },
    { prop: 'email', label: 'Email', query: true },
    { prop: 'city', label: 'City', query: true },
    { prop: 'extra', label: 'Extra', valueType: 'switch', defaultValue: false },
    { prop: 'nickname', label: 'Nickname', visible: (model) => model.extra }
  ])

  function mountForm(render: (form: FormController<any>) => ReturnType<typeof h>, view?: 'query') {
    let form!: FormController<any>
    const wrapper = mount(
      defineComponent({
        setup() {
          form = useForm({ schema: people, view })
          return () => h(HsProvider, null, { default: () => render(form) })
        }
      }),
      { attachTo: document.body, global: { plugins: [createHotshoe({ adapter: naiveAdapter() })] } }
    )
    return { wrapper, form }
  }

  // jsdom has no layout, so give Naive a label width to measure.
  const layout = document.createElement('style')
  layout.textContent = '.n-form-item-label { width: 80px }'
  beforeAll(() => document.head.append(layout))
  afterAll(() => layout.remove())

  // Naive drops the auto width of items mounted after the form settled; see restoreLabelWidth.
  const widths = (wrapper: ReturnType<typeof mount>) =>
    wrapper.findAll<HTMLElement>('.n-form-item-label').map((label) => label.element.style.width)

  it('keeps the shared width on query fields revealed by expanding', async () => {
    const { wrapper } = mountForm((form) => h(HsQueryForm, { form, columns: 2 }), 'query')
    await flush()
    expect(widths(wrapper)).toHaveLength(1)

    await wrapper.find('.hs-query-actions button:last-child').trigger('click')
    await flush()
    const [first, ...rest] = widths(wrapper)
    expect(first).toBe('80px')
    expect(rest).toHaveLength(2)
    expect(rest).toEqual(rest.map(() => first))
  })

  it('keeps the shared width on form fields that become visible', async () => {
    const { wrapper, form } = mountForm((form) => h(HsProForm, { form }))
    await flush()
    form.setValue('extra', true)
    await flush()

    const [first, ...rest] = widths(wrapper)
    expect(first).toBe('80px')
    expect(rest).toHaveLength(4)
    expect(rest).toEqual(rest.map(() => first))
  })
})

describe('Naive discrete feedback', () => {
  it('follows the kit locale and theme unless the host configured it', () => {
    const themed = createHotshoe({
      adapter: naiveAdapter(),
      locale: { locale: 'en-US' },
      theme: { colorPrimary: '#409eff' }
    })
    mount({ render: () => null }, { global: { plugins: [themed] } })
    themed.feedback.message({ content: 'hi' })

    const custom = { configProviderProps: {} }
    const hosted = createHotshoe({ adapter: naiveAdapter({ feedback: custom }) })
    mount({ render: () => null }, { global: { plugins: [hosted] } })
    hosted.feedback.message({ content: 'hi' })

    expect(createDiscreteApi.mock.calls[0][1].configProviderProps).toMatchObject({
      locale: { name: 'en-US' },
      themeOverrides: { common: { primaryColor: '#409eff' } }
    })
    expect(createDiscreteApi.mock.calls[1][1]).toBe(custom)
  })
})

describe('Naive text inputs', () => {
  it('put fieldProps.autocomplete on the native input', () => {
    const mountField = (valueType: ValueType, fieldProps: Record<string, unknown> = {}) =>
      mount(HsField, {
        props: { valueType, fieldProps },
        global: { plugins: [createHotshoe({ adapter: naiveAdapter() })] }
      })
    const autocomplete = (wrapper: ReturnType<typeof mountField>) =>
      wrapper.find('input').attributes('autocomplete')

    expect(autocomplete(mountField('password'))).toBe('new-password')
    expect(autocomplete(mountField('password', { autocomplete: 'current-password' }))).toBe(
      'current-password'
    )
    expect(autocomplete(mountField('text', { autocomplete: 'off' }))).toBe('off')
    expect(mountField('text', { autocomplete: 'off' }).attributes('autocomplete')).toBeUndefined()
  })
})
