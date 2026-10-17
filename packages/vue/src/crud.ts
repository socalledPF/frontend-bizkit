import { defineComponent, h, reactive, type PropType, type VNode } from 'vue'
import type { FieldSchema, MaybePromise, PermissionRequirement, Recordable } from '@bizkit/shared'
import { viewSchema } from '@bizkit/core'
import { BizButton, BizModalForm, BizProList, BizProTable, BizQueryForm } from './components'
import { useBizKit } from './context'
import { BizImportDialog, type ImportRequest } from './importDialog'
import { useDownload, type DownloadFile } from './useDownload'
import { useForm } from './useForm'
import { useList } from './useList'
import { useTable, type TableRequestContext } from './useTable'

/** The backend operations a CRUD page performs; omitted ones hide their actions. */
export interface CrudApi<T extends object = Recordable> {
  list: (params: Recordable, context: TableRequestContext) => MaybePromise<unknown>
  create?: (payload: Recordable) => MaybePromise<unknown>
  update?: (payload: Recordable) => MaybePromise<unknown>
  remove?: (rows: T[]) => MaybePromise<unknown>
  export?: (params: Recordable) => MaybePromise<DownloadFile | Blob>
  import?: ImportRequest
  importTemplate?: () => MaybePromise<DownloadFile | Blob>
}

/** Grants each action needs; actions without an entry are always shown. */
export interface CrudPermissions {
  create?: PermissionRequirement
  update?: PermissionRequirement
  remove?: PermissionRequirement
  export?: PermissionRequirement
  import?: PermissionRequirement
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
  pageSize: { type: Number, default: 10 },
  formColumns: { type: Number, default: 2 }
} as const

const prefixed = (slots: Record<string, unknown>, prefix: string) =>
  Object.fromEntries(Object.entries(slots).filter(([name]) => name.startsWith(prefix)))

/**
 * A complete CRUD page from one schema and an API object: query form, table (PC) or infinite
 * list (mobile), create/edit dialog, read-only detail, single and batch delete with
 * confirmation, export and import. Actions follow both the API and the user's permissions.
 * Slots: `toolbar` and `actions` (`{ row, index }`) add actions; `cell-<prop>` and `field-<prop>`
 * customize cells and editor fields.
 */
export const BizCrudPage = defineComponent({
  name: 'BizCrudPage',
  props: crudPageProps,
  setup(props, { slots, expose }) {
    const kit = useBizKit()
    const { t } = kit
    const mobile = kit.adapter.platform === 'mobile'
    const query = useForm({ schema: props.schema, view: 'query' })
    const params = () => query.getPayload({ omitEmpty: true })
    const options = { request: props.api.list, params, pageSize: props.pageSize }
    const table = mobile ? undefined : useTable(options)
    const list = mobile ? useList(options) : undefined
    const editor = useForm({ schema: props.schema })
    const viewer = useForm({ schema: props.schema })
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

    const reload = () => (table ? table.refresh() : list!.search())
    const search = () => (table ? table.search() : list!.search())
    const allowed = (action: keyof CrudPermissions) =>
      Boolean(props.api[action]) && kit.can(props.permissions[action] ?? [])
    const titleProp = props.titleProp ?? viewSchema(props.schema, 'form')[0]?.prop
    const nameOf = (row: Recordable) => String((titleProp && row[titleProp]) ?? '')
    const title = (key: 'crud.createTitle' | 'crud.editTitle' | 'crud.viewTitle') =>
      t(key, { entity: props.entity }).trim()

    function open(row?: Recordable) {
      state.creating = !row
      editor.reset(row ?? {})
      state.editing = true
    }

    function view(row: Recordable) {
      viewer.reset(row)
      state.viewing = true
    }

    async function save(payload: Recordable) {
      await (state.creating ? props.api.create! : props.api.update!)(payload)
    }

    function saved() {
      kit.feedback.message({
        type: 'success',
        content: t(state.creating ? 'crud.created' : 'crud.updated')
      })
      void reload()
    }

    async function remove(rows: Recordable[]) {
      const content =
        rows.length === 1
          ? t('crud.removeConfirm', { entity: props.entity, name: nameOf(rows[0]) })
          : t('crud.removeSelectedConfirm', { entity: props.entity, count: rows.length })
      if (!(await kit.feedback.confirm({ content }))) return
      try {
        await props.api.remove!(rows)
      } catch {
        // The request layer reports the failure; keep the rows as they are.
        return
      }
      kit.feedback.message({ type: 'success', content: t('crud.removed') })
      state.selected = []
      void reload()
    }

    expose({ query, table, list, reload })

    const button = (label: string, onClick: () => unknown, extra: Recordable = {}) =>
      h(BizButton, { onClick, ...extra }, () => label)
    const link = { variant: 'text', type: 'primary', size: 'small' }

    const toolbar = (): VNode[] =>
      [
        allowed('create') && button(t('common.create'), () => open(), { type: 'primary' }),
        !mobile &&
          allowed('remove') &&
          button(t('crud.removeSelected'), () => remove(state.selected), {
            type: 'danger',
            disabled: !state.selected.length
          }),
        allowed('export') &&
          button(t('crud.export'), () => exporter.run(params()), { loading: exporter.loading }),
        allowed('import') && button(t('crud.import'), () => (state.importing = true)),
        ...(slots.toolbar?.() ?? [])
      ].filter((node): node is VNode => Boolean(node))

    const actions = (scope: { row: Recordable; index: number }): VNode[] =>
      [
        button(t('common.view'), () => view(scope.row), link),
        allowed('update') && button(t('common.edit'), () => open(scope.row), link),
        allowed('remove') &&
          button(t('common.delete'), () => remove([scope.row]), { ...link, type: 'danger' }),
        ...(slots.actions?.(scope) ?? [])
      ].filter((node): node is VNode => Boolean(node))

    const toolbarRow = () =>
      h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px' } }, toolbar())
    const cells = prefixed(slots, 'cell-')

    // minmax(0, 1fr) keeps wide tables scrolling inside their column instead of widening it.
    const layout = { display: 'grid', gap: '16px', gridTemplateColumns: 'minmax(0, 1fr)' }

    return () =>
      h('div', { class: 'bk-crud-page', style: layout }, [
        h(BizQueryForm, {
          form: query,
          loading: table ? table.loading : list!.loading && !list!.refreshing,
          onSearch: search,
          onReset: search
        }),
        list
          ? h(
              BizProList,
              { list, schema: props.schema, rowKey: props.rowKey, titleProp },
              { toolbar: toolbarRow, actions, ...cells }
            )
          : h(
              BizProTable,
              {
                table: table!,
                schema: props.schema,
                rowKey: props.rowKey,
                selection: allowed('remove'),
                onSelectionChange: (rows: Recordable[]) => (state.selected = rows)
              },
              { toolbar: toolbarRow, actions, ...cells }
            ),
        h(
          BizModalForm,
          {
            open: state.editing,
            title: title(state.creating ? 'crud.createTitle' : 'crud.editTitle'),
            form: editor,
            submit: save,
            columns: props.formColumns,
            width: props.formColumns > 1 ? 720 : 560,
            'onUpdate:open': (value: boolean) => (state.editing = value),
            onSuccess: saved
          },
          prefixed(slots, 'field-')
        ),
        h(BizModalForm, {
          open: state.viewing,
          title: title('crud.viewTitle'),
          form: viewer,
          readonly: true,
          columns: props.formColumns,
          width: props.formColumns > 1 ? 720 : 560,
          'onUpdate:open': (value: boolean) => (state.viewing = value)
        }),
        allowed('import') &&
          h(BizImportDialog, {
            open: state.importing,
            request: props.api.import!,
            template: props.api.importTemplate,
            'onUpdate:open': (value: boolean) => (state.importing = value),
            onSuccess: () => void reload()
          })
      ])
  }
})
