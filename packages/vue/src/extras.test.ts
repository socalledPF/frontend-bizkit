import { defineComponent, h, nextTick, ref, withDirectives, resolveDirective } from 'vue'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { UploadContext, UploadItem } from '@hotshoe/shared'
import {
  HsField,
  HsPermission,
  createHotshoe,
  defineAdapter,
  fieldBindings,
  useDownload,
  useForm,
  usePermission,
  useUpload,
  type HotshoeOptions
} from './index'

const flush = () => new Promise((resolve) => setTimeout(resolve))

function kit(options: Partial<HotshoeOptions> = {}) {
  return createHotshoe({
    adapter: defineAdapter({
      name: 'stub',
      contract: 7,
      platform: 'pc',
      fields: {},
      feedback: { message: vi.fn(), confirm: vi.fn(async () => true) }
    }),
    ...options
  })
}

function withSetup<T>(setup: () => T, plugin = kit()) {
  let result!: T
  const wrapper = mount(
    defineComponent({
      setup() {
        result = setup()
        return () => h('div')
      }
    }),
    { global: { plugins: [plugin] } }
  )
  return { result, wrapper }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('permissions', () => {
  const grants = ref(['system:user:list'])
  const permission = { permissions: () => grants.value, roles: () => ['ops'] }

  it('answers can() for bare values and full queries', () => {
    const { result } = withSetup(() => usePermission(), kit({ permission }))

    expect(result.can('system:user:list')).toBe(true)
    expect(result.can(['system:user:add', 'system:user:list'])).toBe(true)
    expect(result.can({ permission: ['system:user:add', 'system:user:list'], match: 'all' })).toBe(
      false
    )
    expect(result.can({ roles: 'ops' })).toBe(true)
  })

  it('HsPermission switches between its slots as grants change', async () => {
    const wrapper = mount(HsPermission, {
      props: { permission: 'system:user:add' },
      slots: { default: () => 'add', fallback: () => 'no access' },
      global: { plugins: [kit({ permission })] }
    })
    expect(wrapper.text()).toBe('no access')

    grants.value = ['system:user:add']
    await nextTick()
    expect(wrapper.text()).toBe('add')
    grants.value = ['system:user:list']
  })

  it('v-permission hides elements, honours .all and restores the original display', async () => {
    const value = ref<unknown>('system:user:list')
    const all = ref(false)
    const wrapper = mount(
      defineComponent({
        setup() {
          return () => {
            const directive = resolveDirective('permission')!
            return withDirectives(h('button', { style: 'display: inline-flex' }, 'x'), [
              [directive, value.value, undefined, { all: all.value }]
            ])
          }
        }
      }),
      { global: { plugins: [kit({ permission })] } }
    )
    const style = () => (wrapper.element as HTMLElement).style.display

    expect(style()).toBe('inline-flex')
    value.value = { permission: ['system:user:list', 'system:user:add'] }
    await nextTick()
    expect(style()).toBe('inline-flex')
    all.value = true
    await nextTick()
    expect(style()).toBe('none')
    all.value = false
    value.value = 'system:user:list'
    await nextTick()
    expect(style()).toBe('inline-flex')
    wrapper.unmount()
  })
})

describe('useDownload', () => {
  function stubBrowserDownload() {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:x')
    })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
    return click
  }

  it('saves the file with its own name, then the configured fallback', async () => {
    const click = stubBrowserDownload()
    const plugin = kit()
    const message = vi.spyOn(plugin.feedback, 'message')
    const { result } = withSetup(
      () =>
        useDownload(
          async (named: boolean) =>
            named ? { data: 'a', fileName: 'users.xlsx' } : new Blob(['b']),
          {
            fileName: (named) => (named ? 'unused' : 'fallback.csv'),
            successMessage: '导出成功'
          }
        ),
      plugin
    )

    expect(await result.run(true)).toBe(true)
    expect(await result.run(false)).toBe(true)
    const names = click.mock.contexts.map((anchor) => (anchor as HTMLAnchorElement).download)
    expect(names).toEqual(['users.xlsx', 'fallback.csv'])
    expect(message).toHaveBeenCalledWith({ type: 'success', content: '导出成功' })
  })

  it('ignores clicks while running and resolves false on failure', async () => {
    stubBrowserDownload()
    let release!: (value: Blob) => void
    const onError = vi.fn()
    const request = vi
      .fn()
      .mockImplementationOnce(() => new Promise<Blob>((resolve) => (release = resolve)))
      .mockRejectedValueOnce(new Error('500'))
    const { result } = withSetup(() => useDownload(request, { onError }))

    const first = result.run()
    expect(result.loading).toBe(true)
    expect(await result.run()).toBe(false)
    release(new Blob(['x']))
    expect(await first).toBe(true)

    expect(await result.run()).toBe(false)
    expect(onError).toHaveBeenCalledWith(new Error('500'))
    expect(result.loading).toBe(false)
  })
})

describe('useUpload', () => {
  const file = (name: string, size = 10, type = 'application/pdf') =>
    new File(['x'.repeat(size)], name, { type })

  function setup(
    options: {
      fieldProps?: Record<string, unknown>
      modelValue?: UploadItem[]
      disabled?: boolean
    } = {},
    upload?: HotshoeOptions['upload']
  ) {
    const props = {
      modelValue: options.modelValue,
      fieldProps: options.fieldProps ?? {},
      disabled: options.disabled ?? false,
      readonly: false
    }
    const emitted: UploadItem[][] = []
    const plugin = kit({ upload })
    const message = vi.spyOn(plugin.feedback, 'message')
    const { result, wrapper } = withSetup(
      () => useUpload(props, (value) => emitted.push(value)),
      plugin
    )
    return { upload: result, emitted, message, wrapper }
  }

  it('reads limits from fieldProps and passes the rest through', () => {
    const { upload } = setup({
      fieldProps: { accept: '.pdf', maxCount: 1, listType: 'picture', drag: true }
    })

    expect(upload.options.value).toEqual({
      accept: '.pdf',
      maxSize: undefined,
      maxCount: 1,
      listType: 'picture',
      multiple: false
    })
    expect(upload.passthrough.value).toEqual({ drag: true })
  })

  it('uploads accepted files in parallel and keeps every completion', async () => {
    const resolvers: Array<(item: UploadItem) => void> = []
    const progress: UploadContext[] = []
    const { upload, emitted } = setup(
      { modelValue: [{ name: 'old.pdf', url: '/old.pdf' }] },
      (_file, context) => {
        progress.push(context)
        return new Promise((resolve) => resolvers.push(resolve))
      }
    )

    upload.choose([file('a.pdf'), file('b.pdf')])
    expect(upload.entries.value.map((entry) => `${entry.name}:${entry.status}`)).toEqual([
      'old.pdf:done',
      'a.pdf:uploading',
      'b.pdf:uploading'
    ])
    // Sent is not saved: a proxy may have all of it long before the backend answers.
    progress[0].onProgress(100)
    expect(upload.entries.value[1]).toMatchObject({ status: 'uploading', percent: 99 })

    resolvers[1]({ name: 'b.pdf', url: '/b.pdf' })
    resolvers[0]({ name: 'a.pdf', url: '/a.pdf' })
    await flush()

    expect(emitted.at(-1)!.map((item) => item.name)).toEqual(['old.pdf', 'b.pdf', 'a.pdf'])
    expect(emitted.at(-1)![1]).toMatchObject({ size: 10, type: 'application/pdf', url: '/b.pdf' })
    expect(upload.entries.value.every((entry) => entry.status === 'done')).toBe(true)
  })

  it('reports rejected files and never sends them', () => {
    const uploader = vi.fn(() => new Promise<UploadItem>(() => {}))
    const { upload, message } = setup(
      {
        fieldProps: { accept: '.pdf', maxSize: 0.001, maxCount: 2 },
        modelValue: [{ name: 'x.pdf' }]
      },
      uploader
    )

    upload.choose([file('a.exe'), file('big.pdf', 2048), file('ok.pdf'), file('extra.pdf')])

    expect(uploader).toHaveBeenCalledTimes(1)
    expect(message.mock.calls.map(([options]) => options.content)).toEqual([
      '不支持的文件类型：a.exe',
      'big.pdf 超过 0.001 MB',
      '最多上传 2 个文件'
    ])
  })

  it('marks failures, retries them and cancels or removes files', async () => {
    const uploader = vi
      .fn()
      .mockRejectedValueOnce(new Error('500'))
      .mockResolvedValueOnce({ name: 'a.pdf', url: '/a.pdf' })
      .mockImplementationOnce(
        (_file: File, { signal }: UploadContext) =>
          new Promise((_resolve, reject) =>
            signal.addEventListener('abort', () => reject(new Error('aborted')))
          )
      )
    const { upload, emitted } = setup(
      { modelValue: [{ name: 'keep.pdf' }, { name: 'drop.pdf' }] },
      uploader
    )

    upload.choose([file('a.pdf')])
    await flush()
    const failed = upload.entries.value[2]
    expect(failed).toMatchObject({ status: 'error', error: '上传失败' })

    upload.retry(failed.uid)
    upload.retry('missing')
    await flush()
    expect(emitted.at(-1)!.map((item) => item.name)).toEqual(['keep.pdf', 'drop.pdf', 'a.pdf'])

    upload.choose([file('slow.pdf')])
    const slow = upload.entries.value.at(-1)!
    upload.remove(slow.uid)
    await flush()
    expect(upload.entries.value.map((entry) => entry.name)).not.toContain('slow.pdf')

    upload.remove(upload.entries.value[1].uid)
    expect(emitted.at(-1)!.map((item) => item.name)).toEqual(['keep.pdf', 'a.pdf'])
  })

  describe('for a single file', () => {
    const single = {
      fieldProps: { accept: '.pdf', maxCount: 1 },
      modelValue: [{ name: 'old.pdf' }]
    }
    const names = (upload: ReturnType<typeof useUpload>) =>
      upload.entries.value.map((entry) => `${entry.name}:${entry.status}`)

    it('replaces the file once the new one is uploaded', async () => {
      let finish = (_item: UploadItem) => {}
      const { upload, emitted, message } = setup(
        single,
        () => new Promise((resolve) => (finish = resolve))
      )

      upload.choose([file('new.pdf')])
      expect(names(upload)).toEqual(['old.pdf:done', 'new.pdf:uploading'])
      expect(emitted).toEqual([])
      finish({ name: 'new.pdf', url: '/new.pdf' })
      await flush()

      expect(names(upload)).toEqual(['new.pdf:done'])
      expect(emitted.at(-1)!.map((item) => item.name)).toEqual(['new.pdf'])
      expect(message).not.toHaveBeenCalled()
    })

    it('keeps the file when the new one is refused or fails', async () => {
      const { upload, emitted, message } = setup(single, () => Promise.reject(new Error('500')))

      upload.choose([file('new.exe')])
      expect(message.mock.calls.map(([options]) => options.content)).toEqual([
        '不支持的文件类型：new.exe'
      ])
      expect(names(upload)).toEqual(['old.pdf:done'])

      upload.choose([file('new.pdf')])
      await flush()
      expect(names(upload)).toEqual(['old.pdf:done', 'new.pdf:error'])
      upload.remove(upload.entries.value[1].uid)
      expect(names(upload)).toEqual(['old.pdf:done'])
      expect(emitted).toEqual([])
    })

    it('drops an unfinished file when another one is picked', async () => {
      const signals: AbortSignal[] = []
      const { upload, emitted } = setup(single, (picked, { signal }) => {
        signals.push(signal)
        if (picked.name === 'broken.pdf') return Promise.reject(new Error('500'))
        if (picked.name === 'slow.pdf') return new Promise(() => {})
        return Promise.resolve({ name: picked.name })
      })

      upload.choose([file('broken.pdf')])
      await flush()
      upload.choose([file('slow.pdf')])
      expect(names(upload)).toEqual(['old.pdf:done', 'slow.pdf:uploading'])
      upload.choose([file('final.pdf')])
      await flush()

      expect(signals.map((signal) => signal.aborted)).toEqual([false, true, false])
      expect(names(upload)).toEqual(['final.pdf:done'])
      expect(emitted).toHaveLength(1)
    })
  })

  it('tells the form about the files of every cell of a sub table', async () => {
    const cells: ReturnType<typeof useUpload>[] = []
    const Cell = defineComponent({
      setup() {
        const props = { fieldProps: {}, disabled: false, readonly: false }
        cells.push(useUpload(props, () => {}))
        return () => null
      }
    })
    // Two rows; like in the adapters, their cells are `HsField`s without a form of their own.
    const Table = () => [0, 1].map((key) => h(HsField, { key, valueType: 'upload' }))
    const plugin = createHotshoe({
      adapter: defineAdapter({
        name: 'stub',
        contract: 7,
        platform: 'pc',
        fields: { upload: Cell, subTable: Table },
        feedback: { message: vi.fn(), confirm: vi.fn(async () => true) }
      }),
      upload: () => new Promise(() => {})
    })
    const shown = ref(true)
    let form!: ReturnType<typeof useForm<{ rows?: unknown[] }>>
    mount(
      defineComponent({
        setup() {
          form = useForm<{ rows?: unknown[] }>({
            schema: [{ prop: 'rows', label: '明细', valueType: 'subTable' }]
          })
          return () => shown.value && h(HsField, fieldBindings(form, form.fields[0]))
        }
      }),
      { global: { plugins: [plugin] } }
    )

    cells[0].choose([file('a.pdf')])
    cells[1].choose([file('b.pdf')])
    expect(await form.validate()).toBe(false)
    expect(form.errors.rows).toBe('文件还在上传，请稍候')

    cells[0].remove(cells[0].entries.value[0].uid)
    expect(await form.validate()).toBe(false)
    shown.value = false
    await flush()
    expect(await form.validate()).toBe(true)
  })

  it('aborts uploads on unmount, ignores disabled fields and warns without an uploader', () => {
    const signals: AbortSignal[] = []
    const { upload, wrapper } = setup({}, (_file, { signal }) => {
      signals.push(signal)
      return new Promise(() => {})
    })
    upload.choose([file('a.pdf')])
    wrapper.unmount()
    expect(signals[0].aborted).toBe(true)

    const disabled = setup({ disabled: true }, vi.fn())
    disabled.upload.choose([file('a.pdf')])
    disabled.upload.remove('anything')
    expect(disabled.upload.entries.value).toEqual([])

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const missing = setup()
    missing.upload.choose([file('a.pdf')])
    expect(missing.message).toHaveBeenCalledWith({ type: 'error', content: '未配置上传方法' })
    expect(warn.mock.calls[0][0]).toContain('createHotshoe({ upload })')
  })
})
