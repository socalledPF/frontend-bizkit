import { objectSchema, resolveRef, type JsonSchema, type OpenApiDocument } from './openapi'

export interface GenerateOptions {
  document: OpenApiDocument
  /** Component schema to generate from, e.g. `SysUser`. */
  schema: string
  /** TypeScript interface name; defaults to the schema name. */
  name?: string
  /** The record's noun for the page, e.g. `用户`. */
  entity?: string
  /** API base path, e.g. `/system/user`. */
  base?: string
  /** Endpoint conventions; default `ruoyi`. */
  preset?: 'ruoyi' | 'rest'
  /** Defaults to `id`, or the first `*Id` property. */
  primaryKey?: string
  /** Properties searchable in the query form. */
  query?: string[]
  /** Dictionary type per property, e.g. `{ status: 'sys_normal_disable' }`. */
  dicts?: Record<string, string>
  /** Label per property, before the document's own description, e.g. `{ status: '状态' }`. */
  labels?: Record<string, string>
  /** Properties to leave out (RuoYi's audit fields are left out by default). */
  omit?: string[]
  /** Import path of the module exporting `request`, relative to the output files. */
  requestImport?: string
  /** Add spreadsheet import (RuoYi's `importData` and `importTemplate` endpoints). */
  importable?: boolean
  /** RuoYi permission prefix, e.g. `system:user` → `system:user:add`, `:edit`, `:remove`… */
  permission?: string
}

const ruoyiAuditFields = ['searchValue', 'createBy', 'updateBy', 'updateTime', 'params']
/**
 * The other properties of RuoYi's `BaseEntity`, which is the same in every project and carries no
 * descriptions.
 */
const ruoyiLabels: Record<string, string> = { createTime: '创建时间', remark: '备注' }
/** Searched as `params[beginTime]` in RuoYi's built-in modules (users, logins, operations). */
const ruoyiBuiltInRanges = ['createTime', 'loginTime', 'operTime']
/** Times the server sets, e.g. `createTime`, `updatedAt`, `gmtModified`, `lastModifiedDate`. */
const serverTime = /^(gmt|last)?(create|update|modify|modifie|insert|delete)d?(time|date|at|on)?$/i
/** A single-quoted TypeScript literal, the way most projects format their code. */
const literal = (value: unknown) =>
  typeof value === 'string'
    ? `'${JSON.stringify(value).slice(1, -1).replace(/\\"/g, '"').replace(/'/g, "\\'")}'`
    : JSON.stringify(value)
/** A double-quoted attribute value for the generated template. */
const attribute = (value: string) => JSON.stringify(value)
const camel = (name: string) => name.charAt(0).toLowerCase() + name.slice(1)
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

type Operation = 'detail' | 'create' | 'update' | 'remove' | 'export' | 'import'

/**
 * The operations the backend exposes under `base`, read from the document's paths; undefined when
 * the document lists none there, in which case every operation is generated.
 */
function availableOperations(
  document: OpenApiDocument,
  base: string,
  preset: 'ruoyi' | 'rest'
): Set<Operation> | undefined {
  const paths = Object.entries(document.paths ?? {})
  if (!paths.some(([path]) => path === base || path.startsWith(`${base}/`))) return undefined
  const prefix = escapeRegExp(base)
  const param = '\\{[^/}]+\\}'
  const has = (method: string, pattern: string) =>
    paths.some(([path, item]) => new RegExp(`^${prefix}${pattern}$`).test(path) && item?.[method])
  const found = {
    detail: has('get', `/${param}`),
    create: has('post', ''),
    update: preset === 'ruoyi' ? has('put', '') : has('put', `/${param}`),
    remove: has('delete', `/${param}`),
    export: has('post', '/export'),
    import: has('post', '/importData')
  }
  return new Set((Object.keys(found) as Operation[]).filter((operation) => found[operation]))
}

/**
 * The document's name for a property. RuoYi's column comments list the codes after the name,
 * `状态（0正常 1停用）`; those belong to the dictionary.
 */
function describedLabel(schema: JsonSchema, preset: 'ruoyi' | 'rest'): string | undefined {
  const label = schema.description || schema.title
  return preset === 'ruoyi' ? label?.replace(/(?<=.)（\w+[=:：]?\s*[^\w\s%][^）]*）$/, '') : label
}

/**
 * Bean Validation matches the whole value, but springdoc copies the expression as is and
 * `RegExp` searches: `(1\d{10})?` would accept any text.
 */
function wholeMatch(pattern: string): string {
  const anchored = /^\^.*[^\\]\$$/.test(pattern) && !pattern.includes('|')
  return anchored ? pattern : `^(?:${pattern})$`
}

interface Field {
  prop: string
  tsType: string
  entries: string[]
}

function tsTypeOf(schema: JsonSchema): string {
  if (schema.enum) return schema.enum.map(literal).join(' | ')
  if (schema.type === 'integer' || schema.type === 'number') return 'number'
  if (schema.type === 'boolean') return 'boolean'
  if (schema.type === 'array') {
    const item = schema.items ? tsTypeOf(schema.items) : 'unknown'
    return item.includes('|') ? `(${item})[]` : `${item}[]`
  }
  return 'string'
}

/** Nested objects and lists of objects (e.g. `dept`, `roles`) are not form fields. */
const isScalar = (schema: JsonSchema) =>
  schema.type !== 'object' &&
  !schema.properties &&
  !(schema.type === 'array' && (schema.items?.type === 'object' || schema.items?.$ref))

function describeField(
  prop: string,
  schema: JsonSchema,
  options: Required<Pick<GenerateOptions, 'preset' | 'query' | 'dicts'>> & {
    label: string
    required: boolean
    primary: boolean
    /** The record's key, which a saved record has and a new one lacks. */
    primaryKey?: string
    /** `params` keys for this date range, unless RuoYi's `beginTime` and `endTime` apply. */
    rangeKeys?: [string, string]
  }
): Field {
  const entries = [`prop: ${literal(prop)}`, `label: ${literal(options.label)}`]
  const rules: string[] = []
  const dict = options.dicts[prop]
  // A list of plain values, e.g. `roleIds`, is picked from options rather than typed.
  const list = schema.type === 'array'
  const choices = list ? schema.items : schema
  const select = `valueType: '${list ? 'multiSelect' : 'select'}'`
  const dateTime = schema.format === 'date-time'
  const password = schema.format === 'password'
  const queried = options.query.includes(prop)
  const hidden = options.primary || schema.readOnly || (dateTime && serverTime.test(prop))
  // Java's `Date` is always `date-time`, also for a day; RuoYi's generator edits it as a day.
  const day = schema.format === 'date' || (options.preset === 'ruoyi' && !/time$/i.test(prop))

  if (dict) entries.push(select, `dict: ${literal(dict)}`)
  else if (choices?.enum) {
    const labels = choices['x-enum-descriptions'] ?? choices['x-enum-varnames'] ?? []
    const options = choices.enum.map(
      (value, index) =>
        `{ label: ${literal(labels[index] ?? String(value))}, value: ${literal(value)} }`
    )
    entries.push(select, `options: [${options.join(', ')}]`)
  } else if (list) entries.push(select, `options: [] /* TODO: load the choices of ${prop} */`)
  else if (schema.type === 'boolean') entries.push(`valueType: 'switch'`)
  else if (schema.type === 'integer' || schema.type === 'number')
    entries.push(`valueType: 'number'`)
  else if (schema.format === 'date' || (dateTime && !hidden))
    entries.push(`valueType: '${day ? 'date' : 'datetime'}'`)
  else if (password) entries.push(`valueType: 'password'`)
  else if ((schema.maxLength ?? 0) > 200) entries.push(`valueType: 'textarea'`)

  if (options.required && !hidden) rules.push('{ required: true }')
  if (schema.type === 'string') {
    // springdoc writes `minLength: 0` for every `@Size(max)`.
    if (schema.minLength) rules.push(`{ min: ${schema.minLength} }`)
    if (schema.maxLength !== undefined) rules.push(`{ max: ${schema.maxLength} }`)
    if (schema.pattern) {
      const pattern = options.preset === 'ruoyi' ? wholeMatch(schema.pattern) : schema.pattern
      rules.push(`{ pattern: new RegExp(${literal(pattern)}) }`)
    }
    if (schema.format === 'email') rules.push(`{ format: 'email' }`)
  } else if (schema.type === 'integer' || schema.type === 'number') {
    if (schema.minimum !== undefined) rules.push(`{ min: ${schema.minimum} }`)
    if (schema.maximum !== undefined) rules.push(`{ max: ${schema.maximum} }`)
  }
  if (rules.length && !hidden) entries.push(`rules: [${rules.join(', ')}]`)

  if (hidden) entries.push('form: false')
  if (options.primary) entries.push('list: false', 'detail: false')
  if (dateTime && (hidden || !day)) entries.push(`table: { format: 'datetime' }`)
  // A password is entered, never shown back, and set when the record is created: a required
  // one would otherwise be demanded again on every edit.
  if (password) {
    entries.push('table: false', 'detail: false')
    if (options.primaryKey) entries.push(`visible: (model) => !model.${options.primaryKey}`)
  }
  if (queried) {
    if (dateTime) {
      const keys = options.rangeKeys?.map(literal).join(', ') ?? ''
      // In the query only: on the field itself it would drop an edited date from the payload.
      const transform = options.preset === 'ruoyi' ? `, transform: ruoyiDateRange(${keys})` : ''
      entries.push(`query: { valueType: 'dateRange'${transform} }`)
    } else entries.push('query: true')
  }
  return { prop, tsType: tsTypeOf(schema), entries }
}

/**
 * Lists of plain values such as `roleIds`. RuoYi leaves them out of the list rows, sends some of
 * them beside `data` in the details, and on a save replaces the stored ones with the payload's.
 * They count even when omitted from the page.
 */
function idLists(options: GenerateOptions): [prop: string, tsType: string][] {
  return Object.entries(objectSchema(options.document, options.schema).properties ?? {})
    .map(([prop, schema]) => [prop, resolveRef(options.document, schema)] as const)
    .filter(([, schema]) => schema.type === 'array' && !schema.readOnly && isScalar(schema))
    .map(([prop, schema]) => [prop, tsTypeOf(schema)])
}

const wholeResponse = `/** Requests resolve to \`data\` only; this keeps what RuoYi sends beside it. */
const wholeResponse = {
  transformResponse: (body: string, _headers: unknown, status?: number) => {
    // A gateway's error page is not JSON: leave it to the request's own message.
    if (status !== 200) return body
    const response = JSON.parse(body)
    return { code: response.code, msg: response.msg, data: response }
  }
}

`

/** Loads the record with its id lists, wherever the backend put them. */
function detailWithLists(url: string, name: string, lists: [prop: string, tsType: string][]) {
  const types = lists.map(([prop, tsType]) => `${prop}?: ${tsType}`).join('; ')
  const names = lists.map(([prop]) => prop).join(', ')
  return `  // Saving replaces the stored ${names} with the ones sent: without this, any edit would
  // remove them all.
  detail: async (row) => {
    type Lists = { ${types} }
    const { data, ${lists.map(([prop]) => `${prop} = data.${prop}`).join(', ')} } = await request.get<
      { data: ${name} & Lists } & Lists
    >(${url}, wholeResponse)
    return { ...data, ${names} }
  }`
}

/** The properties a resource's page works with, and which of them is the record's key. */
function resourceProperties(options: GenerateOptions) {
  const preset = options.preset ?? 'ruoyi'
  const source = objectSchema(options.document, options.schema)
  const omit = new Set([...(options.omit ?? []), ...(preset === 'ruoyi' ? ruoyiAuditFields : [])])
  const scalars = Object.entries(source.properties ?? {})
    .map(([prop, schema]) => [prop, resolveRef(options.document, schema)] as const)
    .filter(([prop, schema]) => !omit.has(prop) && isScalar(schema))
  // springdoc repeats a superclass's properties in every entity, ahead of the entity's own.
  if (preset === 'ruoyi') {
    scalars.sort(([a], [b]) => Number(a in ruoyiLabels) - Number(b in ruoyiLabels))
  }
  // The key comes from every property: a server-generated `id` is read-only and often has no
  // description, and missing it would make the first `*Id` (e.g. `deptId`) the key.
  const primaryKey =
    options.primaryKey ??
    (scalars.some(([prop]) => prop === 'id')
      ? 'id'
      : scalars.find(([prop]) => /Id$/.test(prop))?.[0])
  // Read-only helpers without a description (RuoYi's `admin`) are not meant for people.
  const properties = scalars.filter(
    ([prop, schema]) =>
      prop === primaryKey || !(schema.readOnly && !schema.description && !schema.title)
  )
  if (!properties.length) throw new Error(`Schema "${options.schema}" has no scalar properties`)
  const labels = new Map(
    properties.map(([prop, schema]) => [
      prop,
      options.labels?.[prop] ||
        describedLabel(schema, preset) ||
        (preset === 'ruoyi' ? ruoyiLabels[prop] : undefined)
    ])
  )
  return { properties, primaryKey, labels, required: new Set(source.required ?? []) }
}

/** Properties that neither the document nor the options name in the user's language. */
export function unlabelledProperties(options: GenerateOptions): string[] {
  const { properties, labels } = resourceProperties(options)
  return properties.map(([prop]) => prop).filter((prop) => !labels.get(prop))
}

/** `schema.ts`, `api.ts` and `Page.vue` for one resource. */
export function generateCrud(options: GenerateOptions): Record<string, string> {
  const preset = options.preset ?? 'ruoyi'
  const name = options.name ?? options.schema
  const variable = camel(name)
  const { properties, primaryKey, labels, required } = resourceProperties(options)
  // RuoYi's generator reads a range from `params[beginValidUntil]` and so on. Its built-in
  // modules use `params[beginTime]`, where several ranges would overwrite each other.
  const dateRanges = properties.filter(
    ([prop, schema]) => options.query?.includes(prop) && schema.format === 'date-time'
  )
  const rangeKeys = (prop: string): [string, string] | undefined => {
    if (dateRanges.length < 2 && ruoyiBuiltInRanges.includes(prop)) return undefined
    const name = prop.charAt(0).toUpperCase() + prop.slice(1)
    return [`begin${name}`, `end${name}`]
  }
  const fields = properties.map(([prop, schema]) =>
    describeField(prop, schema, {
      preset,
      query: options.query ?? [],
      dicts: options.dicts ?? {},
      label: labels.get(prop) ?? prop,
      required: required.has(prop),
      primary: prop === primaryKey,
      primaryKey,
      rangeKeys: rangeKeys(prop)
    })
  )
  const usesDateRange = fields.some((field) =>
    field.entries.some((entry) => entry.includes('transform: ruoyiDateRange('))
  )
  const header = `// Generated by @hotshoe/codegen from the OpenAPI schema ${literal(options.schema)}; edit freely.\n`

  const schemaTs =
    header +
    `import { defineSchema } from '@hotshoe/core'\n` +
    (usesDateRange ? `import { ruoyiDateRange } from '@hotshoe/adapter-ruoyi'\n` : '') +
    `\nexport interface ${name} {\n` +
    fields
      .map(
        (field) =>
          `  ${field.prop}${field.prop === primaryKey || !required.has(field.prop) ? '?' : ''}: ${field.tsType}`
      )
      .join('\n') +
    `\n}\n\nexport const ${variable}Schema = defineSchema<${name}>([\n` +
    fields.map((field) => `  { ${field.entries.join(', ')} }`).join(',\n') +
    `\n])\n`

  if (options.importable && preset !== 'ruoyi') {
    throw new Error('Import endpoints follow RuoYi conventions; use the ruoyi preset')
  }
  const base = options.base ?? `/${variable}`
  const key = primaryKey ?? 'id'
  const requestImport = options.requestImport ?? '../../hotshoe'
  const available = availableOperations(options.document, base, preset)
  const offers = (operation: Operation) => !available || available.has(operation)
  const importable = Boolean(options.importable) && offers('import')
  const exportable = preset === 'ruoyi' && offers('export')
  const lists = preset === 'ruoyi' && offers('detail') ? idLists(options) : []
  const recordUrl = `\`${base}/\${row.${key}}\``
  const detail =
    offers('detail') &&
    (lists.length
      ? detailWithLists(recordUrl, name, lists)
      : `  detail: (row) => request.get(${recordUrl})`)
  const endpoints = (
    preset === 'ruoyi'
      ? [
          `  list: (params, { signal }) => request.get(${literal(`${base}/list`)}, { params, signal })`,
          detail,
          offers('create') && `  create: (payload) => request.post(${literal(base)}, payload)`,
          offers('update') && `  update: (payload) => request.put(${literal(base)}, payload)`,
          offers('remove') &&
            `  remove: (rows) => request.delete(\`${base}/\${rows.map((row) => row.${key}).join(',')}\`)`,
          exportable && `  export: ruoyiExport(request, ${literal(`${base}/export`)})`,
          importable && `  import: ruoyiImport(request, ${literal(`${base}/importData`)})`,
          importable &&
            `  importTemplate: ruoyiImportTemplate(request, ${literal(`${base}/importTemplate`)}, ${literal(`${options.entity ?? name}导入模板.xlsx`)})`
        ]
      : [
          `  list: (params, { signal }) => request.get(${literal(base)}, { params, signal })`,
          detail,
          offers('create') && `  create: (payload) => request.post(${literal(base)}, payload)`,
          offers('update') &&
            `  update: (payload) => request.put(\`${base}/\${payload.${key}}\`, payload)`,
          offers('remove') &&
            `  remove: (rows) => Promise.all(rows.map((row) => request.delete(\`${base}/\${row.${key}}\`)))`
        ]
  ).filter((line): line is string => Boolean(line))
  const ruoyiHelpers = [
    ...(exportable ? ['ruoyiExport'] : []),
    ...(importable ? ['ruoyiImport', 'ruoyiImportTemplate'] : [])
  ]
  const apiTs =
    header +
    `import type { CrudApi } from '@hotshoe/vue'\n` +
    (ruoyiHelpers.length
      ? `import { ${ruoyiHelpers.join(', ')} } from '@hotshoe/adapter-ruoyi'\n`
      : '') +
    `import { request } from ${literal(requestImport)}\n` +
    `import type { ${name} } from './schema'\n\n` +
    (lists.length ? wholeResponse : '') +
    `export const ${variable}Api: CrudApi<${name}> = {\n${endpoints.join(',\n')}\n}\n`

  // Name records by a required `*Name` field (shopName, not shopCode), then any required text,
  // then the first text field (an order's orderNo).
  const textFields = properties
    .filter(([prop, schema]) => prop !== primaryKey && schema.type === 'string' && !schema.format)
    .map(([prop]) => prop)
  const requiredText = textFields.filter((prop) => required.has(prop))
  const titleProp =
    requiredText.find((prop) => /Name$/.test(prop)) ?? requiredText[0] ?? textFields[0]
  // RuoYi's @PreAuthorize codes for the page's actions.
  const grants = options.permission
    ? Object.entries({
        ...(offers('create') ? { create: 'add' } : {}),
        ...(offers('update') ? { update: 'edit' } : {}),
        ...(offers('remove') ? { remove: 'remove' } : {}),
        ...(exportable ? { export: 'export' } : {}),
        ...(importable ? { import: 'import' } : {})
      }).map(([action, code]) => `  ${action}: ${literal(`${options.permission}:${code}`)}`)
    : []
  const pageVue =
    `<script setup lang="ts">\nimport { HsCrudPage${grants.length ? ', type CrudPermissions' : ''} } from '@hotshoe/vue'\n` +
    `import { ${variable}Api } from './api'\nimport { ${variable}Schema } from './schema'\n` +
    (grants.length ? `\nconst permissions: CrudPermissions = {\n${grants.join(',\n')}\n}\n` : '') +
    `</script>\n\n` +
    `<template>\n  <HsCrudPage\n    :schema="${variable}Schema"\n    :api="${variable}Api"\n` +
    `    entity=${attribute(options.entity ?? name)}\n    row-key=${attribute(key)}\n` +
    (titleProp ? `    title-prop=${attribute(titleProp)}\n` : '') +
    (grants.length ? `    :permissions="permissions"\n` : '') +
    `  />\n</template>\n`

  return { 'schema.ts': schemaTs, 'api.ts': apiTs, 'Page.vue': pageVue }
}
