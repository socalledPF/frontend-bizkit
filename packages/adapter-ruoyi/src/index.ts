import type { RequestAdapter, RequestClient } from '@hotshoe/request'
import type {
  DictLoader,
  FieldOption,
  OptionTone,
  PermissionOptions,
  Recordable,
  UploadItem,
  UploadRequest
} from '@hotshoe/shared'

/**
 * RuoYi's response conventions for `createRequest`: code 200 is success, 401 signs out. `onError`
 * gets the HTML report of a failed import as plain text, like `ruoyiImport` returns the summary.
 */
export function ruoyiRequestAdapter(overrides: RequestAdapter = {}): RequestAdapter {
  const { onError } = overrides
  return {
    successCode: 200,
    unauthorizedCodes: [401],
    ...overrides,
    // Other messages stay as they are: in plain text `<` and `>` may mean less and greater.
    ...(onError && {
      onError: (message, error) =>
        onError(/<br\s*\/?>/i.test(message) ? toPlainText(message) : message, error)
    })
  }
}

export interface RuoyiDictRecord {
  dictLabel?: string
  dictValue?: string | number
  listClass?: string
  status?: string
}

const tones: readonly string[] = ['default', 'primary', 'success', 'info', 'warning', 'danger']

/**
 * Loads `/system/dict/data/type/{type}`. `listClass` becomes the option tone (RuoYi uses the
 * same names) and disabled entries (`status === '1'`) stay selectable-but-disabled.
 */
export function ruoyiDictLoader(
  client: RequestClient,
  url = '/system/dict/data/type/{type}'
): DictLoader {
  return async (type) => {
    const response = await client.get<unknown>(url.replace('{type}', encodeURIComponent(type)))
    const records = Array.isArray(response)
      ? (response as RuoyiDictRecord[])
      : Array.isArray((response as Recordable | undefined)?.data)
        ? ((response as Recordable).data as RuoyiDictRecord[])
        : []
    return records.map((record): FieldOption => ({
      label: String(record.dictLabel ?? ''),
      value: record.dictValue ?? '',
      disabled: record.status === '1',
      tone: tones.includes(record.listClass ?? '') ? (record.listClass as OptionTone) : undefined
    }))
  }
}

export interface RuoyiUploadOptions {
  /** Default `/common/upload`. */
  url?: string
  /** Multipart field holding the file; default `file`. */
  fieldName?: string
  /** Extra multipart fields. */
  data?: Recordable | ((file: File) => Recordable)
  mapResponse?: (response: unknown, file: File) => UploadItem
}

/** Reads both RuoYi (`{ url, fileName, originalFilename }`) and RuoYi-Vue-Plus (`data.ossId`). */
function mapUploadResponse(response: unknown, file: File): UploadItem {
  const payload = (response && typeof response === 'object' ? response : {}) as Recordable
  const source = (
    payload.data && typeof payload.data === 'object' ? payload.data : payload
  ) as Recordable
  return {
    name: String(source.originalFilename ?? source.originalName ?? file.name),
    url: source.url === undefined ? undefined : String(source.url),
    id: (source.ossId ?? source.id) as string | number | undefined,
    size: file.size,
    type: file.type || undefined
  }
}

/** Uploads one file as multipart form data, reporting progress; for `createHotshoe({ upload })`. */
export function ruoyiUploader(
  client: RequestClient,
  options: RuoyiUploadOptions = {}
): UploadRequest {
  return async (file, { signal, onProgress }) => {
    const form = new FormData()
    form.append(options.fieldName ?? 'file', file)
    const extra = typeof options.data === 'function' ? options.data(file) : options.data
    for (const [key, value] of Object.entries(extra ?? {})) {
      if (value !== undefined && value !== null) form.append(key, String(value))
    }
    const response = await client.post(options.url ?? '/common/upload', form, {
      signal,
      onUploadProgress: (event) => onProgress(event.total ? (event.loaded / event.total) * 100 : 0)
    })
    return (options.mapResponse ?? mapUploadResponse)(response, file)
  }
}

/**
 * RuoYi expects date ranges as `params[beginTime]` / `params[endTime]`; use as a schema
 * field's `transform`, e.g. `transform: ruoyiDateRange()`. A last day without a time ends at
 * 23:59:59: most of RuoYi's queries compare a column's time as it is, and would stop at midnight.
 */
export function ruoyiDateRange(begin = 'beginTime', end = 'endTime') {
  return (value: unknown): Recordable => {
    const [start, finish] = Array.isArray(value) ? value : []
    if (!start || !finish) return {}
    const day = /^\d{4}-\d{2}-\d{2}$/.test(finish)
    return { params: { [begin]: start, [end]: day ? `${finish} 23:59:59` : finish } }
  }
}

/** Flattens nested objects into RuoYi's `key[sub]=value` form encoding. */
export function toRuoyiForm(values: Recordable, prefix = '', form = new URLSearchParams()) {
  for (const [key, value] of Object.entries(values)) {
    const name = prefix ? `${prefix}[${key}]` : key
    if (value === undefined || value === null || value === '') continue
    if (Array.isArray(value)) form.append(name, value.join(','))
    else if (typeof value === 'object' && !(value instanceof Date))
      toRuoyiForm(value as Recordable, name, form)
    else form.append(name, value instanceof Date ? value.toISOString() : String(value))
  }
  return form
}

export interface RuoyiExportOptions {
  /** Used when the response carries no file name. */
  fileName?: string
}

/**
 * Posts query params form-encoded, as RuoYi's own `download` helper does, and resolves the
 * file for `useDownload`: `useDownload(ruoyiExport(client, '/system/user/export'))`.
 */
export function ruoyiExport(client: RequestClient, url: string, options: RuoyiExportOptions = {}) {
  return async (params: Recordable = {}) => {
    const result = await client.downloadPost<Blob>(url, toRuoyiForm(params))
    return { data: result.data, fileName: result.fileName || options.fileName || 'export.xlsx' }
  }
}

/** RuoYi's super grants: `*:*:*` passes every permission check and `admin` every role check. */
export function ruoyiPermission(
  grants: Pick<PermissionOptions, 'permissions' | 'roles'>
): PermissionOptions {
  return { ...grants, superPermissions: ['*:*:*'], superRoles: ['admin'] }
}

export interface RuoyiImportOptions {
  /** Multipart field holding the file; default `file`. */
  fieldName?: string
  /** Field carrying "update existing records"; default `updateSupport`. */
  updateField?: string
}

/** RuoYi import summaries are HTML (`<br/>`-separated); keep them readable as plain text. */
export function toPlainText(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim()
}

/**
 * Posts a spreadsheet to RuoYi's `importData` endpoint for `HsImportDialog`; resolves the
 * server's summary as `{ message }`.
 */
export function ruoyiImport(client: RequestClient, url: string, options: RuoyiImportOptions = {}) {
  return async (file: File, { updateSupport }: { updateSupport: boolean }) => {
    const form = new FormData()
    form.append(options.fieldName ?? 'file', file)
    form.append(options.updateField ?? 'updateSupport', String(updateSupport))
    const response = (await client.post(url, form)) as Recordable | undefined
    const message = typeof response?.msg === 'string' ? toPlainText(response.msg) : undefined
    return { message }
  }
}

/** Downloads RuoYi's import template (`POST .../importTemplate`). */
export function ruoyiImportTemplate(
  client: RequestClient,
  url: string,
  fileName = 'template.xlsx'
) {
  return async () => {
    const result = await client.downloadPost<Blob>(url)
    return { data: result.data, fileName: result.fileName || fileName }
  }
}
