/** The subset of OpenAPI 3 / Swagger 2 the generator reads. */
export interface JsonSchema {
  type?: string
  format?: string
  enum?: Array<string | number | boolean>
  'x-enum-descriptions'?: string[]
  'x-enum-varnames'?: string[]
  title?: string
  description?: string
  properties?: Record<string, JsonSchema>
  required?: string[]
  items?: JsonSchema
  allOf?: JsonSchema[]
  $ref?: string
  maxLength?: number
  minLength?: number
  minimum?: number
  maximum?: number
  pattern?: string
  readOnly?: boolean
}

export interface OpenApiDocument {
  components?: { schemas?: Record<string, JsonSchema> }
  definitions?: Record<string, JsonSchema>
}

const schemasOf = (document: OpenApiDocument) =>
  document.components?.schemas ?? document.definitions ?? {}

export function resolveRef(document: OpenApiDocument, schema: JsonSchema): JsonSchema {
  if (!schema.$ref) return schema
  const name = schema.$ref.split('/').pop()!
  const target = schemasOf(document)[name]
  if (!target) throw new Error(`Unresolved reference ${schema.$ref}`)
  return resolveRef(document, target)
}

/** A component schema with `allOf` merged, so inherited base-entity fields are included. */
export function objectSchema(document: OpenApiDocument, name: string): JsonSchema {
  const schema = schemasOf(document)[name]
  if (!schema) {
    const known = Object.keys(schemasOf(document)).join(', ') || 'none'
    throw new Error(`Schema "${name}" not found; available: ${known}`)
  }
  const merge = (current: JsonSchema): JsonSchema => {
    const resolved = resolveRef(document, current)
    const parts = (resolved.allOf ?? []).map(merge)
    return {
      ...resolved,
      properties: Object.assign({}, ...parts.map((part) => part.properties), resolved.properties),
      required: [...parts.flatMap((part) => part.required ?? []), ...(resolved.required ?? [])]
    }
  }
  return merge(schema)
}
