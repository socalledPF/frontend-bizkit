import { describe, expect, it, vi } from 'vitest'
import type { FieldRule } from '@hotshoe/shared'
import {
  buildPayload,
  cloneValue,
  createModel,
  createTranslator,
  defineSchema,
  displayText,
  findOption,
  findOptionPath,
  flattenOptions,
  formatDisplay,
  isEmptyValue,
  isEqualValue,
  isFieldDisabled,
  isFieldVisible,
  isRequired,
  validateRows,
  validateValue,
  viewSchema
} from './index'

interface User {
  id?: number
  name: string
  status: string
  enabled: boolean
  tags: string[]
  createdAt: [string, string]
}

const schema = defineSchema<User>([
  {
    prop: 'name',
    label: '姓名',
    defaultValue: '',
    rules: [{ required: true }],
    query: { placeholder: '模糊搜索' },
    table: { width: 120 }
  },
  {
    prop: 'status',
    label: '状态',
    valueType: 'select',
    defaultValue: '0',
    options: [
      { label: '正常', value: '0', tone: 'success' },
      { label: '停用', value: '1', tone: 'danger' }
    ],
    query: true,
    fieldProps: { clearable: true },
    form: { fieldProps: { filterable: true }, order: -1 }
  },
  {
    prop: 'enabled',
    label: '启用',
    valueType: 'switch',
    defaultValue: true,
    disabled: (model) => model.name === '',
    detail: false
  },
  {
    prop: 'tags',
    label: '标签',
    defaultValue: ['a'],
    visible: (model) => model.enabled,
    table: false
  },
  {
    prop: 'createdAt',
    label: '创建时间',
    valueType: 'dateRange',
    form: false,
    query: { order: 10 },
    transform: (value) => {
      const [start, end] = (value as string[] | undefined) ?? []
      return { beginTime: start, endTime: end }
    }
  }
])

const t = createTranslator()

describe('values', () => {
  it('deep-clones plain data and keeps class instances by reference', () => {
    class Box {}
    const box = new Box()
    const date = new Date(0)
    const source = { list: [{ date }], box }
    const copy = cloneValue(source)

    expect(copy).toEqual(source)
    expect(copy.list).not.toBe(source.list)
    expect(copy.list[0].date).not.toBe(date)
    expect(copy.box).toBe(box)
  })

  it('compares plain data structurally', () => {
    expect(isEqualValue({ a: [1, { b: new Date(0) }] }, { a: [1, { b: new Date(0) }] })).toBe(true)
    expect(isEqualValue({ a: 1 }, { a: 1, b: undefined })).toBe(false)
    expect(isEqualValue([1, 2], [1, 3])).toBe(false)
    expect(isEqualValue(new Date(0), new Date(1))).toBe(false)
    expect(isEqualValue(NaN, NaN)).toBe(true)
  })

  it('treats nullish, empty strings and empty arrays as empty', () => {
    expect([undefined, null, '', []].every(isEmptyValue)).toBe(true)
    expect([0, false, ' ', [0]].some(isEmptyValue)).toBe(false)
  })
})

describe('createModel', () => {
  it('keeps keys outside the schema and fills missing defaults with clones', () => {
    const model = createModel(schema, { id: 7, name: 'Ada' })

    expect(model).toEqual({
      id: 7,
      name: 'Ada',
      status: '0',
      enabled: true,
      tags: ['a'],
      createdAt: undefined
    })
    expect(model.tags).not.toBe(schema[3].defaultValue)
  })

  it('keeps explicit undefined from the source', () => {
    expect(createModel(schema, { enabled: undefined }).enabled).toBeUndefined()
  })

  it('reads parsed fields from a record, the inverse of transform', () => {
    const fields = defineSchema<{ photo: unknown; period: unknown }>([
      {
        prop: 'photo',
        label: 'Photo',
        defaultValue: [],
        parse: (record) => (record.photo ? [{ name: 'photo', url: record.photo }] : [])
      },
      {
        prop: 'period',
        label: 'Period',
        parse: (record) => (record.begin ? [record.begin, record.end] : undefined)
      }
    ])

    expect(
      createModel(fields, { photo: '/a.png', begin: '2026-01-01', end: '2026-01-31' } as never)
    ).toMatchObject({
      photo: [{ name: 'photo', url: '/a.png' }],
      period: ['2026-01-01', '2026-01-31']
    })
    // Undefined keeps the record's own value; a new model gets defaults without parsing.
    expect(createModel(fields, { period: 'raw' } as never).period).toBe('raw')
    expect(createModel(fields)).toEqual({ photo: [], period: undefined })
  })
})

describe('viewSchema', () => {
  it('makes queries opt-in and strips form-only settings from them', () => {
    const query = viewSchema(schema, 'query')

    expect(query.map((field) => field.prop)).toEqual(['name', 'status', 'createdAt'])
    expect(query[0]).toMatchObject({ placeholder: '模糊搜索' })
    expect(query[0]).not.toHaveProperty('rules')
    expect(query[1]).not.toHaveProperty('defaultValue')
  })

  it('includes fields by default elsewhere, merges facets and sorts by order', () => {
    const form = viewSchema(schema, 'form')
    const table = viewSchema(schema, 'table')

    expect(form.map((field) => field.prop)).toEqual(['status', 'name', 'enabled', 'tags'])
    expect(form[0].fieldProps).toEqual({ clearable: true, filterable: true })
    expect(form[0]).not.toHaveProperty('form')
    expect(table.map((field) => field.prop)).toEqual(['name', 'status', 'enabled', 'createdAt'])
    expect(table[0]).toMatchObject({ width: 120 })
    expect(viewSchema(schema, 'detail').map((field) => field.prop)).not.toContain('enabled')
  })

  it('searches an editable date as a range without changing what the form saves', () => {
    const fields = defineSchema<{ validUntil?: unknown }>([
      {
        prop: 'validUntil',
        label: '合同结束日期',
        valueType: 'date',
        query: {
          valueType: 'dateRange',
          transform: (value) => ({ range: value })
        }
      }
    ])

    expect(buildPayload(viewSchema(fields, 'form'), { validUntil: '2031-03-31' })).toEqual({
      validUntil: '2031-03-31'
    })
    expect(
      buildPayload(viewSchema(fields, 'query'), { validUntil: ['2031-03-01', '2031-03-31'] })
    ).toEqual({ range: ['2031-03-01', '2031-03-31'] })
  })

  it('derives lists from the table facet, then applies the list facet', () => {
    const listed = defineSchema<User>([
      { prop: 'name', label: '姓名', table: { width: 120, format: () => 'T' } },
      { prop: 'status', label: '状态', table: false },
      { prop: 'enabled', label: '启用', table: false, list: true },
      { prop: 'tags', label: '标签', list: false },
      { prop: 'createdAt', label: '创建', list: { format: 'datetime', order: -1 } }
    ])
    const list = viewSchema(listed, 'list')

    expect(list.map((field) => field.prop)).toEqual(['createdAt', 'name', 'enabled'])
    expect(list[0]).toMatchObject({ format: 'datetime' })
    expect(list[1]).toMatchObject({ width: 120 })
    expect(list[1]).not.toHaveProperty('table')
  })
})

describe('field flags', () => {
  it('resolves static and model-driven flags with defaults', () => {
    const model = createModel(schema)

    expect(isFieldVisible(schema[3], model)).toBe(true)
    expect(isFieldVisible(schema[3], { ...model, enabled: false })).toBe(false)
    expect(isFieldDisabled(schema[0], model)).toBe(false)
    expect(isFieldDisabled(schema[2], model)).toBe(true)
    expect(isFieldDisabled(schema[2], { ...model, name: 'Ada' })).toBe(false)
  })
})

describe('buildPayload', () => {
  it('drops hidden fields, applies transforms and keeps non-schema keys', () => {
    const model = createModel(schema, {
      id: 1,
      name: 'Ada',
      enabled: false,
      createdAt: ['2026-01-01', '2026-01-31'] as [string, string]
    })

    expect(buildPayload(schema, model)).toEqual({
      id: 1,
      name: 'Ada',
      status: '0',
      enabled: false,
      beginTime: '2026-01-01',
      endTime: '2026-01-31'
    })
  })

  it('merges the objects that several transforms write into', () => {
    const range = (begin: string, end: string) => (value: unknown) => {
      const [start, finish] = value as [string, string]
      return { params: { [begin]: start, [end]: finish } }
    }
    const fields = defineSchema<{ createTime: string[]; loginDate: string[] }>([
      {
        prop: 'createTime',
        label: '创建时间',
        transform: range('beginCreateTime', 'endCreateTime')
      },
      { prop: 'loginDate', label: '登录时间', transform: range('beginLoginDate', 'endLoginDate') }
    ])

    expect(
      buildPayload(fields, {
        createTime: ['2026-01-01', '2026-01-31'],
        loginDate: ['2026-02-01', '2026-02-28']
      })
    ).toEqual({
      params: {
        beginCreateTime: '2026-01-01',
        endCreateTime: '2026-01-31',
        beginLoginDate: '2026-02-01',
        endLoginDate: '2026-02-28'
      }
    })
  })

  it('replaces an object of the model by what a transform writes in its place', () => {
    const fields = defineSchema<{ region: string; address?: Record<string, string> }>([
      {
        prop: 'region',
        label: '地区',
        transform: (value) => ({ address: { province: String(value) } })
      }
    ])

    // The old city belongs to the old province.
    expect(buildPayload(fields, { region: 'C', address: { province: 'A', city: 'B' } })).toEqual({
      address: { province: 'C' }
    })
  })

  it('accepts a transform that returns nothing', () => {
    const fields = defineSchema<{ name: string; period: string[] | null }>([
      { prop: 'name', label: '名称' },
      { prop: 'period', label: '周期', transform: () => undefined as never }
    ])

    expect(buildPayload(fields, { name: 'Ada', period: null })).toEqual({ name: 'Ada' })
  })

  it('omits empty values on request', () => {
    const model = createModel(schema, { name: '', tags: [] })

    expect(buildPayload(schema, model, { omitEmpty: true })).toEqual({
      status: '0',
      enabled: true
    })
  })
})

describe('translator', () => {
  it('interpolates, falls back and accepts overrides and new languages', () => {
    const en = createTranslator({ locale: 'en-US' })
    const custom = createTranslator({
      locale: 'ja-JP',
      messages: { 'ja-JP': { 'common.confirm': 'はい' }, 'zh-CN': { 'common.cancel': '算了' } }
    })

    expect(t('table.total', { total: 3 })).toBe('共 3 条')
    expect(t('validation.minLength', { label: '名' })).toBe('名长度不能少于 {min} 个字符')
    expect(en('common.inputPlaceholder', { label: 'name' })).toBe('Enter name')
    expect(custom('common.confirm')).toBe('はい')
    expect(custom('common.cancel')).toBe('算了')
    expect(custom.locale).toBe('ja-JP')
  })
})

describe('validateValue', () => {
  const run = (rules: FieldRule<User>[], value: unknown, model = {} as User) =>
    validateValue(rules, value, { label: '字段', model, t })

  it('checks required, bounds per value kind, patterns and formats', async () => {
    expect(isRequired([{ min: 1 }, { required: true }])).toBe(true)
    expect(isRequired(undefined)).toBe(false)
    expect(await run([{ required: true }], '')).toBe('字段不能为空')
    expect(await run([{ required: true }], [])).toBe('字段不能为空')
    expect(await run([{ required: true }], 0)).toBeUndefined()
    expect(await run([{ min: 2 }], 'a')).toBe('字段长度不能少于 2 个字符')
    expect(await run([{ max: 2 }], 'abc')).toBe('字段长度不能超过 2 个字符')
    expect(await run([{ min: 18 }], 17)).toBe('字段不能小于 18')
    expect(await run([{ max: 60 }], 61)).toBe('字段不能大于 60')
    expect(await run([{ min: 2 }], ['a'])).toBe('字段至少选择 2 项')
    expect(await run([{ max: 1 }], ['a', 'b'])).toBe('字段最多选择 1 项')
    expect(await run([{ pattern: /^\d+$/g }], '12')).toBeUndefined()
    expect(await run([{ pattern: /^\d+$/g }], '12')).toBeUndefined()
    expect(await run([{ pattern: /^\d+$/ }], '1a')).toBe('字段格式不正确')
    expect(await run([{ format: 'email' }], 'a@b')).toBe('请输入正确的邮箱地址')
    expect(await run([{ format: 'mobile' }], '13800138000')).toBeUndefined()
    expect(await run([{ format: 'url' }], 'ftp://x')).toBe('请输入正确的网址')
  })

  it('skips non-required checks on empty values and honours custom messages', async () => {
    expect(await run([{ min: 3, format: 'email' }], '')).toBeUndefined()
    expect(await run([{ required: true, message: '必填' }], null)).toBe('必填')
  })

  it('runs sync and async validators with the model, stopping at the first failure', async () => {
    const later = vi.fn()
    const model = { name: 'x' } as User

    expect(await run([{ validator: (_value, m) => m.name === 'x' }], 'v', model)).toBeUndefined()
    expect(await run([{ validator: () => false }, { validator: later }], 'v')).toBe(
      '字段校验未通过'
    )
    expect(await run([{ validator: async () => '已存在' }], 'v')).toBe('已存在')
    expect(later).not.toHaveBeenCalled()
  })
})

describe('display', () => {
  const options = schema[1].options as never

  it('maps option values to labels and tones', () => {
    expect(formatDisplay('1', { t, options })).toEqual([{ text: '停用', tone: 'danger' }])
    expect(formatDisplay(['0', '9'], { t, options })).toEqual([
      { text: '正常', tone: 'success' },
      { text: '9' }
    ])
  })

  it('formats money, percent, datetime, ranges, booleans and custom formats', () => {
    expect(displayText(1234.5, { t, format: 'money' })).toBe('1,234.50')
    expect(displayText(0.125, { t, format: 'percent' })).toBe('12.50%')
    expect(displayText(new Date(2026, 0, 2, 3, 4, 5), { t })).toBe('2026-01-02 03:04:05')
    expect(displayText('2026-01-02T03:04:05', { t, format: 'datetime' })).toBe(
      '2026-01-02 03:04:05'
    )
    expect(displayText(['2026-01-01', '2026-01-31'], { t, valueType: 'dateRange' })).toBe(
      '2026-01-01 ~ 2026-01-31'
    )
    expect(displayText(true, { t })).toBe('是')
    expect(displayText(false, { t: createTranslator({ locale: 'en-US' }) })).toBe('No')
    expect(
      displayText(2, { t, format: (value, row) => `${value}/${row.max}`, row: { max: 5 } })
    ).toBe('2/5')
  })

  it('renders empty values with the empty text', () => {
    expect(displayText(undefined, { t })).toBe('-')
    expect(displayText([], { t, emptyText: '--' })).toBe('--')
    expect(formatDisplay('', { t })).toEqual([])
  })

  it('masks passwords, joins datetime ranges and spells cascader paths', () => {
    expect(displayText('secret', { t, valueType: 'password' })).toBe('••••••')
    expect(displayText('', { t, valueType: 'password' })).toBe('-')
    expect(
      displayText(['2026-01-01 08:00:00', '2026-01-31 18:00:00'], { t, valueType: 'datetimeRange' })
    ).toBe('2026-01-01 08:00:00 ~ 2026-01-31 18:00:00')
    expect(displayText(['44', '4403', '9'], { t, valueType: 'cascader', options: regions })).toBe(
      '广东省 / 深圳市 / 9'
    )
  })

  it('finds labels of nested options for trees and multiple values', () => {
    expect(formatDisplay('4403', { t, valueType: 'treeSelect', options: regions })).toEqual([
      { text: '深圳市', tone: undefined }
    ])
    expect(displayText(['44', '4403'], { t, valueType: 'multiSelect', options: regions })).toBe(
      '广东省, 深圳市'
    )
  })
})

const regions = [
  {
    label: '广东省',
    value: '44',
    children: [{ label: '深圳市', value: '4403', children: [{ label: '南山区', value: '440305' }] }]
  },
  { label: '浙江省', value: '33' }
]

describe('option trees', () => {
  it('flattens a tree parents first, with depth and path', () => {
    expect(
      flattenOptions(regions).map(({ option, depth, path }) => [
        option.value,
        depth,
        path.map((node) => node.value).join('/')
      ])
    ).toEqual([
      ['44', 0, '44'],
      ['4403', 1, '44/4403'],
      ['440305', 2, '44/4403/440305'],
      ['33', 0, '33']
    ])
  })

  it('finds a node and its path anywhere in the tree', () => {
    expect(findOption(regions, '440305')?.label).toBe('南山区')
    expect(findOption(regions, 'x')).toBeUndefined()
    expect(findOptionPath(regions, '440305').map((option) => option.value)).toEqual([
      '44',
      '4403',
      '440305'
    ])
    expect(findOptionPath(regions, 'x')).toEqual([])
  })
})

describe('sub tables', () => {
  const columns = defineSchema<{ name: string; qty: number; note?: string; at?: string }>([
    { prop: 'name', label: '名称', rules: [{ required: true }] },
    { prop: 'qty', label: '数量', defaultValue: 1, rules: [{ min: 1 }] },
    {
      prop: 'note',
      label: '备注',
      rules: [{ required: true }],
      visible: (row) => row.qty > 10
    },
    {
      prop: 'at',
      label: '时间',
      parse: (row) => (row.time ? String(row.time) : undefined),
      transform: (value) => ({ time: value })
    }
  ])
  const order = [{ prop: 'items' as const, label: '明细', columns }]

  it('validates every visible cell with its row as the model', async () => {
    const errors = await validateRows(
      viewSchema(columns, 'form'),
      [
        { name: '', qty: 0 },
        { name: 'A', qty: 20 },
        { name: 'B', qty: 2 }
      ],
      t
    )

    expect(errors).toEqual({
      '0.name': '名称不能为空',
      '0.qty': '数量不能小于 1',
      '1.note': '备注不能为空'
    })
  })

  it('counts rows against min and max', async () => {
    const context = { label: '明细', model: {}, t, valueType: 'subTable' as const }
    expect(await validateValue([{ min: 2 }], [{}], context)).toBe('明细至少需要 2 行')
    expect(await validateValue([{ max: 1 }], [{}, {}], context)).toBe('明细最多 1 行')
  })

  it('fills row defaults and parses rows of a record, and transforms them back', () => {
    const model = createModel(order, { items: [{ name: 'A', time: '09:00' }] })
    expect(model.items).toEqual([{ name: 'A', time: '09:00', qty: 1, at: '09:00' }])

    expect(buildPayload(order, { items: [{ name: 'A', qty: 2, at: '10:00' }] })).toEqual({
      items: [{ name: 'A', qty: 2, time: '10:00' }]
    })
    // A hidden cell is left out of its row.
    expect(buildPayload(order, { items: [{ name: 'A', qty: 2, note: 'x' }] }).items).toEqual([
      { name: 'A', qty: 2, time: undefined }
    ])
  })

  it('reads rows that are not objects as empty ones', async () => {
    const rows = [null, { name: 'A', qty: 1 }] as never[]

    expect(createModel(order, { items: rows }).items).toEqual([{ qty: 1 }, { name: 'A', qty: 1 }])
    expect(buildPayload(order, { items: rows }).items).toEqual([{}, { name: 'A', qty: 1 }])
    expect(await validateRows(viewSchema(columns, 'form'), rows, t)).toEqual({
      '0.name': '名称不能为空'
    })
  })

  it('reads as a row count', () => {
    expect(displayText([{}, {}], { t, valueType: 'subTable' })).toBe('2 行')
  })
})
