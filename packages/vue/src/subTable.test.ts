import { defineComponent, h, nextTick, reactive } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import type { Recordable } from '@hotshoe/shared'
import { defineSchema } from '@hotshoe/core'
import {
  createHotshoe,
  defineAdapter,
  fieldBindings,
  useForm,
  useSubTable,
  type FormController
} from './index'

const kit = () =>
  createHotshoe({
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

  it('binds remote columns to their row and loads detail-only options when read-only', async () => {
    const search = vi.fn(async () => [{ label: 'Tea', value: 't' }])
    const remoteColumns = defineSchema<{ sku: string; status: string; region: string }>([
      { prop: 'region', label: 'Region' },
      { prop: 'sku', label: 'SKU', valueType: 'remoteSelect', remote: { search } },
      { prop: 'status', label: 'Status', valueType: 'select', dict: 'unit', form: false }
    ])
    const editing = setup({ columns: remoteColumns, modelValue: [{ region: 'east' }] })
    const [, sku] = editing.table.cells(editing.table.rows.value[0], 0)
    await sku.bindings.remote!.search('te', { signal: new AbortController().signal })
    expect(search).toHaveBeenCalledWith(
      'te',
      expect.objectContaining({ model: { region: 'east' } })
    )
    // The same object for the same cell, so its control keeps its state.
    expect(editing.table.cells(editing.table.rows.value[0], 0)[1].bindings.remote).toBe(
      sku.bindings.remote
    )

    const viewing = setup({
      columns: remoteColumns,
      modelValue: [{ status: 'box' }],
      readonly: true
    })
    viewing.table.cells(viewing.table.rows.value[0], 0)
    await flush()
    const status = viewing.table
      .cells(viewing.table.rows.value[0], 0)
      .find((cell) => cell.prop === 'status')
    expect(status!.display).toEqual([{ text: 'Box', tone: undefined }])
  })

  it('reads entries that are not objects as empty rows', () => {
    const { table } = setup({ modelValue: [null, { name: 'A', qty: 2 }] })

    expect(table.rows.value).toEqual([{}, { name: 'A', qty: 2 }])
    expect(table.cells(table.rows.value[0], 0)[0].modelValue).toBeUndefined()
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

  it('revalidates only the rows an edit changed, and every row on validate()', async () => {
    const validator = vi.fn(() => true)
    const checked = defineSchema<Item>([{ prop: 'name', label: 'Item', rules: [{ validator }] }])
    let order!: FormController<{ items: Item[] }>
    mount(
      defineComponent({
        setup() {
          order = useForm({
            schema: defineSchema<{ items: Item[] }>([
              { prop: 'items', label: 'Items', valueType: 'subTable', columns: checked }
            ]),
            initialValues: {
              items: [
                { name: 'A', qty: 1 },
                { name: 'B', qty: 1 },
                { name: 'C', qty: 1 }
              ]
            }
          })
          return () => h('div')
        }
      }),
      { global: { plugins: [kit()] } }
    )
    await order.validate()
    expect(validator).toHaveBeenCalledTimes(3)

    const rows = order.model.items
    order.setValue(
      'items',
      rows.map((row, index) => (index === 1 ? { ...row, name: 'B2' } : row))
    )
    await flush()
    expect(validator).toHaveBeenCalledTimes(4)
    expect(validator).toHaveBeenLastCalledWith('B2', expect.objectContaining({ name: 'B2' }))

    await order.validate()
    expect(validator).toHaveBeenCalledTimes(7)
  })

  it('keeps null rows from breaking the form and its payload', async () => {
    const order = form({ items: [null as unknown as Item, { name: 'B', qty: 1 }] })

    expect(order.model.items[0]).toMatchObject({ qty: 1 })
    expect(await order.validate()).toBe(false)
    expect(order.errors).toEqual({ 'items.0.name': 'Item is required' })
  })

  it('drops the errors of a sub table that is hidden', async () => {
    const order = form({ items: [{ name: '', qty: 1 }] }, false)

    expect(await order.validate()).toBe(true)
    expect(order.errors).toEqual({})
  })
})
