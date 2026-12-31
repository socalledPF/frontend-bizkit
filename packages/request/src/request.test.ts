import {
  AxiosError,
  CanceledError,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig
} from 'axios'
import { describe, expect, it, vi } from 'vitest'
import { createRequest, isRequestCanceled, RequestError, type RequestClient } from './index'

function readHeader(config: InternalAxiosRequestConfig, name: string): string {
  const headers = config.headers as Record<string, string> & {
    get?: (key: string) => string | null
  }

  if (typeof headers.get === 'function') {
    return headers.get(name) ?? ''
  }

  return headers[name] ?? headers[name.toLowerCase()] ?? ''
}

function mockAdapter(data: unknown, options: Partial<AxiosResponse> = {}): AxiosAdapter {
  return async (config) => ({
    data,
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
    request: {},
    ...options
  })
}

describe('@hotshoe/request', () => {
  it('unwraps successful RuoYi data responses', async () => {
    const client = createRequest({
      axiosAdapter: mockAdapter({ code: 200, msg: 'ok', data: { name: 'hotshoe' } })
    })

    await expect(client.get('/user')).resolves.toEqual({ name: 'hotshoe' })
  })

  it('keeps RuoYi list responses when data is absent', async () => {
    const response = { code: 200, msg: 'ok', rows: [{ id: 1 }], total: 1 }
    const client = createRequest({
      axiosAdapter: mockAdapter(response)
    })

    await expect(client.get('/users')).resolves.toEqual(response)
  })

  it('injects token through the adapter', async () => {
    const transport = vi.fn(async (config: InternalAxiosRequestConfig) => ({
      data: { code: 200, data: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
      request: {}
    }))
    const client = createRequest({
      adapter: {
        getToken: () => 'abc123'
      },
      axiosAdapter: transport as AxiosAdapter
    })

    await client.get('/auth')
    expect(readHeader(transport.mock.calls[0][0], 'Authorization')).toBe('Bearer abc123')
  })

  it('throws RequestError and calls onError for failed business codes', async () => {
    const onError = vi.fn()
    const client = createRequest({
      adapter: {
        onError
      },
      axiosAdapter: mockAdapter({ code: 500, msg: '保存失败' })
    })

    await expect(client.post('/save')).rejects.toMatchObject({
      name: 'RequestError',
      message: '保存失败',
      code: 500
    })
    expect(onError).toHaveBeenCalledWith('保存失败', expect.any(RequestError))
  })

  it('calls onUnauthorized for configured unauthorized codes instead of onError', async () => {
    const onUnauthorized = vi.fn()
    const onError = vi.fn()
    const client = createRequest({
      adapter: { onUnauthorized, onError },
      axiosAdapter: mockAdapter({ code: 401, msg: '登录已过期' })
    })

    await expect(client.get('/profile')).rejects.toMatchObject({
      isUnauthorized: true
    })
    expect(onUnauthorized).toHaveBeenCalledWith({ code: 401, msg: '登录已过期' })
    // The sign-out prompt is the message; no toast per failed request.
    expect(onError).not.toHaveBeenCalled()

    const unhandled = vi.fn()
    const bare = createRequest({
      adapter: { onError: unhandled },
      axiosAdapter: mockAdapter({ code: 401, msg: '登录已过期' })
    })
    await expect(bare.get('/profile')).rejects.toMatchObject({ isUnauthorized: true })
    expect(unhandled).toHaveBeenCalledWith('登录已过期', expect.any(RequestError))
  })

  it('parses filenames from download responses', async () => {
    const client = createRequest({
      axiosAdapter: mockAdapter('file-content', {
        headers: {
          'content-disposition': "attachment; filename*=UTF-8''report.xlsx"
        }
      })
    })

    await expect(client.download<string>('/export')).resolves.toMatchObject({
      data: 'file-content',
      fileName: 'report.xlsx'
    })
  })

  it('supports patch, head and POST downloads', async () => {
    const transport = vi.fn(async (config: InternalAxiosRequestConfig) => ({
      data: config.responseType === 'blob' ? 'download' : { code: 200, data: config.method },
      status: 200,
      statusText: 'OK',
      headers: { 'content-disposition': 'attachment; filename=result.csv' },
      config,
      request: {}
    }))
    const client = createRequest({ axiosAdapter: transport as AxiosAdapter })

    await expect(client.patch('/record', {})).resolves.toBe('patch')
    await expect(client.head('/record')).resolves.toBe('head')
    await expect(client.downloadPost<string>('/export', { ids: [1] })).resolves.toMatchObject({
      data: 'download',
      fileName: 'result.csv'
    })
    expect(transport.mock.calls.at(-1)?.[0].method).toBe('post')
  })

  it('adds request IDs and reports request lifecycle timing', async () => {
    const onRequest = vi.fn()
    const onResponse = vi.fn()
    const onSettled = vi.fn()
    const transport = vi.fn(async (config: InternalAxiosRequestConfig) => ({
      data: { code: 200, data: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
      request: {}
    }))
    const client = createRequest({
      adapter: { createRequestId: () => 'request-1', onRequest, onResponse, onSettled },
      axiosAdapter: transport as AxiosAdapter
    })

    await client.get('/lifecycle')

    expect(readHeader(transport.mock.calls[0][0], 'X-Request-Id')).toBe('request-1')
    expect(onRequest).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ requestId: 'request-1' })
    )
    expect(onResponse).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ durationMs: expect.any(Number) })
    )
    expect(onSettled).toHaveBeenCalledWith(
      expect.objectContaining({ requestId: 'request-1', durationMs: expect.any(Number) })
    )
  })

  it('refreshes a token once for concurrent unauthorized responses', async () => {
    let releaseRefresh!: (value: string) => void
    const refreshToken = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          releaseRefresh = resolve
        })
    )
    const transport = vi.fn(async (config: InternalAxiosRequestConfig) => ({
      data:
        readHeader(config, 'Authorization') === 'Bearer fresh'
          ? { code: 200, data: config.url }
          : { code: 401, msg: 'expired' },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
      request: {}
    }))
    const client = createRequest({
      adapter: { getToken: () => 'old', refreshToken },
      axiosAdapter: transport as AxiosAdapter
    })

    const first = client.get('/first')
    const second = client.get('/second')
    await vi.waitFor(() => expect(refreshToken).toHaveBeenCalledTimes(1))
    releaseRefresh('fresh')

    await expect(Promise.all([first, second])).resolves.toEqual(['/first', '/second'])
    expect(refreshToken).toHaveBeenCalledTimes(1)
    expect(transport).toHaveBeenCalledTimes(4)
  })

  it('does not retry token refresh again when the retried request is still unauthorized', async () => {
    const refreshToken = vi.fn().mockResolvedValue('fresh')
    const onUnauthorized = vi.fn()
    const onError = vi.fn()
    const transport = vi.fn(async (config: InternalAxiosRequestConfig) => ({
      data: { code: 401, msg: 'still expired' },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
      request: {}
    }))
    const client = createRequest({
      adapter: { getToken: () => 'old', refreshToken, onUnauthorized, onError },
      axiosAdapter: transport as AxiosAdapter
    })

    await expect(client.get('/profile')).rejects.toMatchObject({
      kind: 'unauthorized',
      message: 'still expired'
    })
    expect(refreshToken).toHaveBeenCalledTimes(1)
    expect(transport).toHaveBeenCalledTimes(2)
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
    expect(onError).not.toHaveBeenCalled()
  })

  it('limits token refresh retries for HTTP unauthorized responses', async () => {
    const refreshToken = vi.fn().mockResolvedValue('fresh')
    const onUnauthorized = vi.fn()
    const onError = vi.fn()
    const transport = vi.fn(async (config: InternalAxiosRequestConfig) => {
      const response = {
        data: { message: 'unauthorized' },
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config,
        request: {}
      }
      throw new AxiosError('unauthorized', 'ERR_BAD_REQUEST', config, {}, response)
    })
    const client = createRequest({
      adapter: { getToken: () => 'old', refreshToken, onUnauthorized, onError },
      axiosAdapter: transport as AxiosAdapter
    })

    await expect(client.get('/profile')).rejects.toMatchObject({
      kind: 'http',
      isUnauthorized: true,
      status: 401
    })
    expect(refreshToken).toHaveBeenCalledTimes(1)
    expect(transport).toHaveBeenCalledTimes(2)
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
    expect(onError).not.toHaveBeenCalled()
  })

  it('settles a request that was retried after an HTTP 401', async () => {
    let pending = 0
    const onRequest = vi.fn(() => void pending++)
    const onSettled = vi.fn(() => void pending--)
    const transport = vi.fn(async (config: InternalAxiosRequestConfig) => {
      if (readHeader(config, 'Authorization') === 'Bearer fresh') {
        return {
          data: { code: 200, data: 'ok' },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          request: {}
        }
      }
      const response = {
        data: {},
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config,
        request: {}
      }
      throw new AxiosError('unauthorized', 'ERR_BAD_REQUEST', config, {}, response)
    })
    const client = createRequest({
      adapter: { getToken: () => 'old', refreshToken: async () => 'fresh', onRequest, onSettled },
      axiosAdapter: transport as AxiosAdapter
    })

    await expect(client.get('/profile')).resolves.toBe('ok')
    expect(onRequest).toHaveBeenCalledTimes(2)
    expect(pending).toBe(0)

    transport.mockImplementation(async (config: InternalAxiosRequestConfig) => {
      const response = {
        data: {},
        status: 401,
        statusText: 'Unauthorized',
        headers: {},
        config,
        request: {}
      }
      throw new AxiosError('unauthorized', 'ERR_BAD_REQUEST', config, {}, response)
    })
    await expect(client.get('/profile')).rejects.toMatchObject({ status: 401 })
    expect(onRequest).toHaveBeenCalledTimes(4)
    expect(pending).toBe(0)
  })

  it('settles a download that was retried after its Blob carried a 401', async () => {
    let pending = 0
    const onRequest = vi.fn(() => void pending++)
    const onSettled = vi.fn(() => void pending--)
    const expired = JSON.stringify({ code: 401, msg: 'expired' })
    const client = createRequest({
      adapter: {
        getToken: () => 'old',
        unauthorizedCodes: [401],
        refreshToken: async () => 'fresh',
        onRequest,
        onSettled
      },
      axiosAdapter: (async (config: InternalAxiosRequestConfig) => {
        const fresh = readHeader(config, 'Authorization') === 'Bearer fresh'
        const type = fresh ? 'application/vnd.ms-excel' : 'application/json'
        return {
          data: new Blob([fresh ? 'rows' : expired], { type }),
          status: 200,
          statusText: 'OK',
          headers: { 'content-type': type },
          config,
          request: {}
        }
      }) as AxiosAdapter
    })

    const file = await client.download('/export')
    expect(await file.data.text()).toBe('rows')
    expect(onRequest).toHaveBeenCalledTimes(2)
    expect(onSettled).toHaveBeenCalledTimes(2)
    expect(pending).toBe(0)
  })

  it.each(['HTTP status', 'business code'])(
    'ends the session when the refresh request itself is unauthorized by %s',
    async (kind) => {
      const onUnauthorized = vi.fn()
      const transport = vi.fn(async (config: InternalAxiosRequestConfig) => {
        const response = {
          data: { code: 401, msg: 'expired' },
          status: kind === 'HTTP status' ? 401 : 200,
          statusText: '',
          headers: {},
          config,
          request: {}
        }
        if (response.status === 200) return response
        throw new AxiosError('unauthorized', 'ERR_BAD_REQUEST', config, {}, response)
      })
      const client: RequestClient = createRequest({
        adapter: {
          getToken: () => 'old',
          refreshToken: async () => client.post<string>('/auth/refresh'),
          onUnauthorized
        },
        axiosAdapter: transport as AxiosAdapter
      })

      const results = await Promise.allSettled([client.get('/a'), client.get('/b')])
      expect(results.map(({ status }) => status)).toEqual(['rejected', 'rejected'])
      expect(onUnauthorized).toHaveBeenCalled()
      expect(transport.mock.calls.filter(([{ url }]) => url === '/auth/refresh')).toHaveLength(1)
    }
  )

  it('parses business errors embedded in Blob downloads', async () => {
    const payload = new Blob([JSON.stringify({ code: 500, msg: '导出失败' })], {
      type: 'application/json'
    })
    const client = createRequest({
      axiosAdapter: mockAdapter(payload, { headers: { 'content-type': 'application/json' } })
    })

    await expect(client.download('/export')).rejects.toMatchObject({
      kind: 'business',
      message: '导出失败'
    })
  })

  it('classifies cancellation without notifying the UI adapter', async () => {
    const onError = vi.fn()
    const client = createRequest({
      adapter: { onError },
      axiosAdapter: (async () => {
        throw new CanceledError('cancelled')
      }) as AxiosAdapter
    })

    const result = client.get('/cancel')
    await expect(result).rejects.toMatchObject({ kind: 'cancel' })
    await result.catch((error) => expect(isRequestCanceled(error)).toBe(true))
    expect(onError).not.toHaveBeenCalled()
  })

  it('classifies HTTP and timeout errors', async () => {
    const config = { headers: {} } as InternalAxiosRequestConfig
    const response = {
      status: 503,
      statusText: 'Unavailable',
      data: {},
      headers: {},
      config
    } as AxiosResponse
    const http = createRequest({
      axiosAdapter: (async () => {
        throw new AxiosError('unavailable', 'ERR_BAD_RESPONSE', config, {}, response)
      }) as AxiosAdapter
    })
    const timeout = createRequest({
      axiosAdapter: (async () => {
        throw new AxiosError('timeout', 'ECONNABORTED', config)
      }) as AxiosAdapter
    })

    await expect(http.get('/http')).rejects.toMatchObject({ kind: 'http', status: 503 })
    await expect(timeout.get('/timeout')).rejects.toMatchObject({ kind: 'timeout' })
    expect(isRequestCanceled(new Error('other'))).toBe(false)
  })
})
