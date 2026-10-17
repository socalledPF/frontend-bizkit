import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NConfigProvider, zhCN } from 'naive-ui'
import { defineSchema } from '@bizkit/core'
import { BizProTable, BizProvider, createBizKit, useTable } from '@bizkit/vue'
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

function mountTable(options: Parameters<typeof createBizKit>[0], onSelectionChange = vi.fn()) {
  return mount(
    defineComponent({
      setup() {
        const table = useTable({
          request: async () => ({ rows: [{ id: 1, name: 'Ada' }], total: 42 })
        })
        return () =>
          h(BizProvider, null, {
            default: () => h(BizProTable, { table, schema, selection: true, onSelectionChange })
          })
      }
    }),
    { attachTo: document.body, global: { plugins: [createBizKit(options)] } }
  )
}

afterEach(() => {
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
    expect(document.documentElement.style.getPropertyValue('--bk-color-primary')).toBe('#409eff')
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
})

describe('Naive discrete feedback', () => {
  it('follows the kit locale and theme unless the host configured it', () => {
    const themed = createBizKit({
      adapter: naiveAdapter(),
      locale: { locale: 'en-US' },
      theme: { colorPrimary: '#409eff' }
    })
    mount({ render: () => null }, { global: { plugins: [themed] } })
    themed.feedback.message({ content: 'hi' })

    const custom = { configProviderProps: {} }
    const hosted = createBizKit({ adapter: naiveAdapter({ feedback: custom }) })
    mount({ render: () => null }, { global: { plugins: [hosted] } })
    hosted.feedback.message({ content: 'hi' })

    expect(createDiscreteApi.mock.calls[0][1].configProviderProps).toMatchObject({
      locale: { name: 'en-US' },
      themeOverrides: { common: { primaryColor: '#409eff' } }
    })
    expect(createDiscreteApi.mock.calls[1][1]).toBe(custom)
  })
})
