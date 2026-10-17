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
const literal = (value: unknown) => JSON.stringify(value)
const camel = (name: string) => name.charAt(0).toLowerCase() + name.slice(1)

interface Field {
  prop: string
  tsType: string
  entries: string[]
}

function tsTypeOf(schema: JsonSchema): string {
  if (schema.enum) return schema.enum.map(literal).join(' | ')
  if (schema.type === 'integer' || schema.type === 'number') return 'number'
  if (schema.type === 'boolean') return 'boolean'
  if (schema.type === 'array') return `${schema.items ? tsTypeOf(schema.items) : 'unknown'}[]`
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
    required: boolean
    primary: boolean
  }
): Field {
  const entries = [
    `prop: ${literal(prop)}`,
    `label: ${literal(schema.description || schema.title || prop)}`
  ]
  const rules: string[] = []
  const dict = options.dicts[prop]
  const dateTime = schema.format === 'date-time'
  const queried = options.query.includes(prop)
  const hidden = options.primary || schema.readOnly || dateTime

  if (dict) entries.push(`valueType: 'select'`, `dict: ${literal(dict)}`)
  else if (schema.enum) {
    const labels = schema['x-enum-descriptions'] ?? schema['x-enum-varnames'] ?? []
    const options = schema.enum.map(
      (value, index) =>
        `{ label: ${literal(labels[index] ?? String(value))}, value: ${literal(value)} }`
    )
    entries.push(`valueType: 'select'`, `options: [${options.join(', ')}]`)
  } else if (schema.type === 'boolean') entries.push(`valueType: 'switch'`)
  else if (schema.type === 'integer' || schema.type === 'number')
    entries.push(`valueType: 'number'`)
  else if (schema.format === 'date') entries.push(`valueType: 'date'`)
  else if ((schema.maxLength ?? 0) > 200) entries.push(`valueType: 'textarea'`)

  if (options.required && !hidden) rules.push('{ required: true }')
  if (schema.type === 'string') {
    if (schema.minLength !== undefined) rules.push(`{ min: ${schema.minLength} }`)
    if (schema.maxLength !== undefined) rules.push(`{ max: ${schema.maxLength} }`)
    if (schema.pattern) rules.push(`{ pattern: new RegExp(${literal(schema.pattern)}) }`)
    if (schema.format === 'email') rules.push(`{ format: 'email' }`)
  } else if (schema.type === 'integer' || schema.type === 'number') {
    if (schema.minimum !== undefined) rules.push(`{ min: ${schema.minimum} }`)
    if (schema.maximum !== undefined) rules.push(`{ max: ${schema.maximum} }`)
  }
  if (rules.length && !hidden) entries.push(`rules: [${rules.join(', ')}]`)

  if (hidden) entries.push('form: false')
  if (options.primary) entries.push('list: false', 'detail: false')
  if (dateTime) entries.push(`table: { format: 'datetime' }`)
  if (queried) {
    if (dateTime) {
      entries.push(`query: { valueType: 'dateRange' }`)
      if (options.preset === 'ruoyi') entries.push('transform: ruoyiDateRange()')
    } else entries.push('query: true')
  }
  return { prop, tsType: tsTypeOf(schema), entries }
}

/** `schema.ts`, `api.ts` and `Page.vue` for one resource. */
export function generateCrud(options: GenerateOptions): Record<string, string> {
  const preset = options.preset ?? 'ruoyi'
  const source = objectSchema(options.document, options.schema)
  const name = options.name ?? options.schema
  const variable = camel(name)
  const omit = new Set([...(options.omit ?? []), ...(preset === 'ruoyi' ? ruoyiAuditFields : [])])
  const properties = Object.entries(source.properties ?? {})
    .map(([prop, schema]) => [prop, resolveRef(options.document, schema)] as const)
    .filter(([prop, schema]) => !omit.has(prop) && isScalar(schema))
  if (!properties.length) throw new Error(`Schema "${options.schema}" has no scalar properties`)
  const primaryKey =
    options.primaryKey ??
    (properties.some(([prop]) => prop === 'id')
      ? 'id'
      : properties.find(([prop]) => /Id$/.test(prop))?.[0])
  const required = new Set(source.required ?? [])
  const fields = properties.map(([prop, schema]) =>
    describeField(prop, schema, {
      preset,
      query: options.query ?? [],
      dicts: options.dicts ?? {},
      required: required.has(prop),
      primary: prop === primaryKey
    })
  )
  const usesDateRange = fields.some((field) =>
    field.entries.includes('transform: ruoyiDateRange()')
  )
  const header = `// Generated by @bizkit/codegen from the OpenAPI schema ${literal(options.schema)}; edit freely.\n`

  const schemaTs =
    header +
    `import { defineSchema } from '@bizkit/core'\n` +
    (usesDateRange ? `import { ruoyiDateRange } from '@bizkit/adapter-ruoyi'\n` : '') +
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
  const requestImport = options.requestImport ?? '../../bizkit'
  const endpoints =
    preset === 'ruoyi'
      ? [
          `  list: (params, { signal }) => request.get(${literal(`${base}/list`)}, { params, signal })`,
          `  create: (payload) => request.post(${literal(base)}, payload)`,
          `  update: (payload) => request.put(${literal(base)}, payload)`,
          `  remove: (rows) => request.delete(\`${base}/\${rows.map((row) => row.${key}).join(',')}\`)`,
          `  export: ruoyiExport(request, ${literal(`${base}/export`)})`,
          ...(options.importable
            ? [
                `  import: ruoyiImport(request, ${literal(`${base}/importData`)})`,
                `  importTemplate: ruoyiImportTemplate(request, ${literal(`${base}/importTemplate`)}, ${literal(`${options.entity ?? name}导入模板.xlsx`)})`
              ]
            : [])
        ]
      : [
          `  list: (params, { signal }) => request.get(${literal(base)}, { params, signal })`,
          `  create: (payload) => request.post(${literal(base)}, payload)`,
          `  update: (payload) => request.put(\`${base}/\${payload.${key}}\`, payload)`,
          `  remove: (rows) => Promise.all(rows.map((row) => request.delete(\`${base}/\${row.${key}}\`)))`
        ]
  const ruoyiHelpers = [
    'ruoyiExport',
    ...(options.importable ? ['ruoyiImport', 'ruoyiImportTemplate'] : [])
  ]
  const apiTs =
    header +
    `import type { CrudApi } from '@bizkit/vue'\n` +
    (preset === 'ruoyi'
      ? `import { ${ruoyiHelpers.join(', ')} } from '@bizkit/adapter-ruoyi'\n`
      : '') +
    `import { request } from ${literal(requestImport)}\n` +
    `import type { ${name} } from './schema'\n\n` +
    `export const ${variable}Api: CrudApi<${name}> = {\n${endpoints.join(',\n')}\n}\n`

  // Name records by a required text field when there is one (e.g. userName), else any text.
  const textFields = properties
    .filter(([prop, schema]) => prop !== primaryKey && schema.type === 'string' && !schema.format)
    .map(([prop]) => prop)
  const titleProp = textFields.find((prop) => required.has(prop)) ?? textFields[0]
  // RuoYi's @PreAuthorize codes for the page's actions.
  const grants = options.permission
    ? Object.entries({
        create: 'add',
        update: 'edit',
        remove: 'remove',
        ...(preset === 'ruoyi' ? { export: 'export' } : {}),
        ...(options.importable ? { import: 'import' } : {})
      }).map(([action, code]) => `  ${action}: ${literal(`${options.permission}:${code}`)}`)
    : []
  const pageVue =
    `<script setup lang="ts">\nimport { BizCrudPage${grants.length ? ', type CrudPermissions' : ''} } from '@bizkit/vue'\n` +
    `import { ${variable}Api } from './api'\nimport { ${variable}Schema } from './schema'\n` +
    (grants.length ? `\nconst permissions: CrudPermissions = {\n${grants.join(',\n')}\n}\n` : '') +
    `</script>\n\n` +
    `<template>\n  <BizCrudPage\n    :schema="${variable}Schema"\n    :api="${variable}Api"\n` +
    `    entity=${literal(options.entity ?? name)}\n    row-key=${literal(key)}\n` +
    (titleProp ? `    title-prop=${literal(titleProp)}\n` : '') +
    (grants.length ? `    :permissions="permissions"\n` : '') +
    `  />\n</template>\n`

  return { 'schema.ts': schemaTs, 'api.ts': apiTs, 'Page.vue': pageVue }
}
