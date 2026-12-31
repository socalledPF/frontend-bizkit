import { defineComponent, h, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FieldSchema } from '@hotshoe/shared'
import { defineSchema } from '@hotshoe/core'
import { createHotshoe, defineAdapter, useForm, type Hotshoe, type UseFormOptions } from './index'

interface User {
  id?: number
  name: string
  role: string
  province: string
  city: string
  remark: string
  period: [string, string] | undefined
}

const kit = (options: Partial<Parameters<typeof createHotshoe>[0]> = {}): Hotshoe =>
  createHotshoe({
    adapter: defineAdapter({
      name: 'stub',
      contract: 7,
      platform: 'pc',
      fields: {},
      feedback: { message: vi.fn(), confirm: vi.fn(async () => true) }
    }),
    ...options
  })

function setup<M extends object>(options: UseFormOptions<M>, plugin: Hotshoe | null = kit()) {
  let form!: ReturnType<typeof useForm<M>>
  mount(
    defineComponent({
      setup() {
        form = useForm(options)
        return () => h('div')
      }
    }),
    { global: { plugins: plugin ? [plugin] : [] } }
  )
  return form
}

const flush = () => new Promise((resolve) => setTimeout(resolve))

const cities: Record<string, string[]> = { zj: ['hz', 'nb'], js: ['nj'] }

function userSchema(extra: Partial<FieldSchema<User>> = {}) {
  return defineSchema<User>([
    { prop: 'name', label: '姓名', defaultValue: '', rules: [{ required: true }, { max: 5 }] },
    {
      prop: 'role',
      label: '角色',
      valueType: 'select',
      defaultValue: 'user',
      options: [
        { label: '用户', value: 'user' },
        { label: '管理员', value: 'admin' }
      ],
      form: { span: 2, tooltip: '决定权限' }
    },
    { prop: 'province', label: '省', valueType: 'select', defaultValue: 'zj', options: [] },
    {
      prop: 'city',
      label: '市',
      valueType: 'select',
      defaultValue: '',
      dependencies: ['province'],
      options: async ({ model }) =>
        (cities[model.province] ?? []).map((value) => ({ label: value, value })),
      rules: [{ required: true }]
    },
    {
      prop: 'remark',
      label: '备注',
      valueType: 'textarea',
      visible: (model) => model.role === 'admin',
      rules: [{ required: true }],
      disabled: (model) => model.name === 'locked'
    },
    {
      prop: 'period',
      label: '周期',
      valueType: 'dateRange',
      query: true,
      transform: (value) => {
        const [start, end] = (value as string[] | undefined) ?? []
        return { start, end }
      },
      ...extra
    }
  ])
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useForm state', () => {
  it('builds the model and resolves fields for rendering', async () => {
    const form = setup({ schema: userSchema(), initialValues: { id: 3, name: 'Ada' } })
    // Reading the fields, as rendering does, starts their option loaders.
    void form.fields
    await flush()

    expect(form.model).toMatchObject({ id: 3, name: 'Ada', role: 'user', province: 'zj' })
    expect(form.fields.map((field) => field.prop)).toEqual([
      'name',
      'role',
      'province',
      'city',
      'period'
    ])
    const [name, role, , city, period] = form.fields
    expect(name).toMatchObject({ placeholder: '请输入姓名', required: true, valueType: 'text' })
    expect(role).toMatchObject({ placeholder: '请选择角色', span: 2, tooltip: '决定权限' })
    expect(role.options).toHaveLength(2)
    expect(city.options.map((option) => option.value)).toEqual(['hz', 'nb'])
    expect(period).toMatchObject({ valueType: 'dateRange', required: false, span: 1 })
    expect(form.dirty).toBe(false)
  })

  it('evaluates visibility and disabled flags against the live model', async () => {
    const form = setup({ schema: userSchema() })

    form.setValue('role', 'admin')
    form.setValue('name', 'locked')
    await nextTick()

    const remark = form.fields.find((field) => field.prop === 'remark')
    expect(remark).toMatchObject({ disabled: true, required: true })
    expect(form.dirty).toBe(true)
  })

  it('reloads dependent options and clears the dependent value on change', async () => {
    const form = setup({ schema: userSchema() })
    form.setValue('city', 'hz')

    form.setValue('province', 'js')
    expect(form.model.city).toBe('')
    await flush()
    expect(form.fields.find((field) => field.prop === 'city')!.options).toEqual([
      { label: 'nj', value: 'nj' }
    ])
  })

  it('never offers the options of the previous choice', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const options = vi.fn(async ({ model }: { model: { province: string } }) => {
      if (model.province === 'hn') throw new Error('timeout')
      return [{ label: `${model.province} city`, value: 1 }]
    })
    const form = setup({
      schema: defineSchema<{ province: string; city?: number }>([
        { prop: 'province', label: '省' },
        {
          prop: 'city',
          label: '市',
          valueType: 'select',
          dependencies: ['province'],
          options: options as never
        }
      ]),
      initialValues: { province: 'gd' }
    })
    const city = () => form.fields[1]
    city()
    await flush()
    expect(city().options).toEqual([{ label: 'gd city', value: 1 }])

    form.setValue('province', 'hn')
    expect(city()).toMatchObject({ options: [], optionsLoading: true })
    await flush()
    expect(city()).toMatchObject({ options: [], optionsLoading: false })
  })

  it('keeps dependent values written together by reset and setValues', async () => {
    const form = setup({ schema: userSchema() })

    form.reset({ province: 'js', city: 'nj' })
    expect(form.model).toMatchObject({ province: 'js', city: 'nj' })
    form.setValues({ province: 'zj', city: 'nb' })
    expect(form.model).toMatchObject({ province: 'zj', city: 'nb' })
    await flush()
    expect(form.fields.find((field) => field.prop === 'city')!.options).toHaveLength(2)
  })

  it('resolves dictionary options through the kit', async () => {
    const dict = vi.fn(async () => [{ label: '正常', value: '0' }])
    const form = setup(
      { schema: defineSchema<{ status: string }>([{ prop: 'status', label: '状态', dict: 'st' }]) },
      kit({ dict })
    )
    await flush()
    // Nothing loads until the fields are read, e.g. for a dialog that is never opened.
    expect(dict).not.toHaveBeenCalled()
    void form.fields
    await flush()

    expect(dict).toHaveBeenCalledWith('st')
    expect(form.fields[0].options).toEqual([{ label: '正常', value: '0' }])
  })

  it('warns instead of throwing when options fail to load', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const form = setup(
      {
        schema: defineSchema<{ a: string; b: string }>([
          { prop: 'a', label: 'A', dict: 'x' },
          { prop: 'b', label: 'B', options: () => Promise.reject(new Error('down')) }
        ])
      },
      null
    )
    void form.fields
    await flush()

    expect(form.fields.map((field) => field.optionsLoading)).toEqual([false, false])
    expect(warn.mock.calls.map(([message]) => String(message))).toEqual([
      expect.stringContaining('"a"'),
      expect.stringContaining('down')
    ])
  })
})

describe('useForm validation', () => {
  it('validates lazily, then live once a field has been checked', async () => {
    const form = setup({ schema: userSchema() })

    form.setValue('name', 'way too long')
    await flush()
    expect(form.errors.name).toBeUndefined()

    expect(await form.validate()).toBe(false)
    expect(form.errors).toEqual({ name: '姓名长度不能超过 5 个字符', city: '市不能为空' })
    expect(form.fields[0].error).toBe('姓名长度不能超过 5 个字符')

    form.setValue('name', 'Ada')
    await flush()
    expect(form.errors.name).toBeUndefined()
    expect(await form.validateField('city')).toBe(false)
  })

  it('skips hidden fields and clears their stale errors', async () => {
    const form = setup({ schema: userSchema() })
    form.setValue('role', 'admin')
    await form.validate()
    expect(form.errors.remark).toBe('备注不能为空')

    form.setValue('role', 'user')
    expect(await form.validateField('remark')).toBe(true)
    expect(form.errors.remark).toBeUndefined()
    expect(await form.validateField('unknown')).toBe(true)
  })

  it('discards stale async validation results', async () => {
    const pending: Array<(result: string | true) => void> = []
    const form = setup({
      schema: defineSchema<{ code: string }>([
        {
          prop: 'code',
          label: 'Code',
          rules: [{ validator: () => new Promise((resolve) => pending.push(resolve)) }]
        }
      ])
    })

    const first = form.validateField('code')
    const second = form.validateField('code')
    pending[1](true)
    await second
    pending[0]('taken')
    await first

    expect(form.errors.code).toBeUndefined()
  })

  it('drops the result of an async rule once its errors were cleared', async () => {
    const pending: Array<(result: string | true) => void> = []
    const taken = () => new Promise<string | true>((resolve) => pending.push(resolve))
    const form = setup({
      schema: defineSchema<{ name: string; kind: string; items: Array<{ sku: string }> }>([
        { prop: 'kind', label: 'Kind' },
        {
          prop: 'name',
          label: 'Name',
          visible: (model) => model.kind !== 'anonymous',
          rules: [{ validator: taken }]
        },
        {
          prop: 'items',
          label: 'Items',
          valueType: 'subTable',
          columns: [{ prop: 'sku', label: 'SKU', rules: [{ validator: taken }] }]
        }
      ]),
      initialValues: { name: 'ada', kind: 'person', items: [{ sku: 'a' }] }
    })
    const settle = async (running: Promise<boolean>) => {
      pending.splice(0).forEach((resolve) => resolve('taken'))
      expect(await running).toBe(false)
    }

    // Another record is opened while the rules still run.
    const all = form.validate()
    form.reset({ name: 'grace', kind: 'person', items: [{ sku: 'b' }] })
    await settle(all)
    expect(form.errors).toEqual({})

    const single = form.validateField('name')
    form.clearErrors('name')
    await settle(single)
    expect(form.errors).toEqual({})

    // The field is hidden, and shown again, before its rule answers.
    const hidden = form.validateField('name')
    form.setValue('kind', 'anonymous')
    expect(await form.validateField('name')).toBe(true)
    form.setValue('kind', 'person')
    await settle(hidden)
    expect(form.errors).toEqual({})
  })

  it('clears errors per field or entirely', async () => {
    const form = setup({ schema: userSchema() })
    await form.validate()

    form.clearErrors('city')
    expect(Object.keys(form.errors)).toEqual(['name'])
    form.clearErrors()
    expect(form.errors).toEqual({})
  })
})

describe('useForm submit and reset', () => {
  it('submits the transformed payload only when valid, guarding re-entry', async () => {
    const form = setup({ schema: userSchema(), initialValues: { id: 9 } })
    const handler = vi.fn()

    expect(await form.submit(handler)).toBe(false)
    expect(handler).not.toHaveBeenCalled()

    form.setValues({ name: 'Ada', city: 'hz', period: ['2026-01-01', '2026-01-31'] })
    let release!: () => void
    handler.mockImplementation(() => new Promise<void>((resolve) => (release = resolve)))
    const running = form.submit(handler)
    await vi.waitFor(() => expect(handler).toHaveBeenCalled())
    expect(form.submitting).toBe(true)
    expect(await form.submit(handler)).toBe(false)
    release()

    expect(await running).toBe(true)
    expect(form.submitting).toBe(false)
    expect(handler).toHaveBeenCalledWith({
      id: 9,
      name: 'Ada',
      role: 'user',
      province: 'zj',
      city: 'hz',
      start: '2026-01-01',
      end: '2026-01-31'
    })
  })

  it('ignores a second submit while an async rule is still checking', async () => {
    let release!: (valid: boolean) => void
    const form = setup({
      schema: defineSchema<{ name: string }>([
        {
          prop: 'name',
          label: 'Name',
          rules: [{ validator: () => new Promise<boolean>((resolve) => (release = resolve)) }]
        }
      ]),
      initialValues: { name: 'Ada' }
    })
    const handler = vi.fn()

    const first = form.submit(handler)
    expect(form.submitting).toBe(true)
    expect(await form.submit(handler)).toBe(false)
    release(true)

    expect(await first).toBe(true)
    expect(handler).toHaveBeenCalledTimes(1)
    expect(form.submitting).toBe(false)
  })

  it('submits what the user submitted, not what the form holds after an async rule', async () => {
    let release!: (valid: boolean) => void
    const form = setup({
      schema: defineSchema<{ id?: number; name: string }>([
        {
          prop: 'name',
          label: 'Name',
          rules: [{ validator: () => new Promise<boolean>((resolve) => (release = resolve)) }]
        }
      ]),
      initialValues: { name: 'Ada' }
    })
    const handler = vi.fn()

    // Typing on while the rule runs: nothing validated the new text.
    const typed = form.submit(handler)
    const releaseTyped = release
    form.setValue('name', 'Ada!')
    releaseTyped(true)
    expect(await typed).toBe(true)
    expect(handler).toHaveBeenLastCalledWith({ name: 'Ada' })

    // Opening another record meanwhile drops the submit.
    const dropped = form.submit(handler)
    const releaseDropped = release
    form.reset({ id: 7, name: 'Bob' })
    releaseDropped(true)
    expect(await dropped).toBe(false)
    expect(handler).toHaveBeenCalledTimes(1)
    expect(form.submitting).toBe(false)
  })

  it('propagates handler errors and resets the submitting flag', async () => {
    const form = setup({ schema: userSchema(), initialValues: { name: 'Ada', city: 'hz' } })

    await expect(form.submit(() => Promise.reject(new Error('409')))).rejects.toThrow('409')
    expect(form.submitting).toBe(false)
    expect(await form.submit()).toBe(true)
  })

  it('resets to the initial values or to new ones, clearing errors and dirtiness', async () => {
    const form = setup({ schema: userSchema(), initialValues: { name: 'Ada' } })
    form.setValue('name', 'Bob')
    form.setValue('extra' as never, 1)
    await form.validate()

    form.reset()
    expect(form.model.name).toBe('Ada')
    expect(form.model).not.toHaveProperty('extra')
    expect(form.errors).toEqual({})
    expect(form.dirty).toBe(false)

    form.reset({ id: 1, name: 'Eve' })
    expect(form.model).toMatchObject({ id: 1, name: 'Eve' })
    expect(form.dirty).toBe(false)
  })

  it('serves query forms: opt-in fields, no rules, empty values omitted', async () => {
    const form = setup({ schema: userSchema(), view: 'query' }, null)

    expect(form.view).toBe('query')
    expect(form.fields.map((field) => field.prop)).toEqual(['period'])
    expect(await form.validate()).toBe(true)
    expect(form.getPayload({ omitEmpty: true })).toEqual({})
    form.setValue('period', ['2026-01-01', '2026-01-31'])
    expect(form.getPayload({ omitEmpty: true })).toEqual({ start: '2026-01-01', end: '2026-01-31' })
  })
})

describe('option loading reactivity', () => {
  it('updates resolved fields when async options arrive', async () => {
    let release!: (options: { label: string; value: string }[]) => void
    const form = setup({
      schema: defineSchema<{ kind: string }>([
        {
          prop: 'kind',
          label: 'Kind',
          options: () => new Promise((resolve) => (release = resolve))
        }
      ])
    })

    expect(form.fields[0]).toMatchObject({ options: [], optionsLoading: true })
    await Promise.resolve()
    release([{ label: 'A', value: 'a' }])
    await flush()
    expect(form.fields[0]).toMatchObject({
      options: [{ label: 'A', value: 'a' }],
      optionsLoading: false
    })
  })
})
