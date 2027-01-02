import { defineComponent, h, ref, type VNode } from 'vue'
import { DOMWrapper, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineSchema } from '@hotshoe/core'
import {
  HsButton,
  HsCrudForm,
  HsCrudPage,
  HsDescriptions,
  HsModalForm,
  HsPopover,
  HsProForm,
  HsProList,
  HsProTable,
  HsProvider,
  HsQueryForm,
  HsStatusSwitch,
  HsTableToolbar,
  createHotshoe,
  focusFirstError,
  formSection,
  useForm,
  useList,
  useTable,
  useTableSettings,
  type HotshoeOptions,
  type TableSize,
  type UIAdapter
} from '@hotshoe/vue'
import { namesOf } from './a11y'

/** Library-specific gestures for composite components; table and list gestures by platform. */
export interface ProDriver {
  /** PC: go to a page of the table. */
  changePage?(wrapper: VueWrapper, page: number): Promise<void>
  /** Mobile: the list reached its end and asks for more. */
  loadMore?(wrapper: VueWrapper): Promise<void>
  /** Mobile: the user pulled the list down to refresh. */
  pullRefresh?(wrapper: VueWrapper): Promise<void>
  /** Whether the form item rendered for `prop` shows the library's required mark. */
  isMarkedRequired(wrapper: VueWrapper, prop: string): boolean
  /** PC: the library's sort gesture on a column header; `null` clears the sort. */
  sortBy?(wrapper: VueWrapper, prop: string, order: 'asc' | 'desc' | null): Promise<void>
  /** PC: the row density the table renders with. */
  tableSize?(wrapper: VueWrapper): TableSize
  /** PC: whether this `role="dialog"` element is the library's drawer. */
  isDrawer?(dialog: Element): boolean
}

interface User {
  id: number
  name: string
  status: string
  age: number | null
  joined: string
}

const schema = defineSchema<User>([
  { prop: 'id', label: 'ID', form: false, detail: false },
  { prop: 'name', label: 'Name', rules: [{ required: true }], query: true },
  {
    prop: 'status',
    label: 'Status',
    valueType: 'select',
    dict: 'status',
    defaultValue: '1',
    query: true
  },
  {
    prop: 'age',
    label: 'Age',
    valueType: 'number',
    query: true,
    form: { tooltip: 'In years' },
    table: { sortable: true }
  },
  {
    prop: 'joined',
    label: 'Joined',
    valueType: 'date',
    query: true,
    form: false,
    table: { sortable: true }
  }
])

const rows: User[] = [
  { id: 1, name: 'Ada', status: '1', age: 36, joined: '2026-01-02' },
  { id: 2, name: 'Grace', status: '0', age: null, joined: '2026-02-03' }
]

/** Fields whose details are formatted: by a function of the row, by name, and an empty one. */
const formattedSchema = defineSchema<User & { left?: string; contract?: unknown[] }>([
  { prop: 'name', label: 'Name', detail: { format: (value, row) => `${value} (${row.id})` } },
  // Reads like the value of an option, but is not one any more.
  {
    prop: 'status',
    label: 'Status',
    valueType: 'select',
    dict: 'status',
    detail: { format: () => '0' }
  },
  { prop: 'age', label: 'Age', valueType: 'number', detail: { format: 'money' } },
  { prop: 'left', label: 'Left', valueType: 'date', detail: { format: 'datetime' } },
  { prop: 'contract', label: 'Contract', valueType: 'upload', detail: { format: () => 'signed' } }
])
const expectFormatted = (text: string | null) => {
  for (const shown of ['Ada (1)', '36.00', 'signed']) expect(text).toContain(shown)
  expect(text).toMatch(/Status\s*0/)
  expect(text).toMatch(/Left\s*-/)
}

const flush = () => new Promise((resolve) => setTimeout(resolve))

const button = (name: string, root: Element = document.body) => {
  const found = [...root.querySelectorAll('button')].find(
    (element) => element.textContent?.trim() === name
  )
  if (!found) throw new Error(`No button named "${name}"`)
  return new DOMWrapper(found)
}
const hasButton = (name: string) =>
  [...document.body.querySelectorAll('button')].some((el) => el.textContent?.trim() === name)
// Adapters word the query toggle differently (Vant counts the folded fields), so find it by state.
const queryToggle = () =>
  document.body.querySelector<HTMLButtonElement>('.hs-query-form button[aria-expanded]')
/** The checkbox or radio inside `root` named `name`, by ARIA or by its wrapping label. */
const choice = (root: Element, name: string) => {
  const controls = root.querySelectorAll<HTMLElement>(
    'input[type="checkbox"], input[type="radio"], [role="checkbox"], [role="radio"]'
  )
  const found = [...controls].find(
    (control) =>
      namesOf(control).includes(name) || control.closest('label')?.textContent?.trim() === name
  )
  if (!found) throw new Error(`No choice named "${name}"`)
  return found
}

/** Header texts of the table, left to right. */
const headers = (wrapper: VueWrapper) =>
  wrapper
    .findAll('thead th')
    .map((cell) => cell.text().trim())
    .filter(Boolean)
const countButtons = (name: string) =>
  [...document.body.querySelectorAll('button')].filter((el) => el.textContent?.trim() === name)
    .length

/** The accessible name of a dialog: aria-label, or the text of what aria-labelledby points to. */
const dialogName = (dialog: Element | null | undefined) => {
  const labelledBy = dialog?.getAttribute('aria-labelledby')
  return (
    dialog?.getAttribute('aria-label') ??
    (labelledBy ? document.getElementById(labelledBy)?.textContent?.trim() : undefined)
  )
}
const dialogNamed = (name: string) => {
  const found = [...document.body.querySelectorAll('[role="dialog"]')].find(
    (dialog) => dialogName(dialog) === name
  )
  if (!found) throw new Error(`No dialog named "${name}"`)
  return found
}

/**
 * Composite components (forms, tables, dialogs) asserted through what users read, in the
 * same English locale on every adapter. Table tests only apply to PC adapters.
 */
export function runProConformance(createAdapter: () => UIAdapter, driver: ProDriver) {
  const adapter = createAdapter()
  const mounted: VueWrapper[] = []

  function mountWith<S>(
    setup: () => { state: S; render: () => VNode },
    options: Partial<HotshoeOptions> = {}
  ) {
    let state!: S
    const wrapper = mount(
      defineComponent({
        setup() {
          const result = setup()
          state = result.state
          return result.render
        }
      }),
      {
        attachTo: document.body,
        global: {
          plugins: [
            createHotshoe({
              adapter: createAdapter(),
              locale: { locale: 'en-US' },
              dict: async () => [
                { label: 'Active', value: '1', tone: 'success' },
                { label: 'Disabled', value: '0', tone: 'danger' }
              ],
              ...options
            })
          ]
        }
      }
    )
    mounted.push(wrapper)
    return { wrapper, state }
  }

  /** The input or textarea whose accessible name is `name` (aria-label or aria-labelledby). */
  const input = (wrapper: VueWrapper | DOMWrapper<Element>, name: string) =>
    wrapper.findAll('input, textarea').find((el) => namesOf(el.element).includes(name)) ??
    wrapper.find('[data-hotshoe-missing]')

  afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount())
    document.body.innerHTML = ''
  })

  describe(`pro conformance: ${adapter.name}`, () => {
    it('implements every composite component of its platform', () => {
      const expected = ['Button', 'Provider', 'ProForm', 'QueryForm', 'ModalForm', 'Descriptions']
      expected.push(adapter.platform === 'pc' ? 'ProTable' : 'ProList')
      expect(expected.filter((name) => !adapter.components?.[name as never])).toEqual([])
    })

    it('Provider renders its content', () => {
      const { wrapper } = mountWith(() => ({
        state: null,
        render: () => h(HsProvider, null, { default: () => h('p', 'inside') })
      }))

      expect(wrapper.text()).toBe('inside')
    })

    describe('Button', () => {
      function mountButton(props: Record<string, unknown> = {}) {
        const onClick = vi.fn()
        const { wrapper } = mountWith(() => ({
          state: null,
          render: () => h(HsButton, { onClick, ...props }, () => 'Save')
        }))
        return { onClick, element: wrapper.find('button') }
      }
      // Dispatch directly: test-utils skips trigger() on disabled elements, which would make
      // the assertions below pass for any implementation.
      const press = (element: DOMWrapper<Element>) =>
        element.element.dispatchEvent(new MouseEvent('click', { bubbles: true }))

      it('renders a native button named by its label that emits click', () => {
        const { element, onClick } = mountButton()

        expect(element.text()).toBe('Save')
        expect(element.attributes('type')).toBe('button')
        press(element)
        expect(onClick).toHaveBeenCalledTimes(1)
        expect(onClick.mock.calls[0][0]).toBeInstanceOf(MouseEvent)
      })

      it('passes the native type for form buttons', () => {
        expect(mountButton({ nativeType: 'submit' }).element.attributes('type')).toBe('submit')
      })

      it.each(['disabled', 'loading'])('ignores clicks while %s and keeps its label', (state) => {
        const { element, onClick } = mountButton({ [state]: true })

        press(element)
        expect(onClick).not.toHaveBeenCalled()
        expect(element.text()).toContain('Save')
      })

      it('exposes the disabled state to assistive technology', () => {
        const { element } = mountButton({ disabled: true })
        const native = element.element as HTMLButtonElement

        expect(native.disabled || native.getAttribute('aria-disabled') === 'true').toBe(true)
      })
    })

    describe.runIf(adapter.platform === 'pc')('Popover', () => {
      function mountPopover(initial = false) {
        const open = ref(initial)
        const { wrapper } = mountWith(() => ({
          state: null,
          render: () =>
            h(
              HsPopover,
              {
                label: 'Columns',
                title: 'Column settings',
                open: open.value,
                'onUpdate:open': (value: boolean) => (open.value = value)
              },
              () => h('button', { type: 'button' }, 'Inside')
            )
        }))
        return { wrapper, open }
      }
      const trigger = () => button('Columns')
      const panel = () =>
        [...document.body.querySelectorAll('[role="dialog"]')].find(
          (dialog) => dialogName(dialog) === 'Column settings'
        )
      const visible = (element: Element | undefined) =>
        Boolean(element) && (element as HTMLElement).style.display !== 'none'

      it('opens a named panel from a button that reports its state', async () => {
        const { open } = mountPopover()
        await flush()

        expect(trigger().attributes('aria-expanded')).toBe('false')
        expect(trigger().attributes('aria-haspopup')).toBe('dialog')
        await trigger().trigger('click')
        await flush()
        expect(open.value).toBe(true)
        await vi.waitFor(() => expect(visible(panel())).toBe(true))
        expect(panel()!.textContent).toContain('Inside')
        expect(trigger().attributes('aria-expanded')).toBe('true')
      })

      it('closes on Escape and from the trigger', async () => {
        const { open } = mountPopover(true)
        await vi.waitFor(() => expect(visible(panel())).toBe(true))

        panel()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await flush()
        expect(open.value).toBe(false)

        open.value = true
        await flush()
        await trigger().trigger('click')
        await flush()
        expect(open.value).toBe(false)
      })
    })

    describe('ProForm', () => {
      function mountForm(props: Record<string, unknown> = {}, slots = {}) {
        return mountWith(() => {
          const form = useForm({ schema, initialValues: { id: 7, name: 'Ada' } })
          return { state: form, render: () => h(HsProForm, { form, ...props }, slots) }
        })
      }

      it('renders a labelled control per form field with tooltips', async () => {
        const { wrapper } = mountForm()
        await flush()

        for (const label of ['Name', 'Status', 'Age']) expect(wrapper.text()).toContain(label)
        expect(wrapper.text()).not.toContain('Joined')
        expect(wrapper.text()).toContain('In years')
        expect((input(wrapper, 'Name').element as HTMLInputElement).value).toBe('Ada')
      })

      it('writes input back to the form and shows validation errors', async () => {
        const { wrapper, state: form } = mountForm()

        await input(wrapper, 'Name').setValue('')
        expect(form.model.name).toBe('')
        expect(await form.validate()).toBe(false)
        // Libraries may debounce or animate error messages.
        await vi.waitFor(() => expect(wrapper.text()).toContain('Name is required'))

        await input(wrapper, 'Name').setValue('Bob')
        await vi.waitFor(() => expect(wrapper.text()).not.toContain('Name is required'))
      })

      it('shows a form in sections and goes to the first field with an error', async () => {
        const { wrapper, state: form } = mountWith(() => {
          const form = useForm({ schema, initialValues: { name: 'Ada' } })
          const sections = [formSection(form, ['age', 'status']), formSection(form, ['name'])]
          return {
            state: form,
            render: () => h('div', [...sections.map((section) => h(HsProForm, { form: section }))])
          }
        })
        await flush()
        expect(wrapper.findAll('[data-prop]').map((row) => row.attributes('data-prop'))).toEqual([
          'status',
          'age',
          'name'
        ])

        await input(wrapper, 'Name').setValue('')
        expect(await form.submit()).toBe(false)
        expect(await focusFirstError(form, wrapper.element)).toBe(true)
        expect(document.activeElement).toBe(input(wrapper, 'Name').element)
      })

      it('marks required fields, except in readonly mode', async () => {
        const editable = mountForm()
        const readonly = mountForm({ readonly: true })

        expect(driver.isMarkedRequired(editable.wrapper, 'name')).toBe(true)
        expect(driver.isMarkedRequired(editable.wrapper, 'age')).toBe(false)
        expect(driver.isMarkedRequired(readonly.wrapper, 'name')).toBe(false)
      })

      it('renders display text in readonly mode', async () => {
        const { wrapper } = mountForm({ readonly: true })
        await flush()

        expect(wrapper.find('input').exists()).toBe(false)
        expect(wrapper.text()).toContain('Active')
        expect(wrapper.text()).not.toContain('In years')
      })

      it('keeps an upload out of the record the form moves on to', async () => {
        const finish: Array<(item: { name: string }) => void> = []
        const upload = () => new Promise<{ name: string }>((resolve) => finish.push(resolve))
        const { wrapper, state: form } = mountWith(
          () => {
            const form = useForm({
              schema: defineSchema<{ id?: number; photos?: unknown[] }>([
                { prop: 'photos', label: 'Photos', valueType: 'upload' }
              ])
            })
            return { state: form, render: () => h(HsProForm, { form }) }
          },
          { upload }
        )
        const pick = async (name: string) => {
          const picker = wrapper.find('input[type="file"]')
          Object.defineProperty(picker.element, 'files', {
            value: [new File(['x'], name)],
            configurable: true
          })
          await picker.trigger('change')
          await vi.waitFor(() => expect(wrapper.text()).toContain(name))
        }

        form.reset({ id: 1 })
        await flush()
        await pick('a.pdf')
        form.reset({ id: 2 })
        await flush()
        expect(wrapper.text()).not.toContain('a.pdf')
        finish[0]({ name: 'a.pdf' })
        await flush()
        expect(form.getPayload()).toEqual({ id: 2 })

        // The control of the new record works as usual.
        await pick('b.pdf')
        finish[1]({ name: 'b.pdf' })
        await vi.waitFor(() =>
          expect(form.model.photos).toEqual([expect.objectContaining({ name: 'b.pdf' })])
        )
      })

      it('holds the form back while a file is not in its value', async () => {
        const settle: Array<{ resolve: (item: { name: string }) => void; reject: () => void }> = []
        const upload = () =>
          new Promise<{ name: string }>((resolve, reject) =>
            settle.push({ resolve, reject: () => reject(new Error('500')) })
          )
        const save = vi.fn()
        const { wrapper, state: form } = mountWith(
          () => {
            const form = useForm({
              schema: defineSchema<{ photos?: unknown[] }>([
                { prop: 'photos', label: 'Photos', valueType: 'upload' }
              ])
            })
            return { state: form, render: () => h(HsProForm, { form }) }
          },
          { upload }
        )
        const picker = wrapper.find('input[type="file"]')
        Object.defineProperty(picker.element, 'files', {
          value: [new File(['x'], 'a.pdf')],
          configurable: true
        })
        await picker.trigger('change')

        expect(await form.submit(save)).toBe(false)
        await vi.waitFor(() => expect(wrapper.text()).toContain('Files are still uploading'))

        // A failed file would be left out just the same.
        settle[0].reject()
        await vi.waitFor(() => expect(wrapper.text()).toContain('Retry or remove the files'))
        expect(wrapper.text()).not.toContain('Files are still uploading')
        expect(await form.submit(save)).toBe(false)

        const buttons = [...document.body.querySelectorAll('button')]
        buttons.find((button) => button.textContent?.trim() === 'Retry')!.click()
        await vi.waitFor(() => expect(settle).toHaveLength(2))
        settle[1].resolve({ name: 'a.pdf' })
        await vi.waitFor(() => expect(wrapper.text()).not.toContain('Retry or remove the files'))
        expect(await form.submit(save)).toBe(true)
        expect(save).toHaveBeenCalledExactlyOnceWith({
          photos: [expect.objectContaining({ name: 'a.pdf' })]
        })
      })

      it('lets a field slot replace the control', async () => {
        const { wrapper, state: form } = mountForm(
          {},
          {
            'field-name': ({ value, setValue }: { value: string; setValue: (v: string) => void }) =>
              h(
                'button',
                { type: 'button', onClick: () => setValue(`${value}!`) },
                `custom ${value}`
              )
          }
        )
        await wrapper.find('button').trigger('click')

        expect(form.model.name).toBe('Ada!')
        expect(wrapper.text()).toContain('custom Ada!')
      })
    })

    describe('sub tables in forms and details', () => {
      interface Order {
        customer: string
        items: Array<{ name: string; qty: number | null; unit: string }>
      }
      const itemColumns = defineSchema<Order['items'][number]>([
        { prop: 'name', label: 'Item', rules: [{ required: true }] },
        {
          prop: 'qty',
          label: 'Qty',
          valueType: 'number',
          defaultValue: 1,
          transform: (value) => ({ quantity: value })
        },
        {
          prop: 'unit',
          label: 'Unit',
          valueType: 'select',
          options: [
            { label: 'Box', value: 'box' },
            { label: 'Piece', value: 'pc' }
          ]
        }
      ])
      const orderSchema = defineSchema<Order>([
        { prop: 'customer', label: 'Customer' },
        {
          prop: 'items',
          label: 'Items',
          valueType: 'subTable',
          columns: itemColumns,
          defaultValue: [],
          // Like other fields, an empty value only fails `required`; `min` counts filled rows.
          rules: [{ required: true }, { max: 3 }]
        }
      ])

      function mountOrder(initialValues: Partial<Order>) {
        return mountWith(() => {
          const form = useForm({ schema: orderSchema, initialValues })
          return { state: form, render: () => h(HsProForm, { form }) }
        })
      }

      it('validates the rows, then every cell, and submits transformed rows', async () => {
        const empty = mountOrder({ customer: 'Ada' })
        expect(await empty.state.validate()).toBe(false)
        await vi.waitFor(() => expect(empty.wrapper.text()).toContain('Items is required'))

        const { wrapper, state: form } = mountOrder({
          customer: 'Ada',
          items: [{ name: '', qty: 2, unit: 'box' }]
        })
        expect(await form.validate()).toBe(false)
        await vi.waitFor(() => expect(wrapper.text()).toContain('Item is required'))
        expect(form.errors).toMatchObject({ 'items.0.name': 'Item is required' })
        expect(await focusFirstError(form, wrapper.element)).toBe(true)
        expect(document.activeElement).toBe(input(wrapper, 'Item (row 1)').element)

        await input(wrapper, 'Item (row 1)').setValue('Tea')
        await vi.waitFor(() => expect(wrapper.text()).not.toContain('Item is required'))
        expect(await form.validate()).toBe(true)
        expect(form.getPayload().items).toEqual([{ name: 'Tea', quantity: 2, unit: 'box' }])
      })

      it('shows a sub table read-only in the details', async () => {
        const { wrapper } = mountWith(() => ({
          state: null,
          render: () =>
            h(HsDescriptions, {
              schema: orderSchema,
              data: { customer: 'Ada', items: [{ name: 'Tea', qty: 2, unit: 'box' }] }
            })
        }))
        await flush()

        for (const text of ['Items', 'Item', 'Tea', '2', 'Box'])
          expect(wrapper.text()).toContain(text)
        expect(wrapper.find('input').exists()).toBe(false)
      })
    })

    describe('QueryForm', () => {
      function mountQuery(props: Record<string, unknown> = {}) {
        const onSearch = vi.fn()
        const onReset = vi.fn()
        const result = mountWith(() => {
          const form = useForm({ schema, view: 'query' })
          return {
            state: form,
            render: () => h(HsQueryForm, { form, onSearch, onReset, ...props })
          }
        })
        return { ...result, onSearch, onReset }
      }

      it('searches with the non-empty values and resets to the initial ones', async () => {
        const { wrapper, state: form, onSearch, onReset } = mountQuery()

        await input(wrapper, 'Name').setValue('Ada')
        await button('Search').trigger('click')
        expect(onSearch).toHaveBeenLastCalledWith({ name: 'Ada' })

        await button('Reset').trigger('click')
        expect(form.model.name).toBeUndefined()
        expect(onReset).toHaveBeenLastCalledWith({})
      })

      it('searches when the form is submitted, e.g. by Enter', async () => {
        const { wrapper, onSearch } = mountQuery()

        await wrapper.find('form').trigger('submit')
        expect(onSearch).toHaveBeenCalledWith({})
      })

      it('collapses extra fields behind an expand toggle', async () => {
        const { wrapper } = mountQuery({ columns: 2 })

        expect(input(wrapper, 'Name').exists()).toBe(true)
        expect(input(wrapper, 'Age').exists()).toBe(false)
        expect(queryToggle()?.getAttribute('aria-expanded')).toBe('false')
        await new DOMWrapper(queryToggle()!).trigger('click')
        expect(input(wrapper, 'Age').exists()).toBe(true)
        expect(queryToggle()?.getAttribute('aria-expanded')).toBe('true')
        expect(hasButton('Collapse')).toBe(true)
      })

      it('shows no toggle when every field fits', () => {
        mountQuery({ columns: 8 })

        expect(queryToggle()).toBeNull()
      })
    })

    describe('Descriptions', () => {
      it('renders label and display value pairs of the detail view', async () => {
        const { wrapper } = mountWith(() => ({
          state: null,
          render: () =>
            h(
              HsDescriptions,
              { schema, data: rows[0], title: 'Profile' },
              { 'item-age': ({ value }: { value: number }) => `${value} yrs` }
            )
        }))
        await flush()

        for (const text of ['Profile', 'Name', 'Ada', 'Active', '36 yrs', '2026-01-02']) {
          expect(wrapper.text()).toContain(text)
        }
        expect(wrapper.text()).not.toContain('ID')
      })

      it('shows fields depending on the record', async () => {
        const reviewed = defineSchema<{ status: string; reason?: string }>([
          { prop: 'status', label: 'Status' },
          { prop: 'reason', label: 'Reason', visible: ({ status }) => status === 'rejected' }
        ])
        const data = ref({ status: 'rejected', reason: 'Blurred' })
        const { wrapper } = mountWith(() => ({
          state: null,
          render: () => h(HsDescriptions, { schema: reviewed, data: data.value })
        }))
        await flush()
        expect(wrapper.text()).toContain('Blurred')

        data.value = { status: 'approved', reason: 'Blurred' }
        await flush()
        expect(wrapper.text()).not.toContain('Reason')
      })

      it('shows uploaded pictures instead of their names', async () => {
        const photos = [{ name: 'shop.png', url: '/files/shop.png' }]
        const { wrapper } = mountWith(() => ({
          state: null,
          render: () =>
            h(HsDescriptions, {
              schema: defineSchema<{ photos: unknown[]; contract: unknown[] }>([
                {
                  prop: 'photos',
                  label: 'Photos',
                  valueType: 'upload',
                  fieldProps: { listType: 'picture' }
                },
                {
                  prop: 'contract',
                  label: 'Contract',
                  valueType: 'upload',
                  detail: { format: () => 'signed' }
                }
              ]),
              data: { photos, contract: photos }
            })
        }))
        await flush()

        expect(wrapper.find('a[href="/files/shop.png"] img').attributes('alt')).toBe('shop.png')
        expect(wrapper.text()).toContain('signed')
      })
    })

    describe('ModalForm', () => {
      function mountModal(props: Record<string, unknown> = {}) {
        const open = ref(true)
        const submit = vi.fn()
        const onSuccess = vi.fn()
        const result = mountWith(() => {
          const form = useForm({ schema, initialValues: { name: 'Ada' } })
          return {
            state: form,
            render: () =>
              h(HsModalForm, {
                form,
                open: open.value,
                title: 'Edit user',
                submit,
                onSuccess,
                'onUpdate:open': (value: boolean) => (open.value = value),
                ...props
              })
          }
        })
        return { ...result, open, submit, onSuccess }
      }

      it('renders nothing while closed', async () => {
        mountModal({ open: false })
        await flush()

        expect(document.body.textContent).not.toContain('Edit user')
      })

      it('submits the validated payload, reports success and closes', async () => {
        const { open, submit, onSuccess } = mountModal()
        await flush()
        expect(document.body.textContent).toContain('Edit user')

        await button('Submit').trigger('click')
        await flush()

        const payload = { name: 'Ada', status: '1', age: undefined }
        expect(submit).toHaveBeenCalledWith(payload)
        expect(onSuccess).toHaveBeenCalledWith(payload)
        expect(open.value).toBe(false)
      })

      it('stays open on validation errors or a failing submit', async () => {
        const { state: form, open, submit } = mountModal()
        await flush()

        form.setValue('name', '')
        await button('Submit').trigger('click')
        await flush()
        expect(submit).not.toHaveBeenCalled()
        await vi.waitFor(() => expect(document.body.textContent).toContain('Name is required'))

        form.setValue('name', 'Ada')
        submit.mockRejectedValueOnce(new Error('409'))
        await button('Submit').trigger('click')
        await flush()
        expect(open.value).toBe(true)
      })

      it('leaves a dialog opened during a slow save open', async () => {
        const { open, submit, onSuccess } = mountModal()
        let finish: () => void = () => undefined
        submit.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)))
        await flush()

        await button('Submit').trigger('click')
        await flush()
        open.value = false
        await flush()
        open.value = true
        await flush()
        finish()
        await flush()

        expect(onSuccess).toHaveBeenCalledTimes(1)
        expect(open.value).toBe(true)
      })

      it('exposes the title as the accessible name of the dialog', async () => {
        mountModal()
        await flush()

        expect(dialogName(document.body.querySelector('[role="dialog"]'))).toBe('Edit user')
      })

      it('renders as a drawer named by its title, submitting the same way', async () => {
        const { open, submit } = mountModal({ placement: 'drawer' })
        await flush()

        const drawer = dialogNamed('Edit user')
        if (adapter.platform === 'pc') expect(driver.isDrawer!(drawer)).toBe(true)
        await button('Submit', drawer).trigger('click')
        await flush()
        expect(submit).toHaveBeenCalled()
        expect(open.value).toBe(false)
      })

      it('closes from the cancel button', async () => {
        const { open } = mountModal()
        await flush()
        await button('Cancel').trigger('click')
        expect(open.value).toBe(false)
      })

      it('offers only Close when readonly', async () => {
        mountModal({ readonly: true })
        await flush()
        expect(hasButton('Close')).toBe(true)
        expect(hasButton('Submit')).toBe(false)
      })
    })

    describe('StatusSwitch', () => {
      function mountSwitch(request: (value: unknown) => Promise<unknown>, confirmed = true) {
        const message = vi.fn()
        const confirm = vi.fn(async () => confirmed)
        const onChange = vi.fn()
        const result = mountWith(
          () => ({
            state: null,
            render: () =>
              h(HsStatusSwitch, {
                modelValue: '0',
                activeValue: '0',
                inactiveValue: '1',
                label: 'Ada enabled',
                name: 'Ada',
                entity: 'user',
                request,
                onChange
              })
          }),
          { feedback: { message, confirm } }
        )
        const checked = () =>
          result.wrapper.find('[role="switch"]').attributes('aria-checked') === 'true'
        return { ...result, message, confirm, onChange, checked }
      }

      it('confirms, shows the new state at once and saves it', async () => {
        let finish!: () => void
        const request = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
        const { wrapper, confirm, message, onChange, checked } = mountSwitch(request)
        expect(checked()).toBe(true)

        await wrapper.trigger('click')
        await flush()
        expect(confirm).toHaveBeenCalledWith(
          expect.objectContaining({ content: 'Are you sure you want to disable user "Ada"?' })
        )
        expect(request).toHaveBeenCalledWith('1')
        expect(checked()).toBe(false)

        finish()
        await flush()
        expect(onChange).toHaveBeenCalledWith('1')
        expect(message).toHaveBeenCalledWith({ type: 'success', content: 'Done: disable' })
        expect(checked()).toBe(false)
      })

      it('goes back when saving fails', async () => {
        const { wrapper, onChange, checked } = mountSwitch(async () => {
          throw new Error('500')
        })

        await wrapper.trigger('click')
        await flush()
        await vi.waitFor(() => expect(checked()).toBe(true))
        expect(onChange).not.toHaveBeenCalled()
      })

      it('keeps its state when the confirmation is cancelled', async () => {
        const request = vi.fn(async () => undefined)
        const { wrapper, checked } = mountSwitch(request, false)

        await wrapper.trigger('click')
        await flush()
        expect(request).not.toHaveBeenCalled()
        expect(checked()).toBe(true)
      })

      it('names the switch', () => {
        const { wrapper } = mountSwitch(async () => undefined)
        const named = [wrapper.element, ...wrapper.element.querySelectorAll('*')].some((element) =>
          namesOf(element).includes('Ada enabled')
        )

        expect(named).toBe(true)
      })
    })

    describe('CrudForm', () => {
      function mountForm(props: Record<string, unknown> = {}, detail = vi.fn(async () => rows[0])) {
        const message = vi.fn()
        const onSaved = vi.fn()
        const onCancel = vi.fn()
        const api = {
          list: vi.fn(async () => ({ rows, total: rows.length })),
          detail,
          create: vi.fn(async () => undefined),
          update: vi.fn(async () => undefined)
        }
        const result = mountWith(
          () => ({
            state: null,
            render: () =>
              h(HsCrudForm, { schema, api, entity: 'user', onSaved, onCancel, ...props })
          }),
          { feedback: { message } }
        )
        return { ...result, api, message, onSaved, onCancel }
      }

      it('creates a record on a page of its own', async () => {
        const { wrapper, api, message, onSaved } = mountForm()
        await flush()

        expect(wrapper.find('h2').text()).toBe('New user')
        await input(wrapper, 'Name').setValue('Lin')
        await button('Submit').trigger('click')
        await flush()
        expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ name: 'Lin' }))
        expect(message).toHaveBeenCalledWith({ type: 'success', content: 'Created' })
        expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ name: 'Lin' }))
      })

      it('loads the record from its key and updates it', async () => {
        const { wrapper, api } = mountForm({ record: { id: 1 } })

        await vi.waitFor(() =>
          expect((input(wrapper, 'Name').element as HTMLInputElement).value).toBe('Ada')
        )
        expect(api.detail).toHaveBeenCalledWith({ id: 1 })
        expect(wrapper.find('h2').text()).toBe('Edit user')
        await button('Submit').trigger('click')
        await flush()
        expect(api.update).toHaveBeenCalledWith(expect.objectContaining({ id: 1, name: 'Ada' }))
      })

      it('shows the detail view read-only and closes', async () => {
        const { wrapper, onCancel } = mountForm({ record: rows[0], readonly: true })

        await vi.waitFor(() => expect(wrapper.text()).toContain('Active'))
        expect(wrapper.find('input').exists()).toBe(false)
        expect(hasButton('Submit')).toBe(false)
        await button('Close').trigger('click')
        expect(onCancel).toHaveBeenCalled()
      })

      it('shows formatted details', async () => {
        const { wrapper } = mountForm({
          schema: formattedSchema,
          record: rows[0],
          readonly: true
        })

        await vi.waitFor(() => expect(wrapper.text()).toContain('Ada (1)'))
        expectFormatted(wrapper.element.textContent)
      })

      it('offers to reload when the record fails to load', async () => {
        const detail = vi.fn().mockRejectedValueOnce(new Error('500')).mockResolvedValue(rows[0])
        const { wrapper } = mountForm({ record: { id: 1 } }, detail)

        await vi.waitFor(() => expect(wrapper.text()).toContain('Failed to load'))
        await button('Reload').trigger('click')
        await vi.waitFor(() =>
          expect((input(wrapper, 'Name').element as HTMLInputElement).value).toBe('Ada')
        )
      })
    })

    describe.runIf(adapter.platform === 'mobile')('ProList', () => {
      function mountList(
        options: { pages?: User[][]; failures?: number } = {},
        slots = {},
        props: Record<string, unknown> = {}
      ) {
        const pages = options.pages ?? [[rows[0]], [rows[1]]]
        let failures = options.failures ?? 0
        const request = vi.fn(async ({ pageNum }: Record<string, unknown>) => {
          if (failures > 0) {
            failures--
            throw new Error('500')
          }
          return { rows: pages[Number(pageNum) - 1] ?? [], total: pages.flat().length }
        })
        const result = mountWith(() => {
          const list = useList<User>({ request, pageSize: 1 })
          return {
            state: list,
            render: () => h(HsProList, { list, schema, titleProp: 'name', ...props }, slots)
          }
        })
        return { ...result, request }
      }

      const pagesRequested = (request: { mock: { calls: Array<[Record<string, unknown>]> } }) =>
        request.mock.calls.map(([params]) => params.pageNum)

      it('renders a card per row with a title and labelled values', async () => {
        const { wrapper } = mountList()

        await vi.waitFor(() => expect(wrapper.text()).toContain('Ada'))
        for (const text of ['Status', 'Active', 'Joined', '2026-01-02']) {
          expect(wrapper.text()).toContain(text)
        }
      })

      it('loads more pages until finished', async () => {
        const { wrapper, request } = mountList()
        await vi.waitFor(() => expect(wrapper.text()).toContain('Ada'))

        await driver.loadMore!(wrapper)
        await vi.waitFor(() => expect(wrapper.text()).toContain('Grace'))
        await vi.waitFor(() => expect(wrapper.text()).toContain('No more data'))
        expect(pagesRequested(request)).toEqual([1, 2])
      })

      it('reloads the first page on pull to refresh', async () => {
        const { wrapper, request } = mountList()
        await vi.waitFor(() => expect(wrapper.text()).toContain('Ada'))

        await driver.pullRefresh!(wrapper)
        await vi.waitFor(() => expect(pagesRequested(request)).toEqual([1, 1]))
        expect(wrapper.text()).toContain('Ada')
      })

      it('retries when the error text is tapped', async () => {
        const { wrapper } = mountList({ failures: 1 })
        await vi.waitFor(() => expect(wrapper.text()).toContain('Failed to load, tap to retry'))

        // The innermost element carrying the text is the one users tap.
        const error = wrapper
          .findAll('div, p, span')
          .filter((el) => el.text() === 'Failed to load, tap to retry')
          .at(-1)
        await error!.trigger('click')
        await vi.waitFor(() => expect(wrapper.text()).toContain('Ada'))
      })

      it('shows the empty text without rows', async () => {
        const { wrapper } = mountList({ pages: [[]] })

        await vi.waitFor(() => expect(wrapper.text()).toContain('No data'))
        expect(wrapper.text()).not.toContain('No more data')
      })

      it('renders cell and actions slots', async () => {
        const { wrapper } = mountList(
          { pages: [rows] },
          {
            'cell-name': ({ value }: { value: string }) => value.toUpperCase(),
            actions: ({ row }: { row: User }) => h('button', `Edit ${row.id}`)
          }
        )

        await vi.waitFor(() => expect(wrapper.text()).toContain('GRACE'))
        expect(hasButton('Edit 1')).toBe(true)
        expect(hasButton('Edit 2')).toBe(true)
      })
    })

    describe.runIf(adapter.platform === 'pc')('ProTable', () => {
      function mountTable(
        slots = {},
        props: Record<string, unknown> = {},
        data: Array<User & { children?: User[] }> = rows
      ) {
        const request = vi.fn(async ({ pageNum }: Record<string, unknown>) => ({
          rows: pageNum === 1 ? data : [],
          total: 42
        }))
        const result = mountWith(() => {
          const table = useTable<User>({ request })
          return { state: table, render: () => h(HsProTable, { table, schema, ...props }, slots) }
        })
        return { ...result, request }
      }

      it('renders headers and formatted cells for the table view', async () => {
        const { wrapper } = mountTable()
        await flush()

        for (const text of [
          'ID',
          'Name',
          'Status',
          'Joined',
          'Ada',
          'Grace',
          'Active',
          'Disabled'
        ]) {
          expect(wrapper.text()).toContain(text)
        }
      })

      it('renders cell and actions slots', async () => {
        const { wrapper } = mountTable({
          'cell-name': ({ value }: { value: string }) => value.toUpperCase(),
          actions: ({ row }: { row: User }) => h('button', `Edit ${row.id}`)
        })
        await flush()

        expect(wrapper.text()).toContain('ADA')
        expect(wrapper.text()).toContain('Actions')
        expect(hasButton('Edit 2')).toBe(true)
      })

      it('shows the total from the kit locale, or no pagination when disabled', async () => {
        const paged = mountTable()
        const plain = mountTable({}, { pagination: false })
        await flush()

        expect(paged.wrapper.text()).toContain('42 in total')
        expect(plain.wrapper.text()).not.toContain('42 in total')
      })

      it.each([
        ['a key name', 'id'],
        ['a key function', (row: User) => `user-${row.id}`]
      ])('reports selected rows with %s', async (_, rowKey) => {
        const onSelectionChange = vi.fn()
        const { wrapper } = mountTable({}, { selection: true, rowKey, onSelectionChange })
        await flush()

        const boxes = wrapper.findAll('tbody input[type="checkbox"], tbody [role="checkbox"]')
        expect(boxes).toHaveLength(2)
        await boxes[1].trigger('click')
        expect(onSelectionChange).toHaveBeenLastCalledWith([rows[1]])
      })

      it('clears the selection when the rows change', async () => {
        const onSelectionChange = vi.fn()
        const { wrapper } = mountTable({}, { selection: true, onSelectionChange })
        await flush()
        await wrapper
          .findAll('tbody input[type="checkbox"], tbody [role="checkbox"]')[1]
          .trigger('click')
        expect(onSelectionChange).toHaveBeenLastCalledWith([rows[1]])

        // Batch actions must not act on rows the user no longer sees, nor on return to them.
        await driver.changePage!(wrapper, 2)
        await flush()
        expect(onSelectionChange).toHaveBeenLastCalledWith([])
        await driver.changePage!(wrapper, 1)
        await flush()
        expect(
          wrapper.findAll(
            'tbody input[type="checkbox"]:checked, tbody [role="checkbox"][aria-checked="true"]'
          )
        ).toHaveLength(0)
      })

      it('sorts sortable columns through the controller and marks the sorted header', async () => {
        const { wrapper, request, state: table } = mountTable()
        await flush()
        await driver.changePage!(wrapper, 2)
        await flush()

        await driver.sortBy!(wrapper, 'joined', 'desc')
        await flush()
        expect(table.sort).toEqual({ prop: 'joined', order: 'desc' })
        expect(request).toHaveBeenLastCalledWith(
          expect.objectContaining({ pageNum: 1, orderByColumn: 'joined', isAsc: 'desc' }),
          expect.anything()
        )
        await vi.waitFor(() =>
          expect(wrapper.find('th[aria-sort="descending"]').text()).toContain('Joined')
        )

        await driver.sortBy!(wrapper, 'joined', null)
        await flush()
        expect(table.sort).toBeUndefined()
        expect(wrapper.find('th[aria-sort="descending"]').exists()).toBe(false)
      })

      it('reflects a sort set on the controller', async () => {
        const { wrapper, state: table } = mountTable()
        await flush()

        await table.setSort({ prop: 'age', order: 'asc' })
        await flush()
        await vi.waitFor(() =>
          expect(wrapper.find('th[aria-sort="ascending"]').text()).toContain('Age')
        )
      })

      it('shows only the given columns, in their order', async () => {
        const { wrapper } = mountTable({}, { columns: ['name', 'id'] })
        await flush()

        expect(headers(wrapper)).toEqual(['Name', 'ID'])
      })

      it('renders a summary row formatted like its columns', async () => {
        // One row only, so the summary is the only place reading 99 and Disabled.
        const summary = vi.fn(() => ({ age: 99, status: '0' }))
        const { wrapper } = mountTable({}, { summary }, [rows[0]])
        await flush()

        await vi.waitFor(() => expect(wrapper.text()).toContain('Disabled'))
        expect(wrapper.text()).toContain('Total')
        expect(wrapper.text()).toContain('99')
        expect(summary).toHaveBeenLastCalledWith([rows[0]])
      })

      it('shows child rows of tree data', async () => {
        const tree = [{ ...rows[0], children: [{ ...rows[1], id: 3, name: 'Lin' }] }]
        const { wrapper } = mountTable({}, { defaultExpandAll: true, pagination: false }, tree)
        await flush()

        await vi.waitFor(() => expect(wrapper.text()).toContain('Lin'))
        const names = wrapper
          .findAll('tbody tr')
          .filter((row) => (row.element as HTMLElement).style.display !== 'none')
        expect(names.map((row) => row.text()).join('|')).toMatch(/Ada.*\|.*Lin/)
      })

      it.each(['small', 'large'] as const)('renders %s density', async (size) => {
        const { wrapper } = mountTable({}, { size })
        await flush()

        expect(driver.tableSize!(wrapper)).toBe(size)
      })

      it('pages through the controller and shows the empty text', async () => {
        const { wrapper, request } = mountTable()
        await flush()

        await driver.changePage!(wrapper, 2)
        await flush()
        expect(request).toHaveBeenLastCalledWith(
          expect.objectContaining({ pageNum: 2 }),
          expect.anything()
        )
        expect(wrapper.text()).toContain('No data')
      })
    })
    describe.runIf(adapter.platform === 'pc')('TableToolbar', () => {
      function mountToolbar() {
        const request = vi.fn(async () => ({ rows, total: rows.length }))
        const result = mountWith(() => {
          const table = useTable<User>({ request })
          const settings = useTableSettings(schema)
          return {
            state: { table, settings },
            render: () =>
              h(
                HsProTable,
                { table, schema, columns: settings.columns, size: settings.size },
                {
                  toolbar: () => h(HsTableToolbar, { table, settings }, () => h('button', 'Create'))
                }
              )
          }
        })
        return { ...result, request }
      }

      it('refreshes the table', async () => {
        const { request } = mountToolbar()
        await flush()

        await button('Refresh').trigger('click')
        await flush()
        expect(request).toHaveBeenCalledTimes(2)
        expect(hasButton('Create')).toBe(true)
      })

      it('hides columns from the column settings and resets them', async () => {
        const { wrapper, state } = mountToolbar()
        await flush()

        await button('Columns').trigger('click')
        await flush()
        const panel = dialogNamed('Columns')
        choice(panel, 'Status').click()
        await flush()
        expect(state.settings.columns).not.toContain('status')
        await vi.waitFor(() => expect(headers(wrapper)).not.toContain('Status'))

        await button('Reset', panel).trigger('click')
        await flush()
        await vi.waitFor(() => expect(headers(wrapper)).toContain('Status'))
      })

      it('changes the density', async () => {
        const { wrapper, state } = mountToolbar()
        await flush()

        await button('Density').trigger('click')
        await flush()
        choice(dialogNamed('Density'), 'Compact').click()
        await flush()
        expect(state.settings.size).toBe('small')
        await vi.waitFor(() => expect(driver.tableSize!(wrapper)).toBe('small'))
      })
    })
    describe('CrudPage', () => {
      function mountCrud(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
        const message = vi.fn()
        const confirm = vi.fn(async () => true)
        const api = {
          list: vi.fn(async () => ({ rows, total: rows.length })),
          create: vi.fn(async () => undefined),
          update: vi.fn(async () => undefined),
          remove: vi.fn(async () => undefined),
          import: vi.fn(async () => ({ message: 'Imported 2 users' }))
        }
        const result = mountWith(
          () => ({
            state: null,
            render: () => h(HsCrudPage, { schema, api, entity: 'user', ...props }, slots)
          }),
          { feedback: { message, confirm } }
        )
        return { ...result, api, message, confirm }
      }

      async function loaded(
        props: Record<string, unknown> = {},
        slots: Record<string, unknown> = {}
      ) {
        const page = mountCrud(props, slots)
        await vi.waitFor(() => expect(page.wrapper.text()).toContain('Grace'))
        return page
      }

      async function submitDialog(name: string, submitText = 'Submit') {
        await button(submitText, dialogNamed(name)).trigger('click')
        await flush()
      }

      it('lists the records with the toolbar and row actions', async () => {
        await loaded()

        expect(hasButton('Create')).toBe(true)
        expect(hasButton('Import')).toBe(true)
        expect(hasButton('Delete selected')).toBe(adapter.platform === 'pc')
        for (const tool of ['Refresh', 'Density', 'Columns']) {
          expect(hasButton(tool)).toBe(adapter.platform === 'pc')
        }
        for (const action of ['View', 'Edit', 'Delete']) expect(countButtons(action)).toBe(2)
      })

      it('creates a record from the dialog and reloads', async () => {
        const { api, message } = await loaded()

        await button('Create').trigger('click')
        await flush()
        await input(new DOMWrapper(dialogNamed('New user')), 'Name').setValue('Lin')
        await submitDialog('New user')

        expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ name: 'Lin' }))
        expect(message).toHaveBeenCalledWith({ type: 'success', content: 'Created' })
        await vi.waitFor(() => expect(api.list).toHaveBeenCalledTimes(2))
      })

      it('edits a record prefilled from its row', async () => {
        const { api } = await loaded()

        await button('Edit').trigger('click')
        await flush()
        const name = input(new DOMWrapper(dialogNamed('Edit user')), 'Name')
        expect((name.element as HTMLInputElement).value).toBe('Ada')
        await submitDialog('Edit user')

        expect(api.update).toHaveBeenCalledWith(expect.objectContaining({ id: 1, name: 'Ada' }))
      })

      it('shows a read-only detail dialog', async () => {
        await loaded()

        await button('View').trigger('click')
        await flush()
        const detail = dialogNamed('user details')
        expect(detail.textContent).toContain('Active')
        expect(detail.querySelector('input')).toBeNull()
      })

      it('shows details formatted by the schema, and the editor as they are', async () => {
        await loaded({ schema: formattedSchema })

        await button('View').trigger('click')
        await flush()
        expectFormatted(dialogNamed('user details').textContent)

        await button('Edit').trigger('click')
        await flush()
        const name = input(new DOMWrapper(dialogNamed('Edit user')), 'Name')
        expect((name.element as HTMLInputElement).value).toBe('Ada')
      })

      it('lets a cell write a saved value back into its row', async () => {
        await loaded(
          {},
          {
            // Keeps the name readable: the page counts as loaded once it shows Grace.
            'cell-name': ({ row, update }: { row: User; update: (patch: Partial<User>) => void }) =>
              h('span', [
                row.name,
                h(
                  'button',
                  { type: 'button', onClick: () => update({ name: `${row.name}!` }) },
                  `Rename ${row.id}`
                )
              ])
          }
        )

        await button('Rename 1').trigger('click')
        await flush()
        // Slots may receive a reactive proxy of the row; the update still finds it.
        await button('Edit').trigger('click')
        await flush()
        const name = input(new DOMWrapper(dialogNamed('Edit user')), 'Name')
        expect((name.element as HTMLInputElement).value).toBe('Ada!')
      })

      it('edits in a drawer', async () => {
        const { api } = await loaded({ mode: 'drawer' })

        await button('Edit').trigger('click')
        await flush()
        const drawer = dialogNamed('Edit user')
        if (adapter.platform === 'pc') expect(driver.isDrawer!(drawer)).toBe(true)
        await submitDialog('Edit user')
        expect(api.update).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }))
      })

      it('hands creating, editing and viewing to the host in page mode', async () => {
        const onCreate = vi.fn()
        const onEdit = vi.fn()
        const onView = vi.fn()
        await loaded({ mode: 'page', onCreate, onEdit, onView })

        await button('Create').trigger('click')
        await button('Edit').trigger('click')
        await button('View').trigger('click')
        await flush()
        expect(onCreate).toHaveBeenCalledTimes(1)
        expect(onEdit).toHaveBeenCalledWith(rows[0])
        expect(onView).toHaveBeenCalledWith(rows[0])
        // The toolbar's popovers are dialogs too; none of the record dialogs exists.
        const names = [...document.body.querySelectorAll('[role="dialog"]')].map(dialogName)
        for (const name of ['New user', 'Edit user', 'user details']) {
          expect(names).not.toContain(name)
        }
      })

      it('deletes a record after confirmation', async () => {
        const { api, confirm, message } = await loaded()

        await button('Delete').trigger('click')
        await flush()

        expect(confirm).toHaveBeenCalledWith(
          expect.objectContaining({ content: 'Delete user "Ada"?' })
        )
        expect(api.remove).toHaveBeenCalledWith([rows[0]])
        expect(message).toHaveBeenCalledWith({ type: 'success', content: 'Deleted' })
      })

      it('imports a picked spreadsheet with the options', async () => {
        const { api, message } = await loaded()

        await button('Import').trigger('click')
        await flush()
        const dialog = new DOMWrapper(dialogNamed('Import data'))
        const file = new File(['x'], 'users.xlsx')
        const picker = dialog.find('input[type="file"]')
        Object.defineProperty(picker.element, 'files', { value: [file], configurable: true })
        await picker.trigger('change')
        await vi.waitFor(() => expect(dialog.text()).toContain('users.xlsx'))
        await submitDialog('Import data', 'Import')

        expect(api.import).toHaveBeenCalledWith(file, { updateSupport: false })
        expect(message).toHaveBeenCalledWith({ type: 'success', content: 'Imported 2 users' })
      })
    })
  })
}
