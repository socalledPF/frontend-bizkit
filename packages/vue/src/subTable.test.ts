import { defineComponent, h, nextTick, reactive } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import type { Recordable } from '@bizkit/shared'
import { defineSchema } from '@bizkit/core'
import {
  createBizKit,
  defineAdapter,
  fieldBindings,
  useForm,
  useSubTable,
  type FormController
} from './index'

const kit = () =>
  createBizKit({
    adapter: defineAdapter({
      name: 'stub',
      contract: 7,
      platform: 'pc',
      fields: {},
      feedback: { message: vi.fn(), confirm: vi.fn(async () => true) }
    }),
    locale: { locale: 'en-US' },
    dict: async () => [
      { label: 'Box', value: 'box' },
      { label: 'Piece', value: 'pc' }
    ]
  })

interface Item {
  name: string
  qty: number
  unit?: string
  gift?: boolean
  note?: string
}

const columns = defineSchema<Item>([
  { prop: 'name', label: 'Item', rules: [{ required: true }] },
  {
    prop: 'qty',
    label: 'Qty',
    valueType: 'number',
    defaultValue: 1,
    detail: { format: (v) => `x${String(v)}` }
  },
  { prop: 'unit', label: 'Unit', valueType: 'select', dict: 'unit' },
  { prop: 'gift', label: 'Gift', valueType: 'switch', disabled: (row) => row.qty > 5 },
  { prop: 'note', label: 'Note', visible: (row) => Boolean(row.gift), table: { width: 200 } }
])

const flush = () => new Promise((resolve) => setTimeout(resolve))

function setup(props: Recordable) {
  const state = reactive({
    modelValue: undefined as unknown,
    columns,
    errors: {},
    fieldProps: {},
    disabled: false,
    readonly: false,
    ...props
  })
  const emitted: Recordable[][] = []
  let table!: ReturnType<typeof useSubTable>
  mount(
    defineComponent({
      setup() {
        table = useSubTable(state, (rows) => {
          emitted.push(rows)
          state.modelValue = rows
        })
        return () => h('div')
      }
    }),
    { global: { plugins: [kit()] } }
  )
  return { state, table, emitted }
}

describe('useSubTable', () => {
  it('resolves columns and cells: labels, options, per-row flags and errors', async () => {
    const { table } = setup({
      modelValue: [{ name: 'Tea', qty: 9, gift: true }],
      errors: { '0.name': 'Item is required' }
    })
    table.cells(table.rows.value[0], 0)
    await flush()

    expect(table.columns.value.map((column) => [column.prop, column.required])).toEqual([
      ['name', true],
      ['qty', false],
      ['unit', false],
      ['gift', false],
      ['note', false]
    ])
    expect(table.columns.value[4].width).toBe(200)
    const [name, , unit, gift, note] = table.cells(table.rows.value[0], 0)
    expect(name).toMatchObject({
      label: 'Item (row 1)',
      placeholder: 'Enter Item',
      error: 'Item is required'
    })
    expect(unit.bindings).toMatchObject({
      placeholder: 'Select Unit',
      options: [
        { label: 'Box', value: 'box' },
        { label: 'Piece', value: 'pc' }
      ]
    })
    expect(gift.disabled).toBe(true)
    expect(note.hidden).toBe(false)
    expect(table.labels.row(0)).toBe('Row 1')
  })

  it('shows the detail facet when readonly', () => {
    const { table } = setup({ modelValue: [{ name: 'Tea', qty: 3 }], readonly: true })

    const cells = table.cells(table.rows.value[0], 0)
    expect(cells[1].display).toEqual([{ text: 'x3' }])
    expect(cells[4].hidden).toBe(true)
    expect(table.editable.value).toBe(false)
  })

  it('keeps row keys through edits and renews them for a new value', async () => {
    const { table, state, emitted } = setup({ modelValue: [{ name: 'A' }, { name: 'B' }] })
    const [first, second] = table.keys.value

    table.update(1, 'name', 'C')
    expect(emitted.at(-1)).toEqual([{ name: 'A' }, { name: 'C' }])
    table.remove(0)
    await nextTick()
    expect(table.keys.value).toEqual([second])

    state.modelValue = [{ name: 'X' }, { name: 'Y' }, { name: 'Z' }]
    await nextTick()
    expect(table.keys.value).toHaveLength(3)
    expect(table.keys.value).not.toContain(first)
  })

  it('adds rows up to maxRows and removes them down to minRows', () => {
    const { table, emitted } = setup({
      modelValue: [{ name: 'A' }],
      fieldProps: { minRows: 1, maxRows: 2, size: 'small' }
    })

    expect(table.passthrough.value).toEqual({ size: 'small' })
    table.remove(0)
    expect(emitted).toHaveLength(0)
    table.add()
    table.add()
    expect(emitted).toHaveLength(1)
    expect(emitted[0][1]).toMatchObject({ qty: 1 })
    expect(table.canAdd.value).toBe(false)
  })

  it('treats anything but an array as no rows', () => {
    const { table } = setup({ modelValue: 'nope', disabled: true })

    expect(table.rows.value).toEqual([])
    expect(table.canAdd.value).toBe(false)
    table.add()
  })
})

describe('sub tables in useForm', () => {
  interface Order {
    customer: string
    items: Item[]
  }

  function form(initialValues: Partial<Order>, visible = true) {
    let controller!: FormController<Order>
    mount(
      defineComponent({
        setup() {
          controller = useForm<Order>({
            schema: defineSchema<Order>([
              { prop: 'customer', label: 'Customer' },
              {
                prop: 'items',
                label: 'Items',
                valueType: 'subTable',
                columns,
                visible: () => visible,
                rules: [{ max: 2 }]
              }
            ]),
            initialValues
          })
          return () => h('div')
        }
      }),
      { global: { plugins: [kit()] } }
    )
    return controller
  }

  it('keeps cell errors under the field and hands them to the control', async () => {
    const order = form({
      items: [
        { name: '', qty: 1 },
        { name: 'B', qty: 1 }
      ]
    })
    expect(await order.validate()).toBe(false)

    expect(order.errors).toEqual({ 'items.0.name': 'Item is required' })
    const items = order.fields.find((field) => field.prop === 'items')!
    expect(items).toMatchObject({ span: 24, columns, cellErrors: { '0.name': 'Item is required' } })
    expect(fieldBindings(order, items)).toMatchObject({
      columns,
      errors: { '0.name': 'Item is required' }
    })

    order.setValue('items', [
      { name: 'A', qty: 1 },
      { name: 'B', qty: 1 },
      { name: 'C', qty: 1 }
    ])
    await flush()
    expect(order.errors).toEqual({ items: 'Items allows at most 2 rows' })

    order.clearErrors('items')
    expect(order.errors).toEqual({})
  })

  it('drops the errors of a sub table that is hidden', async () => {
    const order = form({ items: [{ name: '', qty: 1 }] }, false)

    expect(await order.validate()).toBe(true)
    expect(order.errors).toEqual({})
  })
})
