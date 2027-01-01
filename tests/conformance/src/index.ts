import { nextTick } from 'vue'
import { mount, type DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  BUILTIN_VALUE_TYPES,
  type FieldOption,
  type FieldOptionValue,
  type UploadRequest,
  type ValueType
} from '@hotshoe/shared'
import {
  HsField,
  CONTRACT_VERSION,
  createHotshoe,
  type HotshoeOptions,
  type UIAdapter
} from '@hotshoe/vue'
import { defineSchema } from '@hotshoe/core'
import { namesOf } from './a11y'

/**
 * Library-specific mechanics the contract cannot express generically, such as choosing an
 * option inside a popup. Drivers only perform the gesture; the suite asserts the outcome.
 */
export interface AdapterDriver {
  selectOption(wrapper: VueWrapper, value: FieldOptionValue): Promise<void>
  /** PC: clears a `select` through its clear icon. */
  clearSelect?(wrapper: VueWrapper): Promise<void>
  pickDate(wrapper: VueWrapper, value: string): Promise<void>
  pickDateRange(wrapper: VueWrapper, value: [string, string]): Promise<void>
  /** Whether the select field currently shows its loading state. */
  isLoading(wrapper: VueWrapper): boolean
  /** Picks several options of a `multiSelect`, replacing the current ones. */
  selectOptions(wrapper: VueWrapper, values: FieldOptionValue[]): Promise<void>
  pickDatetime(wrapper: VueWrapper, value: string): Promise<void>
  pickDatetimeRange(wrapper: VueWrapper, value: [string, string]): Promise<void>
  pickTime(wrapper: VueWrapper, value: string): Promise<void>
  /** Picks a node of a `treeSelect`, at any depth. */
  pickTreeNode(wrapper: VueWrapper, value: FieldOptionValue): Promise<void>
  /** Picks the leaf at the end of `path` in a `cascader`. */
  pickCascaderPath(wrapper: VueWrapper, path: FieldOptionValue[]): Promise<void>
  /** Types a keyword into a `remoteSelect`'s search; picking uses `selectOption`. */
  searchRemote(wrapper: VueWrapper, keyword: string): Promise<void>
  /** Labels of the options a select-like control currently offers. */
  optionLabels(wrapper: VueWrapper): string[]
  /** Shows a `password` field's value in plain text. */
  revealPassword(wrapper: VueWrapper): Promise<void>
}

const options = [
  { label: 'Alpha', value: 'a' },
  { label: 'Beta', value: 'b' },
  { label: 'Gamma', value: 'c', disabled: true }
]

const departments: FieldOption[] = [
  {
    label: 'Head office',
    value: 'hq',
    children: [
      { label: 'Sales', value: 'sales' },
      { label: 'R&D', value: 'rd', children: [{ label: 'Platform', value: 'platform' }] }
    ]
  },
  { label: 'Branch', value: 'branch' }
]

const regions: FieldOption[] = [
  {
    label: 'Guangdong',
    value: '44',
    children: [
      {
        label: 'Shenzhen',
        value: '4403',
        children: [
          { label: 'Nanshan', value: '440305' },
          { label: 'Futian', value: '440304' }
        ]
      }
    ]
  },
  { label: 'Zhejiang', value: '33', children: [{ label: 'Hangzhou', value: '3301' }] }
]

const people: FieldOption[] = [
  { label: 'Ada', value: 1 },
  { label: 'Grace', value: 2 },
  { label: 'Linus', value: 3 }
]

/** A backend search over `people`, answering at once. */
function peopleSearch() {
  return {
    search: vi.fn(async (keyword: string) =>
      people.filter((person) => person.label.toLowerCase().includes(keyword.toLowerCase()))
    ),
    resolve: vi.fn(async (values: FieldOptionValue[]) =>
      people.filter((person) => values.includes(person.value))
    ),
    debounce: 0
  }
}

interface Item {
  name: string
  qty: number | null
  unit: string
}

/** The row fields of the `subTable` tests. */
const itemColumns = defineSchema<Item>([
  { prop: 'name', label: 'Item', rules: [{ required: true }] },
  { prop: 'qty', label: 'Qty', valueType: 'number', defaultValue: 1 },
  {
    prop: 'unit',
    label: 'Unit',
    valueType: 'select',
    defaultValue: 'pc',
    options: [
      { label: 'Box', value: 'box' },
      { label: 'Piece', value: 'pc' }
    ]
  }
])
const items: Item[] = [{ name: 'Tea', qty: 2, unit: 'box' }]

/** Options each value type is mounted with in the shared tests. */
const optionsFor = (type: ValueType) =>
  type === 'treeSelect' ? departments : type === 'cascader' ? regions : options
/** Extra props each value type needs in the shared tests. */
const extraFor = (type: ValueType) => (type === 'subTable' ? { columns: itemColumns } : {})

/**
 * The adapter contract as executable tests. Every UI adapter package runs this suite against
 * itself, so the same schema behaves identically on Element Plus, Naive UI and Vant.
 */
export function runAdapterConformance(createAdapter: () => UIAdapter, driver: AdapterDriver) {
  const adapter = createAdapter()
  const mounted: VueWrapper[] = []

  async function mountField(
    valueType: ValueType,
    props: Record<string, unknown> = {},
    kit: Partial<HotshoeOptions> = {}
  ) {
    const wrapper = mount(HsField, {
      props: { valueType, ...props },
      attachTo: document.body,
      global: { plugins: [createHotshoe({ ...kit, adapter: createAdapter() })] }
    })
    mounted.push(wrapper)
    await nextTick()
    return wrapper
  }

  const updates = (wrapper: VueWrapper) => wrapper.emitted('update:modelValue')
  const lastUpdate = (wrapper: VueWrapper) => updates(wrapper)?.at(-1)?.[0]

  /** Visible text plus the values of native inputs, i.e. what the user reads. */
  const shown = (wrapper: VueWrapper) =>
    [
      wrapper.text(),
      ...wrapper.findAll('input, textarea').map((el) => (el.element as HTMLInputElement).value)
    ].join(' ')

  const hasAccessibleName = (wrapper: VueWrapper, name: string) =>
    [wrapper.element, ...wrapper.element.querySelectorAll('*')].some((element) =>
      namesOf(element).includes(name)
    )

  const choices = (wrapper: VueWrapper, kind: 'radio' | 'checkbox') =>
    wrapper.findAll(`input[type="${kind}"], [role="${kind}"]`)

  const isChecked = (choice: DOMWrapper<Element>) =>
    (choice.element as HTMLInputElement).checked === true ||
    choice.attributes('aria-checked') === 'true'

  afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  })

  describe(`adapter conformance: ${adapter.name}`, () => {
    it('declares its identity and implements every builtin value type', () => {
      expect(adapter.name).toMatch(/\S/)
      expect(adapter.contract).toBe(CONTRACT_VERSION)
      expect(['pc', 'mobile']).toContain(adapter.platform)
      expect(BUILTIN_VALUE_TYPES.filter((type) => !adapter.fields[type])).toEqual([])
      expect(typeof adapter.feedback.message).toBe('function')
      expect(typeof adapter.feedback.confirm).toBe('function')
    })

    it.each(BUILTIN_VALUE_TYPES)('%s exposes the label as an accessible name', async (type) => {
      const wrapper = await mountField(type, {
        label: 'Field name',
        options: optionsFor(type),
        ...extraFor(type)
      })

      expect(hasAccessibleName(wrapper, 'Field name')).toBe(true)
    })

    it.each(BUILTIN_VALUE_TYPES)('%s never writes back an empty model on mount', async (type) => {
      for (const modelValue of [undefined, null]) {
        const wrapper = await mountField(type, {
          modelValue,
          options: optionsFor(type),
          ...extraFor(type)
        })
        expect(updates(wrapper)).toBeUndefined()
      }
    })

    describe.each(['text', 'textarea'] as const)('%s', (type) => {
      const control = (wrapper: VueWrapper) => wrapper.find('input, textarea')

      it('shows the model value and stays controlled from an empty model', async () => {
        const filled = await mountField(type, { modelValue: 'Ada' })
        const empty = await mountField(type, { modelValue: null })

        expect((control(filled).element as HTMLInputElement).value).toBe('Ada')
        expect((control(empty).element as HTMLInputElement).value).toBe('')
        await control(empty).setValue('Grace')
        expect(updates(empty)).toEqual([['Grace']])
      })

      it('shows the placeholder only when one is given', async () => {
        const withPlaceholder = await mountField(type, { placeholder: 'Your name' })
        const without = await mountField(type)

        expect(withPlaceholder.html()).toContain('Your name')
        expect(without.text()).toBe('')
        expect(control(without).attributes('placeholder') ?? '').toBe('')
      })

      it('disables the native control', async () => {
        const wrapper = await mountField(type, { disabled: true })

        expect((control(wrapper).element as HTMLInputElement).disabled).toBe(true)
      })

      it('renders display text instead of a control when readonly', async () => {
        const filled = await mountField(type, { modelValue: 'Ada', readonly: true })
        const empty = await mountField(type, { readonly: true })

        expect(control(filled).exists()).toBe(false)
        expect(filled.text()).toBe('Ada')
        expect(empty.text()).toBe('-')
      })

      it('passes fieldProps through to the native component', async () => {
        const wrapper = await mountField(type, { fieldProps: { 'data-pass': 'yes' } })

        expect(wrapper.find('[data-pass="yes"]').exists()).toBe(true)
      })
    })

    describe('number', () => {
      it('shows numbers and emits numbers, or null once cleared', async () => {
        const wrapper = await mountField('number', { modelValue: 42 })
        const input = wrapper.find('input')

        expect((input.element as HTMLInputElement).value).toBe('42')
        await input.setValue('7')
        expect(lastUpdate(wrapper)).toBe(7)
        await input.setValue('')
        await input.trigger('change')
        expect(lastUpdate(wrapper)).toBeNull()
      })

      it('renders display text when readonly', async () => {
        const wrapper = await mountField('number', { modelValue: 0, readonly: true })

        expect(wrapper.find('input').exists()).toBe(false)
        expect(wrapper.text()).toBe('0')
      })
    })

    describe('switch', () => {
      it.each([true, false, undefined, null])('reflects a %s model', async (modelValue) => {
        const wrapper = await mountField('switch', { modelValue })

        expect(wrapper.find('[role="switch"]').attributes('aria-checked')).toBe(
          String(modelValue === true)
        )
      })

      it('emits the toggled value when clicked', async () => {
        const wrapper = await mountField('switch', { modelValue: false })

        await wrapper.trigger('click')
        expect(updates(wrapper)).toEqual([[true]])
      })

      it('does not toggle when disabled or readonly', async () => {
        const disabled = await mountField('switch', { modelValue: false, disabled: true })
        const readonly = await mountField('switch', { modelValue: false, readonly: true })

        await disabled.trigger('click')
        await readonly.trigger('click')
        expect(updates(disabled)).toBeUndefined()
        expect(updates(readonly)).toBeUndefined()
      })
    })

    describe('select', () => {
      it('shows the label of the selected option', async () => {
        const wrapper = await mountField('select', { modelValue: 'b', options })

        expect(shown(wrapper)).toContain('Beta')
      })

      it.skipIf(!driver.clearSelect)('emits null, not undefined, once cleared', async () => {
        const wrapper = await mountField('select', {
          modelValue: 'a',
          options,
          fieldProps: { clearable: true }
        })

        await driver.clearSelect!(wrapper)
        // JSON drops `undefined`, and the backend would keep the old value.
        expect(lastUpdate(wrapper)).toBeNull()
      })

      it('emits the picked option value', async () => {
        const wrapper = await mountField('select', { modelValue: 'a', options })

        await driver.selectOption(wrapper, 'b')
        expect(lastUpdate(wrapper)).toBe('b')
      })

      it('shows a loading state while options load', async () => {
        const loading = await mountField('select', { options: [], loading: true })
        const idle = await mountField('select', { options })

        expect(driver.isLoading(loading)).toBe(true)
        expect(driver.isLoading(idle)).toBe(false)
      })

      it('renders the option label when readonly', async () => {
        const wrapper = await mountField('select', { modelValue: 'b', options, readonly: true })

        expect(wrapper.text()).toBe('Beta')
      })
    })

    describe.each(['radio', 'checkbox'] as const)('%s', (type) => {
      const value = (picked: string[]) => (type === 'radio' ? picked[0] : picked)

      it('renders one control per option and reflects the model', async () => {
        const wrapper = await mountField(type, { modelValue: value(['b']), options })
        const controls = choices(wrapper, type)

        expect(controls).toHaveLength(3)
        expect(controls.map(isChecked)).toEqual([false, true, false])
        expect(wrapper.text()).toContain('Gamma')
      })

      it('emits the new value when an option is clicked', async () => {
        const wrapper = await mountField(type, { modelValue: value(['b']), options })

        await choices(wrapper, type)[0].trigger('click')
        expect(lastUpdate(wrapper)).toEqual(type === 'radio' ? 'a' : ['b', 'a'])
      })

      it('ignores clicks while disabled', async () => {
        const wrapper = await mountField(type, { modelValue: value([]), options, disabled: true })

        await choices(wrapper, type)[0].trigger('click')
        expect(updates(wrapper)).toBeUndefined()
      })

      it('renders option labels when readonly', async () => {
        const wrapper = await mountField(type, {
          modelValue: value(['a', 'b']),
          options,
          readonly: true
        })

        expect(choices(wrapper, type)).toHaveLength(0)
        expect(wrapper.text()).toBe(type === 'radio' ? 'Alpha' : 'Alpha, Beta')
      })
    })

    describe('date', () => {
      it('shows the date and emits YYYY-MM-DD strings', async () => {
        const wrapper = await mountField('date', { modelValue: '2026-10-17' })

        expect(shown(wrapper)).toContain('2026-10-17')
        await driver.pickDate(wrapper, '2026-10-18')
        expect(lastUpdate(wrapper)).toBe('2026-10-18')
      })

      it('renders the date when readonly', async () => {
        const wrapper = await mountField('date', { modelValue: '2026-10-17', readonly: true })

        expect(wrapper.text()).toBe('2026-10-17')
      })
    })

    describe('upload', () => {
      const pdf = (name: string) => new File(['%PDF'], name, { type: 'application/pdf' })
      const files = [
        { name: 'a.pdf', url: '/files/a.pdf' },
        { name: 'b.pdf', url: '/files/b.pdf' }
      ]
      const english = (upload?: UploadRequest, message = vi.fn()) => ({
        locale: { locale: 'en-US' },
        upload,
        feedback: { message }
      })

      async function pick(wrapper: VueWrapper, picked: File[]) {
        const input = wrapper.find('input[type="file"]')
        Object.defineProperty(input.element, 'files', { value: picked, configurable: true })
        await input.trigger('change')
      }

      const buttonNamed = (name: string) =>
        [...document.body.querySelectorAll('button')].find(
          (button) => (button.getAttribute('aria-label') ?? button.textContent?.trim()) === name
        )

      it('lists the uploaded files by name', async () => {
        const wrapper = await mountField('upload', { modelValue: files }, english())

        expect(wrapper.text()).toContain('a.pdf')
        expect(wrapper.text()).toContain('b.pdf')
      })

      it('uploads picked files and emits them after the existing ones', async () => {
        const upload = vi.fn(async (file: File) => ({
          name: file.name,
          url: `/files/${file.name}`
        }))
        const wrapper = await mountField(
          'upload',
          { modelValue: files.slice(0, 1) },
          english(upload)
        )

        await pick(wrapper, [pdf('c.pdf')])
        await vi.waitFor(() =>
          expect(lastUpdate(wrapper)).toEqual([
            files[0],
            expect.objectContaining({ name: 'c.pdf', url: '/files/c.pdf' })
          ])
        )
      })

      it('reports files outside the limits and never uploads them', async () => {
        const upload = vi.fn(async (file: File) => ({ name: file.name }))
        const message = vi.fn()
        const wrapper = await mountField(
          'upload',
          { modelValue: files.slice(0, 1), fieldProps: { accept: '.pdf', maxCount: 2 } },
          english(upload, message)
        )

        await pick(wrapper, [pdf('x.exe'), pdf('c.pdf'), pdf('d.pdf')])
        await vi.waitFor(() => expect(upload).toHaveBeenCalledTimes(1))
        expect(upload.mock.calls[0][0].name).toBe('c.pdf')
        expect(message.mock.calls.map(([options]) => options.content)).toEqual([
          'Unsupported file type: x.exe',
          'Upload at most 2 files'
        ])
      })

      it('shows failed uploads and retries them', async () => {
        const upload = vi
          .fn()
          .mockRejectedValueOnce(new Error('500'))
          .mockResolvedValueOnce({ name: 'c.pdf', url: '/files/c.pdf' })
        const wrapper = await mountField('upload', {}, english(upload))

        await pick(wrapper, [pdf('c.pdf')])
        await vi.waitFor(() => expect(wrapper.text()).toContain('Upload failed'))
        buttonNamed('Retry')!.click()
        await vi.waitFor(() =>
          expect(lastUpdate(wrapper)).toEqual([expect.objectContaining({ name: 'c.pdf' })])
        )
      })

      it('removes files through named remove buttons', async () => {
        const wrapper = await mountField('upload', { modelValue: files }, english())

        buttonNamed('Remove a.pdf')!.click()
        await nextTick()
        expect(lastUpdate(wrapper)).toEqual([files[1]])
      })

      it('renders file names when readonly and blocks picking when disabled', async () => {
        const readonly = await mountField(
          'upload',
          { modelValue: files, readonly: true },
          english()
        )
        const disabled = await mountField(
          'upload',
          { modelValue: files, disabled: true },
          english()
        )

        expect(readonly.find('input[type="file"]').exists()).toBe(false)
        expect(readonly.text()).toBe('a.pdf, b.pdf')
        expect((disabled.find('input[type="file"]').element as HTMLInputElement).disabled).toBe(
          true
        )
        expect(buttonNamed('Remove a.pdf')?.disabled).toBe(true)
      })

      it('opens files from the readonly view and shows pictures there', async () => {
        const named = await mountField('upload', { modelValue: files, readonly: true }, english())
        const pictures = await mountField(
          'upload',
          {
            modelValue: [{ name: 'a.png', url: '/files/a.png' }, { name: 'b.png' }],
            readonly: true,
            fieldProps: { listType: 'picture' }
          },
          english()
        )
        const empty = await mountField('upload', { modelValue: [], readonly: true }, english())

        expect(named.findAll('a').map((link) => link.attributes('href'))).toEqual([
          '/files/a.pdf',
          '/files/b.pdf'
        ])
        expect(pictures.find('a img').attributes()).toMatchObject({
          src: '/files/a.png',
          alt: 'a.png'
        })
        expect(pictures.find('a').attributes('href')).toBe('/files/a.png')
        // Without an address there is nothing to show or open but the name.
        expect(pictures.text()).toBe('b.png')
        expect(empty.text()).toBe('-')
      })
    })

    describe('password', () => {
      const control = (wrapper: VueWrapper) => wrapper.find('input')

      it('masks the value in a password input and emits what is typed', async () => {
        const wrapper = await mountField('password', { modelValue: 'secret' })

        expect(control(wrapper).attributes('type')).toBe('password')
        expect((control(wrapper).element as HTMLInputElement).value).toBe('secret')
        await control(wrapper).setValue('s3cret')
        expect(lastUpdate(wrapper)).toBe('s3cret')
      })

      it('reveals the value on request', async () => {
        const wrapper = await mountField('password', { modelValue: 'secret' })

        await driver.revealPassword(wrapper)
        expect(control(wrapper).attributes('type')).toBe('text')
      })

      it('never shows the value when readonly', async () => {
        const filled = await mountField('password', { modelValue: 'secret', readonly: true })
        const empty = await mountField('password', { readonly: true })

        expect(control(filled).exists()).toBe(false)
        expect(filled.text()).toBe('••••••')
        expect(empty.text()).toBe('-')
      })
    })

    describe('multiSelect', () => {
      it('shows the labels of the selected options', async () => {
        const wrapper = await mountField('multiSelect', { modelValue: ['a', 'b'], options })

        expect(shown(wrapper)).toContain('Alpha')
        expect(shown(wrapper)).toContain('Beta')
      })

      it('emits the picked values as an array', async () => {
        const wrapper = await mountField('multiSelect', { modelValue: ['a'], options })

        await driver.selectOptions(wrapper, ['a', 'b'])
        expect(lastUpdate(wrapper)).toEqual(['a', 'b'])
      })

      it('shows a loading state while options load', async () => {
        const wrapper = await mountField('multiSelect', { options: [], loading: true })

        expect(driver.isLoading(wrapper)).toBe(true)
      })

      it('renders the labels when readonly', async () => {
        const wrapper = await mountField('multiSelect', {
          modelValue: ['a', 'b'],
          options,
          readonly: true
        })

        expect(wrapper.text()).toBe('Alpha, Beta')
      })
    })

    describe('datetime', () => {
      it('shows the moment and emits YYYY-MM-DD HH:mm:ss strings', async () => {
        const wrapper = await mountField('datetime', { modelValue: '2026-10-17 09:30:00' })

        expect(shown(wrapper)).toContain('2026-10-17')
        await driver.pickDatetime(wrapper, '2026-10-18 14:05:00')
        expect(lastUpdate(wrapper)).toBe('2026-10-18 14:05:00')
      })

      it('renders the moment when readonly', async () => {
        const wrapper = await mountField('datetime', {
          modelValue: '2026-10-17 09:30:00',
          readonly: true
        })

        expect(wrapper.text()).toBe('2026-10-17 09:30:00')
      })
    })

    describe('datetimeRange', () => {
      const range = ['2026-10-01 08:00:00', '2026-10-31 18:00:00']

      it('shows both ends and emits a [start, end] pair', async () => {
        const wrapper = await mountField('datetimeRange', { modelValue: range })

        expect(shown(wrapper)).toContain('2026-10-01')
        expect(shown(wrapper)).toContain('2026-10-31')
        await driver.pickDatetimeRange(wrapper, ['2026-11-01 09:00:00', '2026-11-30 17:30:00'])
        expect(lastUpdate(wrapper)).toEqual(['2026-11-01 09:00:00', '2026-11-30 17:30:00'])
      })

      it('renders the range when readonly', async () => {
        const wrapper = await mountField('datetimeRange', { modelValue: range, readonly: true })

        expect(wrapper.text()).toBe('2026-10-01 08:00:00 ~ 2026-10-31 18:00:00')
      })
    })

    describe('time', () => {
      it('shows the time and emits HH:mm:ss strings', async () => {
        const wrapper = await mountField('time', { modelValue: '09:30:00' })

        expect(shown(wrapper)).toContain('09:30')
        await driver.pickTime(wrapper, '18:45:00')
        expect(lastUpdate(wrapper)).toBe('18:45:00')
      })

      it('renders the time when readonly', async () => {
        const wrapper = await mountField('time', { modelValue: '09:30:00', readonly: true })

        expect(wrapper.text()).toBe('09:30:00')
      })
    })

    describe('treeSelect', () => {
      it('shows the label of a nested node', async () => {
        const wrapper = await mountField('treeSelect', {
          modelValue: 'platform',
          options: departments
        })

        expect(shown(wrapper)).toContain('Platform')
      })

      it.each(['platform', 'rd'])('emits the value of the picked node %s', async (value) => {
        const wrapper = await mountField('treeSelect', { options: departments })

        await driver.pickTreeNode(wrapper, value)
        expect(lastUpdate(wrapper)).toBe(value)
      })

      it('renders the node label when readonly', async () => {
        const wrapper = await mountField('treeSelect', {
          modelValue: 'rd',
          options: departments,
          readonly: true
        })

        expect(wrapper.text()).toBe('R&D')
      })
    })

    describe('cascader', () => {
      it('shows the path of the picked leaf', async () => {
        const wrapper = await mountField('cascader', {
          modelValue: ['44', '4403', '440305'],
          options: regions
        })

        expect(shown(wrapper)).toContain('Nanshan')
      })

      it('emits the path of values to the picked leaf', async () => {
        const wrapper = await mountField('cascader', { options: regions })

        await driver.pickCascaderPath(wrapper, ['33', '3301'])
        expect(lastUpdate(wrapper)).toEqual(['33', '3301'])
      })

      it('renders the path when readonly', async () => {
        const wrapper = await mountField('cascader', {
          modelValue: ['44', '4403', '440305'],
          options: regions,
          readonly: true
        })

        expect(wrapper.text()).toBe('Guangdong / Shenzhen / Nanshan')
      })
    })

    describe('remoteSelect', () => {
      it('looks up the label of a saved value', async () => {
        const remote = peopleSearch()
        const wrapper = await mountField('remoteSelect', { modelValue: 2, remote })

        await vi.waitFor(() => expect(shown(wrapper)).toContain('Grace'))
        expect(remote.resolve).toHaveBeenCalledWith([2], expect.anything())
      })

      it('searches with what the user types and emits the picked value', async () => {
        const remote = peopleSearch()
        const wrapper = await mountField('remoteSelect', { remote })

        await driver.searchRemote(wrapper, 'li')
        await vi.waitFor(() =>
          expect(remote.search).toHaveBeenLastCalledWith('li', expect.anything())
        )
        await vi.waitFor(() => expect(driver.optionLabels(wrapper)).toEqual(['Linus']))
        await driver.selectOption(wrapper, 3)
        expect(lastUpdate(wrapper)).toBe(3)
      })

      it('renders the looked-up label when readonly', async () => {
        const wrapper = await mountField('remoteSelect', {
          modelValue: 2,
          remote: peopleSearch(),
          readonly: true
        })

        await vi.waitFor(() => expect(wrapper.text()).toBe('Grace'))
      })
    })

    describe('subTable', () => {
      const cell = (wrapper: VueWrapper, name: string) =>
        wrapper.findAll('input').find((input) => namesOf(input.element).includes(name)) ??
        wrapper.find('[data-hotshoe-missing]')
      const buttonNamed = (name: string) =>
        [...document.body.querySelectorAll('button')].find(
          (button) => (button.getAttribute('aria-label') ?? button.textContent?.trim()) === name
        )
      const english = { locale: { locale: 'en-US' } }

      it('names every cell by its column and row and emits new rows when one changes', async () => {
        const original = structuredClone(items)
        const wrapper = await mountField(
          'subTable',
          { modelValue: items, columns: itemColumns },
          english
        )

        const name = cell(wrapper, 'Item (row 1)')
        expect((name.element as HTMLInputElement).value).toBe('Tea')
        await name.setValue('Green tea')
        expect(lastUpdate(wrapper)).toEqual([{ name: 'Green tea', qty: 2, unit: 'box' }])
        expect(items).toEqual(original)
        expect(shown(wrapper)).toContain('Unit')
      })

      it('adds rows with the column defaults and removes them by name', async () => {
        const wrapper = await mountField(
          'subTable',
          { modelValue: items, columns: itemColumns },
          english
        )

        buttonNamed('Add row')!.click()
        await nextTick()
        expect(lastUpdate(wrapper)).toEqual([items[0], { qty: 1, unit: 'pc' }])

        buttonNamed('Remove row 1')!.click()
        await nextTick()
        expect(lastUpdate(wrapper)).toEqual([])
      })

      it('shows the cell errors it is given', async () => {
        const wrapper = await mountField(
          'subTable',
          {
            modelValue: [{ name: '' }],
            columns: itemColumns,
            errors: { '0.name': 'Item is required' }
          },
          english
        )

        expect(wrapper.text()).toContain('Item is required')
      })

      it('renders the rows as text when readonly', async () => {
        const wrapper = await mountField(
          'subTable',
          { modelValue: items, columns: itemColumns, readonly: true },
          english
        )

        expect(wrapper.find('input').exists()).toBe(false)
        for (const text of ['Item', 'Tea', '2', 'Box']) expect(wrapper.text()).toContain(text)
        expect(buttonNamed('Add row')).toBeUndefined()
      })

      it('keeps rows within the limits and stops editing when disabled', async () => {
        const full = await mountField(
          'subTable',
          { modelValue: items, columns: itemColumns, fieldProps: { maxRows: 1, minRows: 1 } },
          english
        )
        expect(buttonNamed('Add row')?.disabled).toBe(true)
        expect(buttonNamed('Remove row 1')?.disabled).toBe(true)
        full.unmount()

        const disabled = await mountField(
          'subTable',
          { modelValue: items, columns: itemColumns, disabled: true },
          english
        )
        expect(buttonNamed('Add row')).toBeUndefined()
        expect((cell(disabled, 'Item (row 1)').element as HTMLInputElement).disabled).toBe(true)
      })
    })

    describe('dateRange', () => {
      it('shows both ends and emits a [start, end] pair', async () => {
        const wrapper = await mountField('dateRange', { modelValue: ['2026-10-01', '2026-10-31'] })

        expect(shown(wrapper)).toContain('2026-10-01')
        expect(shown(wrapper)).toContain('2026-10-31')
        await driver.pickDateRange(wrapper, ['2026-11-01', '2026-11-30'])
        expect(lastUpdate(wrapper)).toEqual(['2026-11-01', '2026-11-30'])
      })

      it('renders the range when readonly', async () => {
        const wrapper = await mountField('dateRange', {
          modelValue: ['2026-10-01', '2026-10-31'],
          readonly: true
        })

        expect(wrapper.text()).toBe('2026-10-01 ~ 2026-10-31')
      })
    })
  })
}

export { runProConformance, type ProDriver } from './pro'
