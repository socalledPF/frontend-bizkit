export type Recordable<T = unknown> = Record<string, T>
export type MaybePromise<T> = T | Promise<T>

export type ApiCode = string | number

/** The `{ code, msg, data }` envelope most admin backends wrap responses in. */
export interface ApiResponse<T = unknown> extends Recordable {
  code: ApiCode
  msg?: string
  message?: string
  data?: T
  rows?: unknown[]
  total?: number
}

export interface PageQuery {
  pageNum: number
  pageSize: number
}

export interface PageResult<T> {
  list: T[]
  total: number
  raw?: unknown
}

export type FieldOptionValue = string | number | boolean

/** Visual tone of an option when shown as a tag, e.g. dictionary status values. */
export type OptionTone = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info'

export interface FieldOption<V extends FieldOptionValue = FieldOptionValue> {
  label: string
  value: V
  disabled?: boolean
  tone?: OptionTone
  /** Nested options for `treeSelect` and `cascader`; values are unique across the tree. */
  children?: FieldOption<V>[]
}

/** Loads dictionary options for schema fields with `dict`. */
export type DictLoader = (type: string) => MaybePromise<FieldOption[]>

/** A file the backend has accepted; the value of `upload` fields is a list of these. */
export interface UploadItem {
  name: string
  url?: string
  /** Backend id, e.g. an OSS id. */
  id?: string | number
  size?: number
  type?: string
  /** The picked file, for uploads kept local until a form submits them (e.g. imports). */
  file?: File
}

export interface UploadContext {
  signal: AbortSignal
  /** 0–100 */
  onProgress(percent: number): void
}

/** Sends one file to the backend; the host provides it through `createHotshoe({ upload })`. */
export type UploadRequest = (file: File, context: UploadContext) => Promise<UploadItem>

export type PermissionRequirement = string | readonly string[]

/** What a permission check asks for; `any` (default) or `all` of the listed values. */
export interface PermissionQuery {
  permission?: PermissionRequirement
  roles?: PermissionRequirement
  match?: 'any' | 'all'
}

/** The current user's grants, read on every check so they can come from a store. */
export interface PermissionOptions {
  permissions?: () => readonly string[] | undefined
  roles?: () => readonly string[] | undefined
  /** Grant everything; default `['*:*:*']`. */
  superPermissions?: readonly string[]
  /** Grant every role check; default `['admin']`. */
  superRoles?: readonly string[]
  /** Replaces the built-in matching entirely. */
  check?: (query: PermissionQuery, grants: { permissions: string[]; roles: string[] }) => boolean
}

/**
 * Maps every value type to the shape of its model value. Business code adds its own types
 * through module augmentation and gets them type-checked everywhere a schema is written:
 *
 * ```ts
 * declare module '@hotshoe/shared' {
 *   interface ValueTypeMap { orgPicker: string[] }
 * }
 * ```
 */
export interface ValueTypeMap {
  text: string
  textarea: string
  number: number
  switch: boolean
  select: FieldOptionValue
  radio: FieldOptionValue
  checkbox: FieldOptionValue[]
  /** `YYYY-MM-DD` */
  date: string
  /** `[start, end]`, both `YYYY-MM-DD` */
  dateRange: [string, string]
  /** Uploaded files; only completed uploads are part of the value. */
  upload: UploadItem[]
  /** Masked input; read-only views never show the value. */
  password: string
  /** Several values picked from a dropdown. */
  multiSelect: FieldOptionValue[]
  /** `YYYY-MM-DD HH:mm:ss` */
  datetime: string
  /** `[start, end]`, both `YYYY-MM-DD HH:mm:ss` */
  datetimeRange: [string, string]
  /** `HH:mm:ss` */
  time: string
  /** The value of any node in a tree of options, e.g. a department. */
  treeSelect: FieldOptionValue
  /** The path of values from a root option to a leaf, e.g. province, city, district. */
  cascader: FieldOptionValue[]
  /** An option found by searching the backend; see `FieldSchema.remote`. */
  remoteSelect: FieldOptionValue
  /** Rows of a detail table, e.g. an order's items; `FieldSchema.columns` describes a row. */
  subTable: Recordable[]
}

export type ValueType = Extract<keyof ValueTypeMap, string>

/** Value types every UI adapter must implement; the conformance suite enforces this list. */
export const BUILTIN_VALUE_TYPES = [
  'text',
  'textarea',
  'number',
  'switch',
  'select',
  'radio',
  'checkbox',
  'date',
  'dateRange',
  'upload',
  'password',
  'multiSelect',
  'datetime',
  'datetimeRange',
  'time',
  'treeSelect',
  'cascader',
  'remoteSelect',
  'subTable'
] as const satisfies readonly ValueType[]

export type BuiltinValueType = (typeof BUILTIN_VALUE_TYPES)[number]

/** Value types whose control picks from `options`. */
export const OPTION_VALUE_TYPES: readonly ValueType[] = [
  'select',
  'radio',
  'checkbox',
  'multiSelect',
  'treeSelect',
  'cascader',
  'remoteSelect'
]

export type FieldFlag<M> = boolean | ((model: M) => boolean)

export interface FieldRule<M = Recordable> {
  required?: boolean
  /** Length for strings and arrays, value for numbers. */
  min?: number
  max?: number
  pattern?: RegExp
  /** Built-in formats; mobile is a mainland China mobile number. */
  format?: 'email' | 'mobile' | 'url'
  /** Return `false` or a message to fail; may be async. */
  validator?: (value: unknown, model: M) => MaybePromise<boolean | string | void>
  /**
   * Other fields the validator reads: once the field has been validated, a change of theirs
   * validates it again, e.g. an upper limit when the lower one changes.
   */
  revalidateOn?: Extract<keyof M, string>[]
  /** Overrides the localized default message. */
  message?: string
}

export interface OptionsContext<M> {
  model: M
}

export type FieldOptionsSource<M> =
  FieldOption[] | ((context: OptionsContext<M>) => MaybePromise<FieldOption[]>)

export interface RemoteContext<M> {
  model: M
  /** Aborted when a newer search starts or the field unmounts. */
  signal: AbortSignal
}

/** How a `remoteSelect` field finds its options on the backend. */
export interface RemoteOptions<M = Recordable> {
  /** Options matching what the user typed; `''` when the dropdown opens. */
  search: (keyword: string, context: RemoteContext<M>) => MaybePromise<FieldOption[]>
  /**
   * Options for values the searches have not returned, e.g. the saved manager when an edit
   * form opens; without it such values show as they are.
   */
  resolve?: (values: FieldOptionValue[], context: RemoteContext<M>) => MaybePromise<FieldOption[]>
  /** Milliseconds to wait after the last keystroke; default 300. */
  debounce?: number
}

/** Display formats used by tables, descriptions and read-only views. */
export type DisplayFormat<M = Recordable> =
  'money' | 'percent' | 'datetime' | ((value: unknown, row: M) => string)

interface FacetBase<M> {
  valueType?: ValueType
  placeholder?: string
  fieldProps?: Recordable
  /** Display order within this view; lower comes first. */
  order?: number
  visible?: FieldFlag<M>
}

export interface QueryFacet<M> extends FacetBase<M> {
  defaultValue?: unknown
  /** Columns this field spans in the query grid. */
  span?: number
  /**
   * Maps the searched value instead of the field's own `transform`, which forms use as well:
   * an editable date searched as a range must still be saved as a date.
   */
  transform?: (value: unknown, model: M) => Recordable
}

export interface FormFacet<M> extends FacetBase<M> {
  defaultValue?: unknown
  rules?: FieldRule<M>[]
  disabled?: FieldFlag<M>
  span?: number
  /** Help text shown under the control. */
  tooltip?: string
}

export interface ColumnFacet<M> extends FacetBase<M> {
  width?: number | string
  minWidth?: number | string
  align?: 'left' | 'center' | 'right'
  fixed?: 'left' | 'right'
  /** Truncate long text with a tooltip; defaults to true. */
  ellipsis?: boolean
  format?: DisplayFormat<M>
  /** Let users sort by this column; the table asks the backend through `useTable`. */
  sortable?: boolean
}

/** Mobile list cards; extends the table facet, so set only what differs from the table. */
export interface ListFacet<M> extends FacetBase<M> {
  format?: DisplayFormat<M>
}

export interface DetailFacet<M> extends FacetBase<M> {
  span?: number
  format?: DisplayFormat<M>
}

/**
 * One schema entry drives query, table, list, form and detail views. Facets override the
 * shared settings per view; `query` is opt-in, `list` follows `table` unless set, and the
 * other views include a field unless set to `false`.
 */
export interface FieldSchema<M extends object = Recordable> {
  prop: Extract<keyof M, string>
  label: string
  valueType?: ValueType
  placeholder?: string
  /** Static options, or a loader called with the model (re-run when `dependencies` change). */
  options?: FieldOptionsSource<M>
  /** Backend search for `remoteSelect`; `options` may still list known choices. */
  remote?: RemoteOptions<M>
  /**
   * The fields of one row of a `subTable`: their `form` facet edits a row, their `detail` facet
   * shows it, and their rules, defaults, `parse` and `transform` apply to every row.
   */
  columns?: FieldSchema<any>[]
  /** Dictionary type resolved through the host's dict loader. */
  dict?: string
  /** Props whose changes re-run `options` and clear this field's value. */
  dependencies?: Extract<keyof M, string>[]
  defaultValue?: unknown
  rules?: FieldRule<M>[]
  /** Passed through untouched to the native UI component. */
  fieldProps?: Recordable
  visible?: FieldFlag<M>
  disabled?: FieldFlag<M>
  /** Maps the field value onto the submitted payload, e.g. a date range to start/end keys. */
  transform?: (value: unknown, model: M) => Recordable
  /**
   * Reads the field's value from a record when a form is filled from one (edit, detail): the
   * inverse of `transform`, e.g. a photo URL into an upload list, or `beginTime` and `endTime`
   * into a date range. Returning `undefined` keeps the record's own value.
   */
  parse?: (record: Recordable) => unknown
  query?: boolean | QueryFacet<M>
  table?: boolean | ColumnFacet<M>
  list?: boolean | ListFacet<M>
  form?: boolean | FormFacet<M>
  detail?: boolean | DetailFacet<M>
}

export type SchemaView = 'query' | 'table' | 'list' | 'form' | 'detail'
