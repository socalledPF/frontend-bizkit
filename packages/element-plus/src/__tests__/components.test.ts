import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { defineComponent, h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineSchema, viewSchema } from '@hotshoe/core'
import type { FieldSchema } from '@hotshoe/shared'
import {
  HsButton,
  HsCrudPage,
  HsProForm,
  HsProTable,
  HsProvider,
  createHotshoe,
  useForm,
  useTable
} from '@hotshoe/vue'
import { HsDictTag, HsPagination, elementPlusAdapter } from '../index'

const schema = defineSchema<{ id: number; name: string }>([{ prop: 'name', label: 'Name' }])
const flush = () => new Promise((resolve) => setTimeout(resolve))

function mountTable(locale: string, onSelectionChange = vi.fn()) {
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
    {
      attachTo: document.body,
      global: { plugins: [createHotshoe({ adapter: elementPlusAdapter(), locale: { locale } })] }
    }
  )
}

describe('Element Plus Provider', () => {
  it('follows the kit locale for Element Plus built-in copy', async () => {
    const zh = mountTable('zh-CN')
    const en = mountTable('en-US')
    await flush()

    expect(zh.find('.el-pagination__total').text()).toBe('共 42 条')
    expect(en.find('.el-pagination__total').text()).toBe('42 in total')
    // Element Plus' own copy still follows the locale, e.g. the page-size picker.
    expect(zh.find('.el-pagination__sizes').text()).toContain('条/页')
    expect(en.find('.el-pagination__sizes').text()).toContain('/page')
    zh.unmount()
    en.unmount()
  })
})

describe('Element Plus ProTable', () => {
  it('reports selected rows', async () => {
    const onSelectionChange = vi.fn()
    const wrapper = mountTable('en-US', onSelectionChange)
    await flush()

    await wrapper.find('.el-table__body .el-checkbox__original').setValue(true)
    expect(onSelectionChange).toHaveBeenLastCalledWith([{ id: 1, name: 'Ada' }])
    wrapper.unmount()
  })
})

describe('Element Plus toolbar', () => {
  const api = { list: async () => ({ rows: [], total: 0 }), create: vi.fn(), import: vi.fn() }
  const margins = (wrapper: VueWrapper) =>
    wrapper
      .findAll('.hs-pro-table__toolbar .el-button')
      .map((button) => getComputedStyle(button.element).marginLeft)

  // Read from disk: Vitest replaces imported style sheets with empty ones.
  const { resolve } = createRequire(import.meta.url)
  const styles = ['element-plus/theme-chalk/el-button.css', '../style.css'].map((file) =>
    readFileSync(resolve(file), 'utf8')
  )

  it('spaces its buttons by the gap alone, with and without the table tools', async () => {
    const sheet = document.createElement('style')
    sheet.textContent = styles.join('\n')
    document.head.append(sheet)
    const plugins = [createHotshoe({ adapter: elementPlusAdapter(), locale: { locale: 'en-US' } })]
    const mountPage = (tableTools: boolean) =>
      mount(HsCrudPage, {
        props: { schema, api, tableTools },
        attachTo: document.body,
        global: { plugins }
      })
    const tools = mountPage(true)
    const plain = mountPage(false)
    // Buttons put straight into the slot of a table.
    const direct = mount(
      defineComponent({
        setup() {
          const table = useTable({ request: api.list })
          const toolbar = () => [h(HsButton, () => 'One'), h(HsButton, () => 'Two')]
          return () => h(HsProTable, { table, schema }, { toolbar })
        }
      }),
      { attachTo: document.body, global: { plugins } }
    )
    await flush()

    // Elsewhere Element Plus keeps its margin.
    const outside = mount(() => h('div', [h(HsButton, () => 'One'), h(HsButton, () => 'Two')]), {
      attachTo: document.body,
      global: { plugins }
    })
    const last = outside.findAll('.el-button')[1]
    expect(getComputedStyle(last.element).marginLeft).toBe('12px')
    expect(margins(tools).length).toBeGreaterThan(2)
    expect(margins(plain)).toHaveLength(2)
    expect(margins(direct)).toHaveLength(2)
    for (const wrapper of [tools, plain, direct]) {
      expect(margins(wrapper).every((margin) => !Number.parseFloat(margin))).toBe(true)
      wrapper.unmount()
    }
    outside.unmount()
    sheet.remove()
  })
})

describe('Element Plus read-only form', () => {
  interface Cabinet {
    code: string
    status: string
    address: string
    slots: number
    remark: string
  }
  const cabinets = defineSchema<Cabinet>([
    { prop: 'code', label: 'Code', rules: [{ required: true }] },
    {
      prop: 'status',
      label: 'Status',
      valueType: 'select',
      options: [
        { label: 'Running', value: '0', tone: 'success' },
        { label: 'Stopped', value: '1', tone: 'danger' }
      ]
    },
    { prop: 'address', label: 'Address' },
    { prop: 'remark', label: 'Remark', detail: { span: 2 } },
    { prop: 'slots', label: 'Slots', valueType: 'number', detail: { format: (n) => `${n} slots` } }
  ])
  const mountForm = (
    props: Record<string, unknown> = {},
    slots: Record<string, (scope: any) => unknown> = {}
  ) =>
    mount(
      defineComponent({
        setup() {
          const form = useForm({
            // As the view dialog of HsCrudPage does.
            schema: viewSchema(cabinets, 'detail') as FieldSchema<any>[],
            initialValues: { code: 'VC1', status: '1', address: 'Main St', slots: 40, remark: '' }
          })
          return () => h(HsProForm, { form, columns: 2, readonly: true, ...props }, slots)
        }
      }),
      { global: { plugins: [createHotshoe({ adapter: elementPlusAdapter() })] } }
    )
  const rows = (wrapper: VueWrapper) =>
    wrapper
      .findAll('tr')
      .map((row) =>
        row.findAll('td, th').map((cell) => [cell.text(), Number(cell.attributes('colspan') ?? 1)])
      )

  it('puts labels and values in cells of their own, and wide fields on rows of their own', () => {
    const wrapper = mountForm()

    expect(wrapper.find('form').exists()).toBe(false)
    expect(rows(wrapper)).toEqual([
      [
        ['Code', 1],
        ['VC1', 1],
        ['Status', 1],
        ['Stopped', 1]
      ],
      // Element Plus alone would put the remark here, squeezed into half a row.
      [
        ['Address', 1],
        ['Main St', 3]
      ],
      [
        ['Remark', 1],
        ['-', 3]
      ],
      [
        ['Slots', 1],
        ['40 slots', 3]
      ]
    ])
    expect(wrapper.find('[data-prop="code"]').text()).toBe('VC1')
  })

  it('shows options with a colour as tags', () => {
    const wrapper = mountForm()
    expect(wrapper.findAll('.el-tag').map((tag) => tag.text())).toEqual(['Stopped'])
    expect(wrapper.find('[data-prop="status"] .el-tag--danger').exists()).toBe(true)
  })

  it('keeps the field slots, the actions and the label settings', async () => {
    const wrapper = mountForm(
      { labelWidth: 120 },
      { 'field-code': ({ value }) => `#${value}`, actions: () => 'Close' }
    )
    expect(wrapper.find('[data-prop="code"]').text()).toBe('#VC1')
    expect(wrapper.text()).toContain('Close')
    const label = wrapper.find('.el-descriptions__label').element as HTMLElement
    expect(label.style.width).toBe('120px')

    const stacked = mountForm({ labelPosition: 'top' })
    expect(rows(stacked)[0]).toEqual([
      ['Code', 1],
      ['Status', 1]
    ])
  })
})

describe('Element Plus theme', () => {
  it('applies configured tokens to the document root and restores them on unmount', () => {
    const root = document.documentElement
    const mountWith = (theme?: { colorPrimary: string }) =>
      mount(HsProvider, {
        slots: { default: () => 'x' },
        global: { plugins: [createHotshoe({ adapter: elementPlusAdapter(), theme })] }
      })

    const plain = mountWith()
    expect(root.style.getPropertyValue('--el-color-primary')).toBe('')
    plain.unmount()

    const themed = mountWith({ colorPrimary: '#409eff' })
    expect(root.style.getPropertyValue('--el-color-primary')).toBe('#409eff')
    expect(root.style.getPropertyValue('--el-color-primary-light-3')).toBe('#79bbff')
    expect(root.style.getPropertyValue('--hs-color-primary')).toBe('#409eff')
    themed.unmount()
    expect(root.style.getPropertyValue('--el-color-primary')).toBe('')
  })
})

describe('HsPagination', () => {
  const mountPager = (props = {}) => {
    const request = vi.fn(async ({ pageNum }: { pageNum: number }) => ({
      rows: [{ id: pageNum, name: `Row ${pageNum}` }],
      total: 42
    }))
    const wrapper = mount(
      defineComponent({
        setup() {
          const table = useTable({ request: request as never, pageSize: 12 })
          return () => [
            h('p', table.list.map((row) => String(row.name)).join()),
            h(HsPagination, { table, ...props })
          ]
        }
      }),
      {
        attachTo: document.body,
        global: {
          plugins: [createHotshoe({ adapter: elementPlusAdapter(), locale: { locale: 'zh-CN' } })]
        }
      }
    )
    return { wrapper, request }
  }

  it('turns the pages of a table shown as something else', async () => {
    const { wrapper, request } = mountPager({ pageSizes: [12, 24] })
    await flush()
    expect(wrapper.find('.el-pagination__total').text()).toBe('共 42 条')
    expect(wrapper.find('.el-pagination__sizes input').attributes('aria-label')).toBe('每页条数')

    await wrapper.findAll('.el-pager .number')[1].trigger('click')
    await flush()
    expect(request).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNum: 2, pageSize: 12 }),
      expect.anything()
    )
    expect(wrapper.find('p').text()).toBe('Row 2')
    wrapper.unmount()
  })

  it('leaves out the page-size picker without sizes', async () => {
    const { wrapper } = mountPager({ pageSizes: [] })
    await flush()
    expect(wrapper.find('.el-pagination__sizes').exists()).toBe(false)
    expect(wrapper.find('.el-pagination__jump').exists()).toBe(true)
    wrapper.unmount()
  })
})

describe('HsDictTag', () => {
  const mountTag = (props: { type: string; value?: unknown }, loader = vi.fn()) =>
    mount(HsDictTag, {
      props,
      global: { plugins: [createHotshoe({ adapter: elementPlusAdapter(), dict: loader })] }
    })

  it('shows the label and colour of a value, like a table', async () => {
    const loader = vi.fn(async (type: string) =>
      type === 'status'
        ? [
            { label: '正常', value: '0', tone: 'success' as const },
            { label: '停用', value: '1', tone: 'danger' as const }
          ]
        : [{ label: '夜班', value: '0' }]
    )
    const wrapper = mountTag({ type: 'status', value: '1' }, loader)
    await flush()
    expect(wrapper.find('.el-tag--danger').text()).toBe('停用')

    await wrapper.setProps({ value: ['0', '1'] })
    expect(wrapper.findAll('.el-tag').map((tag) => tag.text())).toEqual(['正常', '停用'])
    await wrapper.setProps({ value: '9' })
    expect(wrapper.text()).toBe('9')
    await wrapper.setProps({ value: undefined })
    expect(wrapper.text()).toBe('-')

    await wrapper.setProps({ type: 'shift', value: '0' })
    await flush()
    expect(wrapper.text()).toBe('夜班')
    expect(wrapper.find('.el-tag').exists()).toBe(false)
    expect(loader).toHaveBeenCalledTimes(2)
  })

  it('shows the value itself when its dictionary fails to load', async () => {
    const wrapper = mountTag(
      { type: 'status', value: '1' },
      vi.fn(async () => Promise.reject(new Error('offline')))
    )
    await flush()
    expect(wrapper.text()).toBe('1')
  })
})
