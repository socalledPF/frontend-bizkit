import {
  defineComponent,
  h,
  reactive,
  shallowReactive,
  toRaw,
  toRef,
  type PropType,
  type VNode
} from 'vue'
import type { FieldSchema, MaybePromise, PermissionRequirement, Recordable } from '@hotshoe/shared'
import { viewSchema } from '@hotshoe/core'
import { HsButton, HsModalForm, HsProList, HsProTable, HsQueryForm } from './components'
import { useHotshoe } from './context'
import { HsImportDialog, type ImportRequest } from './importDialog'
import { HsTableToolbar, useTableSettings, type TableSettings } from './tableSettings'
import { useDownload, type DownloadFile } from './useDownload'
import { useForm, type FormController } from './useForm'
import { useList, type ListController } from './useList'
import {
  useTable,
  type TableController,
  type TableRequestContext,
  type TableSort
} from './useTable'

/** The backend operations a CRUD page performs; omitted ones hide their actions. */
export interface CrudApi<T extends object = Recordable> {
  list: (params: Recordable, context: TableRequestContext) => MaybePromise<unknown>
  /**
   * Loads the full record before it is viewed or edited, e.g. RuoYi's `GET /system/user/{id}`,
   * for lists that return only some fields; its result is merged over the row.
   */
  detail?: (row: T) => MaybePromise<unknown>
  create?: (payload: Recordable) => MaybePromise<unknown>
  update?: (payload: Recordable) => MaybePromise<unknown>
  remove?: (rows: T[]) => MaybePromise<unknown>
  export?: (params: Recordable) => MaybePromise<DownloadFile | Blob>
  import?: ImportRequest
  importTemplate?: () => MaybePromise<DownloadFile | Blob>
}

/** Settings for the import dialog; see `HsImportDialog`. */
export interface CrudImportOptions {
  title?: string
  /** Default `.xlsx,.xls`. */
  accept?: string
  /** Megabytes. */
  maxSize?: number
  updateLabel?: string
  /** Shown below the file, e.g. what updating does with empty cells. */
  tooltip?: string
}

/** Grants each action needs; actions without an entry are always shown. */
export interface CrudPermissions {
  create?: PermissionRequirement
  update?: PermissionRequirement
  remove?: PermissionRequirement
  export?: PermissionRequirement
  import?: PermissionRequirement
}

/** The built-in actions of a row, named like the operations of `CrudApi`. */
export type CrudRowAction = 'view' | 'update' | 'remove'

/** What a `ref` on `HsCrudPage` gives access to. */
export interface CrudPageInstance<T extends object = Recordable> {
  /** The query form. */
  readonly query: FormController<any>
  /** PC only. */
  readonly table?: TableController<T>
  /** Mobile only. */
  readonly list?: ListController<T>
  /** The column settings; not with `tableTools` off, nor on mobile. */
  readonly settings?: TableSettings
  /** The ticked rows. */
  readonly selected: T[]
  /** Loads the current page again; on mobile, the first one. */
  reload(): Promise<unknown>
}

export const crudPageProps = {
  schema: { type: Array as PropType<FieldSchema<any>[]>, required: true },
  api: { type: Object as PropType<CrudApi<any>>, required: true },
  /** The record's noun for titles and confirmations, e.g. `用户`. */
  entity: { type: String, default: '' },
  /** Field naming a record in confirmations and list cards; defaults to the first form field. */
  titleProp: { type: String, default: undefined },
  rowKey: {
    type: [String, Function] as PropType<string | ((row: Recordable) => string | number)>,
    default: 'id'
  },
  permissions: { type: Object as PropType<CrudPermissions>, default: () => ({}) },
  /**
   * Whether a row offers an action its `api` and `permissions` allow, e.g. only viewing for the
   * super administrator: `(row, action) => action === 'view' || !row.admin`. Batch delete
   * refuses a selection holding rows without `remove`.
   */
  rowActions: {
    type: Function as PropType<(row: any, action: CrudRowAction) => boolean>,
    default: undefined
  },
  /** Row checkboxes; by default shown when batch delete is allowed. */
  selectable: { type: Boolean, default: undefined },
  /** Width of the PC table's actions column, e.g. when `actions` adds buttons. */
  actionsWidth: { type: [String, Number] as PropType<string | number>, default: undefined },
  importOptions: { type: Object as PropType<CrudImportOptions>, default: () => ({}) },
  pageSize: { type: Number, default: 10 },
  formColumns: { type: Number, default: 2 },
  defaultSort: { type: Object as PropType<TableSort>, default: undefined },
  /**
   * Where records are created, edited and viewed: a dialog, a drawer from the right (PC), or
   * pages of their own: `page` emits `create`, `edit` and `view` for the host to route to a
   * `HsCrudForm`.
   */
  mode: { type: String as PropType<'modal' | 'drawer' | 'page'>, default: 'modal' },
  /** PC: refresh, density and column settings on the right of the toolbar. */
  tableTools: { type: Boolean, default: true },
  /** Remembers the column settings in `localStorage` under this key. */
  storageKey: { type: String, default: undefined }
} as const

export const crudPageEmits = {
  /** `mode: 'page'`: the user asked for a new record. */
  create: () => true,
  /** `mode: 'page'`: the user asked to edit this row. */
  edit: (_row: object) => true,
  /** `mode: 'page'`: the user asked to view this row. */
  view: (_row: object) => true
}

const prefixed = (slots: Record<string, unknown>, prefix: string) =>
  Object.fromEntries(Object.entries(slots).filter(([name]) => name.startsWith(prefix)))

/**
 * A complete CRUD page from one schema and an API object: query form, table (PC) or infinite
 * list (mobile), create/edit dialog, read-only detail, single and batch delete with
 * confirmation, export and import. Actions follow both the API and the user's permissions.
 * Slots: `toolbar` (`{ selected }`) and `actions` (`{ row, index }`) add actions; `cell-<prop>`
 * (also given `update(patch)` to write a saved value back into the row) and `field-<prop>`
 * customize cells and editor fields. A `ref` gives access to a `CrudPageInstance`.
 */
export const HsCrudPage = defineComponent({
  name: 'HsCrudPage',
  props: crudPageProps,
  emits: crudPageEmits,
  setup(props, { slots, expose, emit }) {
    const kit = useHotshoe()
    const { t } = kit
    const mobile = kit.adapter.platform === 'mobile'
    const query = useForm({ schema: props.schema, view: 'query' })
    const params = () => query.getPayload({ omitEmpty: true })
    const options = { request: props.api.list, params, pageSize: props.pageSize }
    const sorted = { ...options, defaultSort: props.defaultSort }
    const table = mobile ? undefined : useTable(sorted)
    const list = mobile ? useList(sorted) : undefined
    const settings =
      table && props.tableTools
        ? useTableSettings(props.schema, { storageKey: props.storageKey })
        : undefined
    const editor = useForm({ schema: props.schema })
    // The read-only dialog shows the detail facet, like HsDescriptions does.
    const viewer = useForm({ schema: viewSchema(props.schema, 'detail') as FieldSchema<any>[] })
    const exporter = useDownload((values: Recordable) => props.api.export!(values), {
      successMessage: t('crud.exported')
    })
    const state = reactive({
      editing: false,
      viewing: false,
      importing: false,
      creating: true,
      selected: [] as Recordable[]
    })
    // Rows waiting for a request, with the button that sent it.
    const busy = shallowReactive(new Map<Recordable, RowAction>())

    const reload = () => (table ? table.refresh() : list!.search())
    const source = table ?? list!
    const search = () => source.search()
    const allowed = (action: keyof CrudPermissions) =>
      Boolean(props.api[action]) && kit.can(props.permissions[action] ?? [])
    const offered = (row: Recordable, action: CrudRowAction) =>
      (action === 'view' || allowed(action)) && (props.rowActions?.(row, action) ?? true)
    const titleProp = props.titleProp ?? viewSchema(props.schema, 'form')[0]?.prop
    const nameOf = (row: Recordable) => String((titleProp && row[titleProp]) ?? '')
    const title = (key: 'crud.createTitle' | 'crud.editTitle' | 'crud.viewTitle') =>
      t(key, { entity: props.entity }).trim()
    const selectable = () => props.selectable ?? allowed('remove')

    /** Resolves to undefined on failure, which the request layer reports. */
    async function request<R>(rows: Recordable[], action: RowAction, run: () => Promise<R>) {
      // Raw, because a slot may get a proxy of the row.
      const keys = rows.map(toRaw)
      for (const key of keys) busy.set(key, action)
      try {
        return await run()
      } catch {
        return undefined
      } finally {
        for (const key of keys) busy.delete(key)
      }
    }

    // Without `detail` the dialogs open from the row at once.
    const load = (row: Recordable, action: RowAction) =>
      props.api.detail
        ? request([row], action, async () => {
            const record = await props.api.detail!(row)
            return record && typeof record === 'object' ? { ...row, ...record } : row
          })
        : row

    // Only the latest create, edit or view opens: a detail that returns after the user has
    // asked for another record must not replace the dialog they are looking at.
    let opening = 0

    async function open(row?: Recordable) {
      if (props.mode === 'page') return row ? emit('edit', row) : emit('create')
      const current = ++opening
      const record = row && (await load(row, 'edit'))
      if (current !== opening || (row && !record)) return
      state.creating = !row
      editor.reset(record ?? {})
      state.editing = true
    }

    async function view(row: Recordable) {
      if (props.mode === 'page') return emit('view', row)
      const current = ++opening
      const record = await load(row, 'view')
      if (current !== opening || !record) return
      viewer.reset(record)
      state.viewing = true
    }

    // Reports from here rather than on the dialog's `success`: by then the user may have closed
    // it and opened another record, and `creating` would describe that one.
    async function save(payload: Recordable) {
      const { creating } = state
      await (creating ? props.api.create! : props.api.update!)(payload)
      kit.feedback.message({
        type: 'success',
        content: t(creating ? 'crud.created' : 'crud.updated')
      })
      void reload()
    }

    // An import that fails may have saved the valid rows, as RuoYi's does, so the rows on screen
    // are reloaded either way; the request layer reports the failure.
    const importFile: ImportRequest = async (file, options) => {
      try {
        return await props.api.import!(file, options)
      } catch (error) {
        void reload()
        throw error
      }
    }

    async function remove(rows: Recordable[]) {
      const kept = rows.find((row) => !offered(row, 'remove'))
      if (kept) {
        const content = t('crud.notRemovable', { name: nameOf(kept) })
        return kit.feedback.message({ type: 'warning', content })
      }
      const content =
        rows.length === 1
          ? t('crud.removeConfirm', { entity: props.entity, name: nameOf(rows[0]) })
          : t('crud.removeSelectedConfirm', { entity: props.entity, count: rows.length })
      if (!(await kit.feedback.confirm({ content }))) return
      // The deleted rows stay on screen until the reload ends.
      await request(rows, 'delete', async () => {
        await props.api.remove!(rows)
        kit.feedback.message({ type: 'success', content: t('crud.removed') })
        state.selected = []
        await reload()
      })
    }

    expose({ query, table, list, settings, reload, selected: toRef(state, 'selected') })

    const button = (label: string, onClick: () => unknown, extra: Recordable = {}) =>
      h(HsButton, { onClick, ...extra }, () => label)

    const toolbar = (): VNode[] =>
      [
        allowed('create') && button(t('common.create'), () => open(), { type: 'primary' }),
        !mobile &&
          allowed('remove') &&
          button(t('crud.removeSelected'), () => remove(state.selected), {
            type: 'danger',
            disabled: !state.selected.length || busy.size > 0
          }),
        allowed('export') &&
          button(t('crud.export'), () => exporter.run(params()), { loading: exporter.loading }),
        allowed('import') && button(t('crud.import'), () => (state.importing = true)),
        ...(slots.toolbar?.({ selected: state.selected }) ?? [])
      ].filter((node): node is VNode => Boolean(node))

    const actions = (scope: { row: Recordable; index: number }): VNode[] => {
      const current = busy.get(toRaw(scope.row))
      const action = (name: RowAction, onClick: () => unknown, type = 'primary') =>
        button(t(`common.${name}`), onClick, {
          variant: 'text',
          type,
          size: 'small',
          disabled: Boolean(current),
          loading: current === name
        })
      return [
        offered(scope.row, 'view') && action('view', () => view(scope.row)),
        offered(scope.row, 'update') && action('edit', () => open(scope.row)),
        offered(scope.row, 'remove') && action('delete', () => remove([scope.row]), 'danger'),
        ...(slots.actions?.(scope) ?? [])
      ].filter((node): node is VNode => Boolean(node))
    }

    const toolbarRow = () =>
      settings
        ? h(HsTableToolbar, { table, settings }, toolbar)
        : h(
            'div',
            {
              class: 'hs-table-toolbar',
              style: { display: 'flex', flexWrap: 'wrap', gap: '8px' }
            },
            toolbar()
          )
    // Cell slots also get `update(patch)`, which writes a saved value back into the row.
    const cells = Object.fromEntries(
      Object.entries(prefixed(slots, 'cell-')).map(([name, slot]) => [
        name,
        (scope: { row: Recordable }) =>
          (slot as (scope: Recordable) => unknown)({
            ...scope,
            update: (patch: Recordable) => source.updateRow(scope.row, patch)
          })
      ])
    )

    // minmax(0, 1fr) keeps wide tables scrolling inside their column instead of widening it.
    const layout = { display: 'grid', gap: '16px', gridTemplateColumns: 'minmax(0, 1fr)' }

    return () => {
      const dialogs = props.mode !== 'page'
      const placement = props.mode === 'drawer' ? 'drawer' : 'dialog'
      return h('div', { class: 'hs-crud-page', style: layout }, [
        h(HsQueryForm, {
          form: query,
          loading: table ? table.loading : list!.loading && !list!.refreshing,
          onSearch: search,
          onReset: search
        }),
        list
          ? h(
              HsProList,
              { list, schema: props.schema, rowKey: props.rowKey, titleProp },
              { toolbar: toolbarRow, actions, ...cells }
            )
          : h(
              HsProTable,
              {
                table: table!,
                schema: props.schema,
                rowKey: props.rowKey,
                selection: selectable(),
                columns: settings?.columns,
                size: settings?.size ?? 'default',
                ...(props.actionsWidth === undefined ? {} : { actionsWidth: props.actionsWidth }),
                onSelectionChange: (rows: Recordable[]) => (state.selected = rows)
              },
              { toolbar: toolbarRow, actions, ...cells }
            ),
        dialogs &&
          h(
            HsModalForm,
            {
              open: state.editing,
              placement,
              title: title(state.creating ? 'crud.createTitle' : 'crud.editTitle'),
              form: editor,
              submit: save,
              columns: props.formColumns,
              width: props.formColumns > 1 ? 720 : 560,
              'onUpdate:open': (value: boolean) => (state.editing = value)
            },
            prefixed(slots, 'field-')
          ),
        dialogs &&
          h(HsModalForm, {
            open: state.viewing,
            placement,
            title: title('crud.viewTitle'),
            form: viewer,
            readonly: true,
            columns: props.formColumns,
            width: props.formColumns > 1 ? 720 : 560,
            'onUpdate:open': (value: boolean) => (state.viewing = value)
          }),
        allowed('import') &&
          h(HsImportDialog, {
            ...props.importOptions,
            open: state.importing,
            request: importFile,
            template: props.api.importTemplate,
            'onUpdate:open': (value: boolean) => (state.importing = value),
            onSuccess: () => void reload()
          })
      ])
    }
  }
})

type RowAction = 'view' | 'edit' | 'delete'
