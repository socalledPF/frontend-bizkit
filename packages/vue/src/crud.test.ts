import { defineComponent, h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Recordable } from '@hotshoe/shared'
import { defineSchema } from '@hotshoe/core'
import {
  HsCrudPage,
  HsImportDialog,
  buttonProps,
  createHotshoe,
  defineAdapter,
  modalFormProps,
  popoverProps,
  proListProps,
  proTableProps,
  queryFormProps,
  type CrudApi,
  type CrudPageInstance,
  type FormController
} from './index'

// Minimal adapter components that honour the contract, so the composites can be tested
// without a UI library.
const Button = defineComponent({
  props: buttonProps,
  emits: ['click'],
  setup:
    (props, { emit, slots }) =>
    () =>
      h(
        'button',
        {
          disabled: props.disabled || props.loading,
          'data-type': props.type,
          onClick: (e: MouseEvent) => emit('click', e)
        },
        slots.default?.()
      )
})

// The trigger only: the panels of the table tools are covered by the conformance suites.
const Popover = defineComponent({
  props: popoverProps,
  setup: (props) => () => h('button', { 'aria-haspopup': 'dialog' }, props.label)
})

const QueryForm = defineComponent({
  props: queryFormProps,
  emits: ['search', 'reset'],
  setup:
    (props, { emit }) =>
    () =>
      h('form', {
        class: 'query',
        onSubmit: (e: Event) => (
          e.preventDefault(),
          emit('search', props.form.getPayload({ omitEmpty: true }))
        )
      })
})

const rowsOf = (props: { table?: { list: Recordable[] }; list?: { list: Recordable[] } }) =>
  (props.table ?? props.list)!.list

const ProTable = defineComponent({
  props: proTableProps,
  emits: ['selection-change'],
  setup:
    (props, { slots, emit }) =>
    () =>
      h('div', { class: 'table' }, [
        h('div', { class: 'toolbar' }, slots.toolbar?.()),
        ...rowsOf(props).map((row, index) =>
          h('div', { class: 'row' }, [
            h('input', {
              type: 'checkbox',
              disabled: !props.selection,
              onChange: () => emit('selection-change', rowsOf(props).slice(0, index + 1))
            }),
            h('span', String(row.name)),
            slots['cell-name']?.({ row, value: row.name, index }),
            slots.actions?.({ row, index })
          ])
        )
      ])
})

const ProList = defineComponent({
  props: proListProps,
  setup:
    (props, { slots }) =>
    () =>
      h('div', { class: 'list', 'data-title': props.titleProp }, [
        h('div', { class: 'toolbar' }, slots.toolbar?.()),
        ...props.list.list.map((row, index) =>
          h('div', { class: 'row' }, [String(row.name), slots.actions?.({ row, index })])
        )
      ])
})

const ModalForm = defineComponent({
  props: modalFormProps,
  emits: ['update:open', 'success'],
  setup(props, { emit, slots }) {
    async function submit() {
      let payload: Recordable = {}
      const ok = await props.form
        .submit(async (values) => {
          payload = values
          await props.submit?.(values)
        })
        .catch(() => false)
      if (!ok) return
      emit('success', payload)
      emit('update:open', false)
    }
    return () =>
      props.open
        ? h('div', { role: 'dialog', 'aria-label': props.title, 'data-readonly': props.readonly }, [
            ...props.form.fields.map((field) => h('label', { class: 'field' }, field.label)),
            slots.actions?.(),
            h('button', { class: 'submit', onClick: submit }, props.submitText ?? 'submit')
          ])
        : null
  }
})

const adapter = (platform: 'pc' | 'mobile' = 'pc') =>
  defineAdapter({
    name: 'stub',
    contract: 7,
    platform,
    fields: {},
    feedback: { message: vi.fn(), confirm: vi.fn(async () => true) },
    components: { Button, Popover, QueryForm, ProTable, ProList, ModalForm }
  })

interface User {
  id: number
  name: string
}

const schema = defineSchema<User>([
  { prop: 'id', label: 'ID', form: false },
  { prop: 'name', label: 'Name', rules: [{ required: true }], query: true }
])
const rows = [
  { id: 1, name: 'Ada' },
  { id: 2, name: 'Grace' }
]
const flush = () => new Promise((resolve) => setTimeout(resolve))

function api() {
  return {
    list: vi.fn(async () => ({ rows, total: rows.length })),
    create: vi.fn(async () => undefined),
    update: vi.fn(async () => undefined),
    remove: vi.fn(async () => undefined),
    export: vi.fn(async () => ({ data: 'csv', fileName: 'users.csv' })),
    import: vi.fn(async () => ({ message: 'Imported 2 rows' })),
    importTemplate: vi.fn(async () => new Blob(['t']))
  }
}

function mountPage(
  options: {
    api?: Recordable
    permissions?: Recordable
    platform?: 'pc' | 'mobile'
    grants?: string[]
    slots?: Record<string, (...args: any[]) => unknown>
    props?: Recordable
    schema?: unknown[]
  } = {}
) {
  const kit = createHotshoe({
    adapter: adapter(options.platform),
    locale: { locale: 'en-US' },
    permission: { permissions: () => options.grants ?? ['*:*:*'] }
  })
  const message = vi.spyOn(kit.feedback, 'message')
  const confirm = vi.spyOn(kit.feedback, 'confirm')
  const wrapper = mount(HsCrudPage, {
    props: {
      schema: (options.schema ?? schema) as typeof schema,
      api: (options.api ?? api()) as CrudApi<User>,
      entity: 'user',
      permissions: options.permissions ?? {},
      ...options.props
    },
    slots: options.slots,
    attachTo: document.body,
    global: { plugins: [kit] }
  })
  return { wrapper, message, confirm }
}

const button = (wrapper: VueWrapper, label: string) =>
  wrapper.findAll('button').find((candidate) => candidate.text() === label)

const dialogs = (wrapper: VueWrapper) =>
  wrapper.findAllComponents(ModalForm).filter((dialog) => dialog.props('open'))

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('HsCrudPage actions', () => {
  it('shows the actions the API supports and the user may perform', async () => {
    const full = mountPage()
    await flush()
    expect(
      ['Create', 'Delete selected', 'Export', 'Import'].every((label) =>
        button(full.wrapper, label)
      )
    ).toBe(true)
    expect(full.wrapper.findAll('.row button').map((b) => b.text())).toEqual([
      'View',
      'Edit',
      'Delete',
      'View',
      'Edit',
      'Delete'
    ])

    const limited = mountPage({
      api: { list: api().list, update: api().update },
      permissions: { update: 'user:edit' },
      grants: ['user:list']
    })
    await flush()
    expect(limited.wrapper.findAll('button').map((b) => b.text())).toEqual([
      'Refresh',
      'Density',
      'Columns',
      'View',
      'View'
    ])
  })

  it('creates and edits records in the dialog, then reloads', async () => {
    const calls = api()
    const { wrapper, message } = mountPage({ api: calls })
    await flush()

    await button(wrapper, 'Create')!.trigger('click')
    const [creating] = dialogs(wrapper)
    expect(creating.props('title')).toBe('New user')
    ;(creating.props('form') as FormController<User>).setValue('name', 'Lin')
    await creating.find('.submit').trigger('click')
    await flush()
    expect(calls.create).toHaveBeenCalledWith({ name: 'Lin' })
    expect(message).toHaveBeenLastCalledWith({ type: 'success', content: 'Created' })
    expect(calls.list).toHaveBeenCalledTimes(2)

    await button(wrapper, 'Edit')!.trigger('click')
    const [editing] = dialogs(wrapper)
    expect(editing.props('title')).toBe('Edit user')
    expect((editing.props('form') as FormController<User>).model).toMatchObject(rows[0])
    await editing.find('.submit').trigger('click')
    await flush()
    expect(calls.update).toHaveBeenCalledWith(rows[0])
    expect(message).toHaveBeenLastCalledWith(expect.objectContaining({ content: 'Updated' }))
  })

  it('opens a read-only detail dialog', async () => {
    const { wrapper } = mountPage()
    await flush()

    await button(wrapper, 'View')!.trigger('click')
    const [viewing] = dialogs(wrapper)
    expect(viewing.props()).toMatchObject({ title: 'user details', readonly: true })
    expect((viewing.props('form') as FormController<User>).model).toMatchObject(rows[0])
    viewing.vm.$emit('update:open', false)
    await nextTick()
    expect(dialogs(wrapper)).toHaveLength(0)
  })

  it('loads the full record before viewing or editing when the API has detail', async () => {
    const calls = {
      ...api(),
      detail: vi.fn(async (row: User) => ({ email: `${row.name}@example.com` }))
    }
    const { wrapper } = mountPage({ api: calls })
    await flush()

    await button(wrapper, 'Edit')!.trigger('click')
    await flush()
    expect(calls.detail).toHaveBeenCalledWith(rows[0])
    const [editing] = dialogs(wrapper)
    expect((editing.props('form') as FormController<User>).model).toMatchObject({
      ...rows[0],
      email: 'Ada@example.com'
    })
    editing.vm.$emit('update:open', false)
    await nextTick()

    // A failed load is reported by the request layer; no dialog opens.
    calls.detail.mockRejectedValueOnce(new Error('gone'))
    await button(wrapper, 'View')!.trigger('click')
    await flush()
    expect(dialogs(wrapper)).toHaveLength(0)
  })

  it('opens only what the user asked for last when an earlier detail returns late', async () => {
    let finish: (record: User) => void = () => undefined
    const calls = {
      ...api(),
      // Ada's detail is slow; Grace's returns at once.
      detail: vi.fn((row: User) =>
        row.id === 1 ? new Promise<User>((resolve) => (finish = resolve)) : Promise.resolve(row)
      )
    }
    const { wrapper } = mountPage({ api: calls })
    await flush()
    const edit = (index: number) =>
      wrapper.findAll('.row button').filter((candidate) => candidate.text() === 'Edit')[index]
    const model = () => (dialogs(wrapper)[0].props('form') as FormController<User>).model

    // Edit Ada, then Create before her detail returns: the dialog stays a new record.
    await edit(0).trigger('click')
    await button(wrapper, 'Create')!.trigger('click')
    finish(rows[0])
    await flush()
    expect(dialogs(wrapper)[0].props('title')).toBe('New user')
    expect(model().id).toBeUndefined()
    ;(dialogs(wrapper)[0].props('form') as FormController<User>).setValue('name', 'Lin')
    await dialogs(wrapper)[0].find('.submit').trigger('click')
    await flush()
    expect(calls.create).toHaveBeenCalledWith({ name: 'Lin' })
    expect(calls.update).not.toHaveBeenCalled()

    // Edit Ada, then Grace: Grace stays when Ada's detail arrives.
    await edit(0).trigger('click')
    await edit(1).trigger('click')
    await flush()
    finish(rows[0])
    await flush()
    expect(dialogs(wrapper)[0].props('title')).toBe('Edit user')
    expect(model()).toMatchObject(rows[1])
  })

  it('keeps a row busy while its detail is loading', async () => {
    let finish: (record: User) => void = () => undefined
    const calls = {
      ...api(),
      detail: vi.fn(() => new Promise<User>((resolve) => (finish = resolve)))
    }
    const { wrapper } = mountPage({ api: calls })
    await flush()
    const disabled = (label: string) =>
      wrapper
        .findAll('.row button')
        .filter((candidate) => candidate.text() === label)
        .map((candidate) => candidate.attributes('disabled') !== undefined)

    await button(wrapper, 'Edit')!.trigger('click')
    for (const label of ['View', 'Edit', 'Delete']) expect(disabled(label)).toEqual([true, false])
    const spinning = () => wrapper.findAllComponents(Button).filter((item) => item.props('loading'))
    expect(spinning().map((item) => item.text())).toEqual(['Edit'])
    finish(rows[0])
    await flush()
    expect(disabled('Edit')).toEqual([false, false])
    expect(dialogs(wrapper)).toHaveLength(1)

    calls.detail.mockRejectedValueOnce(new Error('gone'))
    await button(wrapper, 'Edit')!.trigger('click')
    await flush()
    expect(disabled('Edit')).toEqual([false, false])
  })

  it('does not delete a record twice while the first request is running', async () => {
    let finish: () => void = () => undefined
    const calls = {
      ...api(),
      remove: vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    }
    const { wrapper } = mountPage({ api: calls })
    await flush()
    const deletes = () =>
      wrapper.findAll('.row button').filter((candidate) => candidate.text() === 'Delete')
    const disabled = () => deletes().map((item) => item.attributes('disabled') !== undefined)

    await deletes()[0].trigger('click')
    await flush()
    expect(disabled()).toEqual([true, false])
    // Selected together with another record, it is not sent again either.
    await wrapper.findAll('.row input')[1].trigger('change')
    expect(button(wrapper, 'Delete selected')!.attributes('disabled')).toBeDefined()

    // Until the reloaded rows are there, the deleted one is still on screen.
    let show: (page: unknown) => void = () => undefined
    calls.list.mockImplementationOnce(() => new Promise((resolve) => (show = resolve)) as never)
    finish()
    await flush()
    expect(disabled()).toEqual([true, false])
    show({ rows: [rows[1]], total: 1 })
    await flush()
    expect(disabled()).toEqual([false])
    expect(calls.remove).toHaveBeenCalledTimes(1)

    // A failed request leaves the record there to try again.
    calls.remove.mockRejectedValueOnce(new Error('409'))
    await deletes()[0].trigger('click')
    await flush()
    expect(disabled()).toEqual([false])
  })

  it('reports a slow save for what it saved, whatever is open by then', async () => {
    let finish: () => void = () => undefined
    const calls = {
      ...api(),
      update: vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    }
    const { wrapper, message } = mountPage({ api: calls })
    await flush()

    await button(wrapper, 'Edit')!.trigger('click')
    await flush()
    await dialogs(wrapper)[0].find('.submit').trigger('click')
    await flush()
    dialogs(wrapper)[0].vm.$emit('update:open', false)
    await nextTick()
    await button(wrapper, 'Create')!.trigger('click')
    finish()
    await flush()

    expect(calls.create).not.toHaveBeenCalled()
    expect(message).toHaveBeenLastCalledWith(expect.objectContaining({ content: 'Updated' }))
    expect(calls.list).toHaveBeenCalledTimes(2)
  })

  it('views the detail facet and loads editor options only when the editor opens', async () => {
    const roles = vi.fn(async () => [{ label: 'Admin', value: 'admin' }])
    const { wrapper } = mountPage({
      schema: defineSchema<User & { role?: string; createdAt?: string }>([
        { prop: 'id', label: 'ID', form: false },
        { prop: 'name', label: 'Name', query: true },
        { prop: 'role', label: 'Role', valueType: 'select', options: roles, detail: false },
        { prop: 'createdAt', label: 'Created', form: false }
      ])
    })
    await flush()
    expect(roles).not.toHaveBeenCalled()

    await button(wrapper, 'View')!.trigger('click')
    await flush()
    const labels = () => wrapper.findAll('[role="dialog"] .field').map((field) => field.text())
    expect(labels()).toEqual(['ID', 'Name', 'Created'])
    expect(roles).not.toHaveBeenCalled()
    dialogs(wrapper)[0].vm.$emit('update:open', false)
    await nextTick()

    await button(wrapper, 'Create')!.trigger('click')
    await flush()
    expect(labels()).toEqual(['Name', 'Role'])
    expect(roles).toHaveBeenCalledTimes(1)
  })

  it('lets custom batch actions select rows without delete', async () => {
    const toolbar = vi.fn(({ selected }: { selected: User[] }) =>
      h('span', { class: 'picked' }, String(selected.length))
    )
    const { wrapper } = mountPage({
      api: { list: api().list },
      props: { selectable: true },
      slots: { toolbar }
    })
    await flush()

    expect(wrapper.find('.row input').attributes('disabled')).toBeUndefined()
    expect(wrapper.findComponent(ProTable).props('actionsWidth')).toBe(160)
    await wrapper.setProps({ actionsWidth: 220 })
    expect(wrapper.findComponent(ProTable).props('actionsWidth')).toBe(220)
    await wrapper.findAll('.row input')[1].trigger('change')
    expect(wrapper.get('.picked').text()).toBe('2')
    expect((wrapper.vm as unknown as { selected: User[] }).selected).toEqual(rows)
  })

  it('deletes after confirmation, single or selected, and keeps rows on failure', async () => {
    const calls = api()
    const { wrapper, confirm, message } = mountPage({ api: calls })
    await flush()

    confirm.mockResolvedValueOnce(false)
    await button(wrapper, 'Delete')!.trigger('click')
    await flush()
    expect(calls.remove).not.toHaveBeenCalled()

    await button(wrapper, 'Delete')!.trigger('click')
    await flush()
    expect(confirm).toHaveBeenLastCalledWith({ content: 'Delete user "Ada"?' })
    expect(calls.remove).toHaveBeenLastCalledWith([rows[0]])
    expect(message).toHaveBeenLastCalledWith(expect.objectContaining({ content: 'Deleted' }))

    expect(button(wrapper, 'Delete selected')!.attributes('disabled')).toBeDefined()
    await wrapper.findAll('.row input')[1].trigger('change')
    await button(wrapper, 'Delete selected')!.trigger('click')
    await flush()
    expect(confirm).toHaveBeenLastCalledWith({ content: 'Delete 2 selected user?' })
    expect(calls.remove).toHaveBeenLastCalledWith(rows)
    expect(button(wrapper, 'Delete selected')!.attributes('disabled')).toBeDefined()

    calls.remove.mockRejectedValueOnce(new Error('409'))
    message.mockClear()
    await button(wrapper, 'Delete')!.trigger('click')
    await flush()
    expect(message).not.toHaveBeenCalled()
  })

  it('offers only the actions a row allows, and keeps such rows out of a batch delete', async () => {
    const service = api()
    const rowActions = vi.fn((row: User, action: string) => action === 'view' || row.id !== 1)
    const { wrapper, confirm, message } = mountPage({ api: service, props: { rowActions } })
    await flush()

    const labels = wrapper
      .findAll('.row')
      .map((row) => row.findAll('button').map((candidate) => candidate.text()))
    expect(labels).toEqual([['View'], ['View', 'Edit', 'Delete']])

    // The stub selects every row up to the one that was ticked.
    await wrapper.findAll('input[type="checkbox"]')[1].trigger('change')
    await button(wrapper, 'Delete selected')!.trigger('click')
    await flush()
    expect(message).toHaveBeenCalledWith({
      type: 'warning',
      content: '"Ada" cannot be deleted. Deselect it first.'
    })
    expect(confirm).not.toHaveBeenCalled()
    expect(service.remove).not.toHaveBeenCalled()
  })

  it('types what a ref on the page gives access to', async () => {
    const { wrapper } = mountPage()
    await flush()
    const page = wrapper.vm as unknown as CrudPageInstance<User>

    expect(page.table?.list.map((row) => row.name)).toEqual(['Ada', 'Grace'])
    expect(page.list).toBeUndefined()
    expect(page.query.view).toBe('query')
    expect(page.settings?.columns).toEqual(['id', 'name'])
    await wrapper.find('input[type="checkbox"]').trigger('change')
    expect(page.selected.map((row) => row.name)).toEqual(['Ada'])
    await page.reload()
  })

  it('exports the current query', async () => {
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:x')
    })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
    const calls = api()
    const { wrapper, message } = mountPage({ api: calls })
    await flush()

    await button(wrapper, 'Export')!.trigger('click')
    await flush()
    expect(calls.export).toHaveBeenCalledWith({})
    expect(message).toHaveBeenLastCalledWith(expect.objectContaining({ content: 'Exported' }))
  })

  it('imports through the import dialog and reloads', async () => {
    const calls = api()
    const { wrapper, message } = mountPage({ api: calls })
    await flush()

    await button(wrapper, 'Import')!.trigger('click')
    const [importing] = dialogs(wrapper)
    expect(importing.props()).toMatchObject({ title: 'Import data', submitText: 'Import' })
    const file = new File(['x'], 'users.xlsx')
    const form = importing.props('form') as FormController<Recordable>
    form.setValues({ file: [{ name: 'users.xlsx', file }], updateSupport: true })
    await importing.find('.submit').trigger('click')
    await flush()

    expect(calls.import).toHaveBeenCalledWith(file, { updateSupport: true })
    expect(message).toHaveBeenLastCalledWith(
      expect.objectContaining({ content: 'Imported 2 rows' })
    )
    expect(calls.list).toHaveBeenCalledTimes(2)
  })

  it('reloads after a failed import, which may have saved some of the rows', async () => {
    const calls = api()
    calls.import.mockRejectedValueOnce(new Error('1 of 10 rows failed'))
    const { wrapper, message } = mountPage({ api: calls })
    await flush()

    await button(wrapper, 'Import')!.trigger('click')
    const [importing] = dialogs(wrapper)
    const form = importing.props('form') as FormController<Recordable>
    form.setValues({ file: [{ name: 'users.xlsx', file: new File(['x'], 'users.xlsx') }] })
    await importing.find('.submit').trigger('click')
    await flush()

    expect(calls.list).toHaveBeenCalledTimes(2)
    expect(message).not.toHaveBeenCalled()
    // The dialog stays open so the user can correct the file and send it again.
    expect(dialogs(wrapper)).toHaveLength(1)
  })

  it('passes import options to the import dialog', async () => {
    const { wrapper } = mountPage({
      props: { importOptions: { accept: '.csv', title: 'Import users' } }
    })
    await flush()

    await button(wrapper, 'Import')!.trigger('click')
    expect(wrapper.findComponent(HsImportDialog).props()).toMatchObject({
      accept: '.csv',
      title: 'Import users'
    })
    expect(dialogs(wrapper)[0].props('title')).toBe('Import users')
  })

  it('lets cell slots write a saved value back into the row', async () => {
    const { wrapper } = mountPage({
      slots: {
        'cell-name': ({ row, update }: { row: User; update: (patch: Partial<User>) => void }) =>
          h(
            'button',
            { class: 'rename', onClick: () => update({ name: `${row.name}!` }) },
            'rename'
          )
      }
    })
    await flush()

    await wrapper.find('.rename').trigger('click')
    await flush()
    const table = wrapper.findComponent(ProTable).props('table') as { list: Recordable[] }
    expect(table.list[0]).toEqual({ id: 1, name: 'Ada!' })
    // The edit dialog opens on the updated row.
    await wrapper
      .findAll('.row')[0]
      .findAll('button')
      .find((b) => b.text() === 'Edit')!
      .trigger('click')
    expect((dialogs(wrapper)[0].props('form') as FormController<User>).model.name).toBe('Ada!')
  })

  it('sorts the mobile list by defaultSort too', async () => {
    const calls = api()
    mountPage({
      platform: 'mobile',
      api: calls,
      props: { defaultSort: { prop: 'id', order: 'desc' } }
    })
    await flush()

    expect(calls.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ orderByColumn: 'id', isAsc: 'desc' }),
      expect.anything()
    )
  })

  it('renders an infinite list without batch actions on mobile', async () => {
    const { wrapper } = mountPage({ platform: 'mobile' })
    await flush()

    expect(wrapper.find('.list').exists()).toBe(true)
    expect(wrapper.find('.list').attributes('data-title')).toBe('name')
    expect(button(wrapper, 'Delete selected')).toBeUndefined()
    expect(wrapper.text()).toContain('Grace')
  })

  it('adds table tools on PC, sorts by default and remembers the column settings', async () => {
    const calls = api()
    const { wrapper } = mountPage({
      api: calls,
      props: { defaultSort: { prop: 'id', order: 'desc' }, storageKey: 'crud-users' }
    })
    await flush()

    expect(calls.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ orderByColumn: 'id', isAsc: 'desc' }),
      expect.anything()
    )
    for (const tool of ['Refresh', 'Density', 'Columns']) {
      expect(button(wrapper, tool)).toBeDefined()
    }
    const table = wrapper.findComponent(ProTable)
    expect(table.props()).toMatchObject({ columns: ['id', 'name'], size: 'default' })

    const page = wrapper.vm as unknown as { settings: { setColumns(columns: string[]): void } }
    page.settings.setColumns(['name'])
    await nextTick()
    expect(table.props('columns')).toEqual(['name'])
    expect(JSON.parse(localStorage.getItem('hotshoe:table:crud-users')!)).toMatchObject({
      hidden: ['id']
    })
    localStorage.clear()

    await button(wrapper, 'Refresh')!.trigger('click')
    expect(calls.list).toHaveBeenCalledTimes(2)
  })

  it('leaves the tools out when tableTools is off, and on mobile', async () => {
    const plain = mountPage({ props: { tableTools: false } })
    const mobile = mountPage({ platform: 'mobile' })
    await flush()

    for (const wrapper of [plain.wrapper, mobile.wrapper]) {
      expect(button(wrapper, 'Refresh')).toBeUndefined()
    }
    expect(plain.wrapper.findComponent(ProTable).props('columns')).toBeUndefined()
  })

  it('searches through the query form and forwards custom slots', async () => {
    const calls = api()
    const { wrapper } = mountPage({
      api: calls,
      slots: {
        toolbar: () => h('button', 'Extra'),
        actions: ({ row }: { row: User }) => h('button', `Audit ${row.id}`),
        'cell-name': ({ value }: { value: string }) => `<${value}>`
      }
    })
    await flush()

    await wrapper.find('form.query').trigger('submit')
    await flush()
    expect(calls.list).toHaveBeenCalledTimes(2)
    expect(button(wrapper, 'Extra')).toBeDefined()
    expect(button(wrapper, 'Audit 2')).toBeDefined()
    expect(wrapper.text()).toContain('<Ada>')
  })
})

describe('HsImportDialog', () => {
  function mountDialog(props: InstanceType<typeof HsImportDialog>['$props']) {
    const kit = createHotshoe({ adapter: adapter(), locale: { locale: 'en-US' } })
    const message = vi.spyOn(kit.feedback, 'message')
    const wrapper = mount(HsImportDialog, {
      props: { open: true, ...props },
      global: { plugins: [kit] }
    })
    return { wrapper, message }
  }

  it('requires a file, keeps it local and sends it with the options on submit', async () => {
    const request = vi.fn(async () => undefined)
    const { wrapper, message } = mountDialog({ request })
    const dialog = wrapper.findComponent(ModalForm)
    const form = dialog.props('form') as FormController<Recordable>

    expect(form.fields.map((field) => [field.prop, field.valueType, field.required])).toEqual([
      ['file', 'upload', true],
      ['updateSupport', 'switch', false]
    ])
    const upload = form.fields[0].fieldProps.request as (file: File) => Promise<Recordable>
    const file = new File(['x'], 'a.xlsx', { type: 'application/vnd.ms-excel' })
    expect(await upload(file)).toEqual({
      name: 'a.xlsx',
      size: 1,
      type: 'application/vnd.ms-excel',
      file
    })

    await dialog.find('.submit').trigger('click')
    await flush()
    expect(request).not.toHaveBeenCalled()

    form.setValue('file', [{ name: 'a.xlsx', file }])
    await dialog.find('.submit').trigger('click')
    await flush()
    expect(request).toHaveBeenCalledWith(file, { updateSupport: false })
    expect(message).toHaveBeenLastCalledWith({ type: 'success', content: 'Imported' })
    expect(wrapper.emitted('success')).toEqual([[undefined]])
    expect(wrapper.emitted('update:open')).toEqual([[false]])
  })

  it('explains the import, and leaves room for long labels', () => {
    const { wrapper } = mountDialog({
      request: vi.fn(),
      tooltip: 'Empty cells clear the stored value',
      updateLabel: 'Overwrite existing cabinets'
    })
    const dialog = wrapper.findComponent(ModalForm)
    const [file, update] = (dialog.props('form') as FormController<Recordable>).fields

    expect(file.tooltip).toBe('Empty cells clear the stored value')
    expect(update.label).toBe('Overwrite existing cabinets')
    expect(dialog.props('labelWidth')).toBeUndefined()
  })

  it('offers the template download and resets when reopened', async () => {
    const template = vi.fn(async () => ({ data: 't', fileName: 'tpl.xlsx' }))
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:x')
    })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
    const { wrapper } = mountDialog({
      request: vi.fn(),
      template,
      open: false,
      title: 'Import users'
    })

    await wrapper.setProps({ open: true })
    const dialog = wrapper.findComponent(ModalForm)
    expect(dialog.props('title')).toBe('Import users')
    await button(wrapper, 'Download template')!.trigger('click')
    await flush()
    expect(template).toHaveBeenCalled()
  })
})
