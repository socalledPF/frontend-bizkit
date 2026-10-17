import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineSchema } from '@bizkit/core'
import { BizProTable, BizProvider, createBizKit, useTable } from '@bizkit/vue'
import { elementPlusAdapter } from '../index'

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
          h(BizProvider, null, {
            default: () => h(BizProTable, { table, schema, selection: true, onSelectionChange })
          })
      }
    }),
    {
      attachTo: document.body,
      global: { plugins: [createBizKit({ adapter: elementPlusAdapter(), locale: { locale } })] }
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

describe('Element Plus theme', () => {
  it('applies configured tokens to the document root and restores them on unmount', () => {
    const root = document.documentElement
    const mountWith = (theme?: { colorPrimary: string }) =>
      mount(BizProvider, {
        slots: { default: () => 'x' },
        global: { plugins: [createBizKit({ adapter: elementPlusAdapter(), theme })] }
      })

    const plain = mountWith()
    expect(root.style.getPropertyValue('--el-color-primary')).toBe('')
    plain.unmount()

    const themed = mountWith({ colorPrimary: '#409eff' })
    expect(root.style.getPropertyValue('--el-color-primary')).toBe('#409eff')
    expect(root.style.getPropertyValue('--el-color-primary-light-3')).toBe('#79bbff')
    expect(root.style.getPropertyValue('--bk-color-primary')).toBe('#409eff')
    themed.unmount()
    expect(root.style.getPropertyValue('--el-color-primary')).toBe('')
  })
})
