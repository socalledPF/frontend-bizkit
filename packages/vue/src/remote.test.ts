import { defineComponent, h, nextTick, reactive } from 'vue'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FieldOption } from '@hotshoe/shared'
import { defineSchema } from '@hotshoe/core'
import {
  createHotshoe,
  defineAdapter,
  fieldBindings,
  useForm,
  useRemoteSelect,
  type FieldRemote,
  type FormController
} from './index'

const people: FieldOption[] = [
  { label: 'Ada', value: 1 },
  { label: 'Grace', value: 2 },
  { label: 'Linus', value: 3 }
]

const kit = () =>
  createHotshoe({
    adapter: defineAdapter({
      name: 'stub',
      contract: 7,
      platform: 'pc',
      fields: {},
      feedback: { message: vi.fn(), confirm: vi.fn(async () => true) }
    })
  })

function setup(props: { modelValue?: unknown; options?: FieldOption[]; remote?: FieldRemote }) {
  const state = reactive({ options: [] as FieldOption[], loading: false, ...props })
  let remote!: ReturnType<typeof useRemoteSelect>
  const wrapper = mount(
    defineComponent({
      setup() {
        remote = useRemoteSelect(state)
        return () => h('div')
      }
    }),
    { global: { plugins: [kit()] } }
  )
  return { state, remote, wrapper }
}

const flush = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('useRemoteSelect', () => {
  it('lists an empty search on first opening and debounces typing', async () => {
    vi.useFakeTimers()
    const search = vi.fn(async (keyword: string) =>
      people.filter((person) => person.label.toLowerCase().includes(keyword))
    )
    const { remote } = setup({ remote: { search, debounce: 200 } })

    remote.open()
    await vi.runAllTimersAsync()
    expect(search).toHaveBeenCalledWith('', expect.objectContaining({ signal: expect.anything() }))
    expect(remote.options.value).toHaveLength(3)

    remote.search('l')
    remote.search('li')
    await vi.advanceTimersByTimeAsync(199)
    expect(search).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(search).toHaveBeenLastCalledWith('li', expect.anything())
    expect(remote.options.value.map((option) => option.label)).toEqual(['Linus'])
    remote.open()
    expect(search).toHaveBeenCalledTimes(2)
  })

  it('drops results of searches a newer one replaced', async () => {
    const answers: Array<(options: FieldOption[]) => void> = []
    const signals: AbortSignal[] = []
    const search = vi.fn(
      (_keyword: string, { signal }: { signal: AbortSignal }) =>
        new Promise<FieldOption[]>((resolve) => {
          signals.push(signal)
          answers.push(resolve)
        })
    )
    const { remote } = setup({ remote: { search, debounce: 0 } })

    remote.search('')
    remote.search('')
    expect(signals[0].aborted).toBe(true)
    answers[1]([people[1]])
    answers[0]([people[0]])
    await flush()
    expect(remote.options.value).toEqual([people[1]])
    expect(remote.loading.value).toBe(false)
  })

  it('resolves the label of a saved value and keeps the picked option in later results', async () => {
    const resolve = vi.fn(async (values: unknown[]) =>
      people.filter((person) => values.includes(person.value))
    )
    const search = vi.fn(async () => [people[0]])
    const { remote, state } = setup({ modelValue: 3, remote: { search, resolve, debounce: 0 } })
    await flush()

    expect(resolve).toHaveBeenCalledWith([3], expect.anything())
    expect(remote.text.value).toBe('Linus')
    remote.search('')
    await flush()
    expect(remote.options.value.map((option) => option.label)).toEqual(['Linus', 'Ada'])

    // Values with a known label need no lookup.
    state.modelValue = 1
    await flush()
    expect(resolve).toHaveBeenCalledTimes(1)
    expect(remote.text.value).toBe('Ada')
  })

  it('warns instead of throwing when the backend fails, and aborts on unmount', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const signals: AbortSignal[] = []
    const search = vi.fn(async (keyword: string, { signal }: { signal: AbortSignal }) => {
      signals.push(signal)
      if (keyword === 'x') throw new Error('500')
      return new Promise<FieldOption[]>(() => undefined)
    })
    const { remote, wrapper } = setup({ remote: { search, debounce: 0 } })

    remote.search('x')
    await flush()
    expect(warn.mock.calls.flat().join(' ')).toContain('Remote search failed')
    expect(remote.loading.value).toBe(false)

    remote.search('')
    wrapper.unmount()
    expect(signals.at(-1)!.aborted).toBe(true)
  })

  it('shows the field options until the first search returns', () => {
    const { remote } = setup({ options: [people[0]], remote: { search: async () => [] } })

    expect(remote.options.value).toEqual([people[0]])
  })
})

describe('useRemoteSelect with a new search', () => {
  it('forgets earlier results when the search is replaced', async () => {
    const first = vi.fn(async () => [people[0]])
    const second = vi.fn(async () => [people[1]])
    const { remote, state } = setup({ remote: { search: first, debounce: 0 } })

    remote.open()
    await flush()
    expect(remote.options.value).toEqual([people[0]])

    state.remote = { search: second, debounce: 0 }
    await flush()
    expect(remote.options.value).toEqual([])
    remote.open()
    await flush()
    expect(second).toHaveBeenCalledWith('', expect.anything())
    expect(remote.options.value).toEqual([people[1]])
  })
})

describe('remote fields in forms', () => {
  interface Shop {
    city: string
    managerId?: number
  }

  it('binds the model into the search and passes every prop to the control', async () => {
    const search = vi.fn(async () => people)
    let form!: FormController<Shop>
    mount(
      defineComponent({
        setup() {
          form = useForm({
            schema: defineSchema<Shop>([
              { prop: 'city', label: 'City', defaultValue: 'hz' },
              {
                prop: 'managerId',
                label: 'Manager',
                valueType: 'remoteSelect',
                remote: { search },
                fieldProps: { filterable: true }
              }
            ])
          })
          return () => h('div')
        }
      }),
      { global: { plugins: [kit()] } }
    )
    await nextTick()

    const field = form.fields[1]
    const bindings = fieldBindings(form, field, { readonly: true, fieldProps: { clearable: true } })
    expect(bindings).toMatchObject({
      valueType: 'remoteSelect',
      label: 'Manager',
      placeholder: '请选择Manager',
      readonly: true,
      fieldProps: { clearable: true, filterable: true },
      remote: field.remote
    })
    await field.remote!.search('a', { signal: new AbortController().signal })
    expect(search).toHaveBeenCalledWith('a', expect.objectContaining({ model: form.model }))

    bindings['onUpdate:modelValue'](2)
    expect(form.model.managerId).toBe(2)
    expect(fieldBindings(form, form.fields[0]).remote).toBeUndefined()
  })

  it('binds the search again when a field it depends on changes', async () => {
    let form!: FormController<Shop>
    mount(
      defineComponent({
        setup() {
          form = useForm({
            schema: defineSchema<Shop>([
              { prop: 'city', label: 'City', defaultValue: 'hz' },
              {
                prop: 'managerId',
                label: 'Manager',
                valueType: 'remoteSelect',
                dependencies: ['city'],
                remote: { search: async () => people }
              }
            ])
          })
          return () => h('div')
        }
      }),
      { global: { plugins: [kit()] } }
    )
    const before = form.fields[1].remote
    form.setValue('managerId', 2)

    form.setValue('city', 'sh')
    await nextTick()
    expect(form.model.managerId).toBeUndefined()
    expect(form.fields[1].remote).not.toBe(before)
  })
})
