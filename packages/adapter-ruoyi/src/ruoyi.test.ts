import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'
import { describe, expect, it, vi } from 'vitest'
import { createRequest } from '@hotshoe/request'
import {
  ruoyiDateRange,
  ruoyiImport,
  ruoyiImportTemplate,
  ruoyiDictLoader,
  ruoyiExport,
  ruoyiFiles,
  ruoyiPermission,
  ruoyiRequestAdapter,
  ruoyiUploader,
  ruoyiWholeResponse,
  toPlainText,
  toRuoyiForm
} from './index'

function client(data: unknown, headers: Record<string, string> = {}) {
  const transport = vi.fn(async (config: InternalAxiosRequestConfig) => {
    config.onUploadProgress?.({ loaded: 5, total: 10 } as never)
    return { data, status: 200, statusText: 'OK', headers, config, request: {} }
  })
  return {
    transport,
    client: createRequest({
      adapter: ruoyiRequestAdapter(),
      axiosAdapter: transport as AxiosAdapter
    })
  }
}

describe('ruoyiRequestAdapter', () => {
  it('uses RuoYi codes and keeps overrides', () => {
    expect(ruoyiRequestAdapter({ tokenHeader: 'X-Token' })).toEqual({
      successCode: 200,
      unauthorizedCodes: [401],
      tokenHeader: 'X-Token'
    })
  })

  it('reports the HTML of a failed import as plain text, and other messages as they are', async () => {
    const onError = vi.fn()
    const send = (msg: string) =>
      createRequest({
        adapter: ruoyiRequestAdapter({ onError }),
        axiosAdapter: (async (config: InternalAxiosRequestConfig) => ({
          data: { code: 500, msg },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          request: {}
        })) as AxiosAdapter
      }).post('/system/user/importData')

    const failure = send('很抱歉，导入失败！共 1 条数据格式不正确，错误如下：<br/>1、账号 a 已存在')
    await expect(failure).rejects.toMatchObject({ code: 500 })
    expect(onError).toHaveBeenLastCalledWith(
      '很抱歉，导入失败！共 1 条数据格式不正确，错误如下：\n1、账号 a 已存在',
      expect.objectContaining({ code: 500 })
    )

    await expect(send('数量必须 <100 且 >0')).rejects.toThrow()
    expect(onError).toHaveBeenLastCalledWith('数量必须 <100 且 >0', expect.anything())
  })
})

describe('ruoyiWholeResponse', () => {
  // Axios parses the body, so this runs against the raw text a server sends.
  const send = (body: string, status = 200) => {
    const { client: api, transport } = client(body)
    transport.mockImplementation(async (config) => {
      const response = { data: body, status, statusText: '', headers: {}, config, request: {} }
      if (status === 200) return response
      throw Object.assign(new Error('failed'), { isAxiosError: true, config, response })
    })
    return api.get('/system/user/2', { ...ruoyiWholeResponse, params: { a: 1 } })
  }

  it('keeps what RuoYi sends beside data, and its failures', async () => {
    const body = { code: 200, msg: 'ok', data: { userId: 2 }, postIds: [4], roleIds: [2] }
    expect(await send(JSON.stringify(body))).toEqual(body)
    await expect(send(JSON.stringify({ code: 500, msg: '用户不存在' }))).rejects.toMatchObject({
      code: 500,
      message: '用户不存在'
    })
    await expect(send('<html>Bad gateway</html>', 502)).rejects.toMatchObject({ status: 502 })
  })
})

describe('ruoyiFiles', () => {
  const files = ruoyiFiles('/dev-api')

  it('makes stored paths addresses and leaves complete ones alone', () => {
    expect(files.url('/profile/upload/a.png')).toBe('/dev-api/profile/upload/a.png')
    expect(files.url('https://cdn.test/a.png')).toBe('https://cdn.test/a.png')
    expect(files.url('//cdn.test/a.png')).toBe('//cdn.test/a.png')
    expect(files.url('')).toBe('')
    expect(files.url(undefined)).toBe('')
    expect(ruoyiFiles('https://api.test/').url('/profile/a.png')).toBe(
      'https://api.test/profile/a.png'
    )
  })

  it('turns stored paths into the value of an upload field and back', () => {
    const items = files.toItems('/profile/a.png,/profile/b.png')
    expect(items).toEqual([
      { name: 'a.png', url: '/dev-api/profile/a.png', id: '/profile/a.png' },
      { name: 'b.png', url: '/dev-api/profile/b.png', id: '/profile/b.png' }
    ])
    expect(files.toPaths(items)).toBe('/profile/a.png,/profile/b.png')
    const named = '/profile/合同,补充_1.pdf'
    expect(files.toItems(named)).toMatchObject([{ name: '合同,补充_1.pdf', id: named }])
    for (const empty of ['', null, undefined]) expect(files.toItems(empty)).toEqual([])
    expect(files.toPaths([])).toBe('')
    expect(files.toPaths(undefined)).toBe('')
  })

  it('stores the path of a new upload, not the address the backend made up', async () => {
    const { client: api } = client({
      code: 200,
      url: 'http://10.0.0.5:8080/profile/upload/a_1.png',
      fileName: '/profile/upload/a_1.png',
      originalFilename: 'a.png'
    })
    const item = await ruoyiUploader(api, { mapResponse: files.mapResponse })(
      new File(['x'], 'a.png'),
      { signal: new AbortController().signal, onProgress: vi.fn() }
    )
    expect(item).toMatchObject({
      name: 'a.png',
      url: '/dev-api/profile/upload/a_1.png',
      id: '/profile/upload/a_1.png'
    })
    expect(files.toPaths([item])).toBe('/profile/upload/a_1.png')
  })
})

describe('ruoyiDictLoader', () => {
  it('maps dict data to options with tones and disabled flags', async () => {
    const { client: api, transport } = client({
      code: 200,
      data: [
        { dictLabel: '正常', dictValue: '0', listClass: 'success', status: '0' },
        { dictLabel: '停用', dictValue: '1', listClass: 'danger', status: '1' },
        { dictLabel: '其他', dictValue: '2', listClass: 'custom' }
      ]
    })

    expect(await ruoyiDictLoader(api)('sys_normal disable')).toEqual([
      { label: '正常', value: '0', disabled: false, tone: 'success' },
      { label: '停用', value: '1', disabled: true, tone: 'danger' },
      { label: '其他', value: '2', disabled: false, tone: undefined }
    ])
    expect(transport.mock.calls[0][0].url).toBe('/system/dict/data/type/sys_normal%20disable')
  })

  it('accepts bare arrays and tolerates unexpected payloads', async () => {
    expect(await ruoyiDictLoader(client([{ dictValue: 1 }]).client, '/dicts/{type}')('a')).toEqual([
      { label: '', value: 1, disabled: false, tone: undefined }
    ])
    expect(await ruoyiDictLoader(client({ code: 200, data: null }).client)('a')).toEqual([])
  })
})

describe('ruoyiUploader', () => {
  const file = new File(['abc'], 'report.pdf', { type: 'application/pdf' })

  it('posts multipart data with progress and maps RuoYi responses', async () => {
    const { client: api, transport } = client({
      code: 200,
      url: 'https://cdn/report.pdf',
      fileName: '/profile/upload/report.pdf',
      originalFilename: 'report.pdf'
    })
    const onProgress = vi.fn()
    const upload = ruoyiUploader(api, { data: { biz: 'user', skip: undefined } })

    const item = await upload(file, { signal: new AbortController().signal, onProgress })

    expect(item).toEqual({
      name: 'report.pdf',
      url: 'https://cdn/report.pdf',
      id: undefined,
      size: 3,
      type: 'application/pdf'
    })
    expect(onProgress).toHaveBeenCalledWith(50)
    const body = transport.mock.calls[0][0].data as FormData
    expect(transport.mock.calls[0][0].url).toBe('/common/upload')
    expect(body.get('file')).toBeInstanceOf(File)
    expect(body.get('biz')).toBe('user')
    expect(body.has('skip')).toBe(false)
    // The client's own limit, unless the uploader sets one.
    expect(transport.mock.calls[0][0].timeout).toBe(api.instance.defaults.timeout)
    await ruoyiUploader(api, { timeout: 120_000 })(file, {
      signal: new AbortController().signal,
      onProgress
    })
    expect(transport.mock.calls[1][0].timeout).toBe(120_000)
  })

  it('maps RuoYi-Vue-Plus oss responses and supports custom endpoints and mapping', async () => {
    const plus = client({ code: 200, data: { url: '/oss/1', fileName: 'x', ossId: 9 } })
    const item = await ruoyiUploader(plus.client, {
      url: '/resource/oss/upload',
      fieldName: 'f',
      data: () => ({ n: 1 })
    })(new File([''], 'a.png'), { signal: new AbortController().signal, onProgress: () => {} })
    expect(item).toMatchObject({ name: 'a.png', url: '/oss/1', id: 9, type: undefined })
    expect((plus.transport.mock.calls[0][0].data as FormData).has('f')).toBe(true)

    const custom = await ruoyiUploader(client({ code: 200 }).client, {
      mapResponse: (_response, picked) => ({ name: `custom-${picked.name}` })
    })(file, { signal: new AbortController().signal, onProgress: () => {} })
    expect(custom).toEqual({ name: 'custom-report.pdf' })
  })
})

describe('query helpers', () => {
  it('builds RuoYi date range params', () => {
    expect(ruoyiDateRange()(['2026-01-01', '2026-01-31'])).toEqual({
      // Columns with a time are compared as they are: midnight would leave out the last day.
      params: { beginTime: '2026-01-01', endTime: '2026-01-31 23:59:59' }
    })
    expect(ruoyiDateRange()(['2026-01-01 08:00:00', '2026-01-31 12:00:00'])).toEqual({
      params: { beginTime: '2026-01-01 08:00:00', endTime: '2026-01-31 12:00:00' }
    })
    expect(ruoyiDateRange('start', 'end')(['a', 'b'])).toEqual({ params: { start: 'a', end: 'b' } })
    expect(ruoyiDateRange()(undefined)).toEqual({})
  })

  it('form-encodes nested params like RuoYi', () => {
    const form = toRuoyiForm({
      name: '张',
      empty: '',
      ids: [1, 2],
      when: new Date(0),
      params: { beginTime: '2026-01-01', missing: null }
    })
    expect([...form.entries()]).toEqual([
      ['name', '张'],
      ['ids', '1,2'],
      ['when', '1970-01-01T00:00:00.000Z'],
      ['params[beginTime]', '2026-01-01']
    ])
  })
})

describe('ruoyiExport', () => {
  it('posts form-encoded params and resolves the file with its name', async () => {
    const { client: api, transport } = client('xlsx-bytes', {
      'content-disposition': "attachment; filename*=UTF-8''%E7%94%A8%E6%88%B7.xlsx"
    })

    const file = await ruoyiExport(api, '/system/user/export')({ status: '0' })

    expect(file).toEqual({ data: 'xlsx-bytes', fileName: '用户.xlsx' })
    expect(transport.mock.calls[0][0].method).toBe('post')
    expect(String(transport.mock.calls[0][0].data)).toBe('status=0')
    expect(await ruoyiExport(client('x').client, '/e', { fileName: 'users.xlsx' })()).toMatchObject(
      {
        fileName: 'users.xlsx'
      }
    )
    expect(await ruoyiExport(client('x').client, '/e')()).toMatchObject({ fileName: 'export.xlsx' })
  })
})

describe('ruoyiPermission', () => {
  it('adds RuoYi super grants', () => {
    const roles = () => ['ops']
    expect(ruoyiPermission({ roles })).toEqual({
      roles,
      superPermissions: ['*:*:*'],
      superRoles: ['admin']
    })
  })
})

describe('ruoyiImport', () => {
  it('posts the file with updateSupport and returns the summary as text', async () => {
    const { client: api, transport } = client({
      code: 200,
      msg: '恭喜您，数据已全部导入成功！共 2 条<br/>1、账号 a 导入成功<br>2、账号&nbsp;b 导入成功'
    })

    const result = await ruoyiImport(api, '/system/user/importData')(new File(['x'], 'u.xlsx'), {
      updateSupport: true
    })

    expect(result.message).toBe(
      '恭喜您，数据已全部导入成功！共 2 条\n1、账号 a 导入成功\n2、账号 b 导入成功'
    )
    const body = transport.mock.calls[0][0].data as FormData
    expect(body.get('updateSupport')).toBe('true')
    expect(body.get('file')).toBeInstanceOf(File)
  })

  it('supports custom field names and responses without a summary', async () => {
    const { client: api, transport } = client({ code: 200 })
    const result = await ruoyiImport(api, '/import', { fieldName: 'excel', updateField: 'cover' })(
      new File(['x'], 'u.xlsx'),
      { updateSupport: false }
    )
    const body = transport.mock.calls[0][0].data as FormData
    expect([body.has('excel'), body.get('cover'), result.message]).toEqual([
      true,
      'false',
      undefined
    ])
    expect(toPlainText('<b>a</b>')).toBe('a')
  })

  it('downloads the import template', async () => {
    const named = client('bytes', { 'content-disposition': 'attachment; filename=user.xlsx' })
    expect(await ruoyiImportTemplate(named.client, '/system/user/importTemplate')()).toEqual({
      data: 'bytes',
      fileName: 'user.xlsx'
    })
    expect(await ruoyiImportTemplate(client('x').client, '/t', 'u.xlsx')()).toMatchObject({
      fileName: 'u.xlsx'
    })
  })
})
