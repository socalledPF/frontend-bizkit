import { computed, defineComponent, h, reactive, type PropType } from 'vue'
import type { FieldOption, FieldSchema } from '@bizkit/shared'
import { isFieldVisible, viewSchema } from '@bizkit/core'
import { BizField } from './BizField'
import { BizButton, BizPopover } from './components'
import { useBizKit } from './context'
import type { TableSize } from './contracts'
import type { TableController } from './useTable'

/** Which columns a table shows and how dense it is; bind to `BizProTable` and the toolbar. */
export interface TableSettings {
  /** Every column the table can show, as options (`value` is the prop), in order. */
  readonly options: FieldOption[]
  /** Props of the shown columns, in order: `BizProTable`'s `columns`. */
  readonly columns: string[]
  readonly size: TableSize
  setColumns(columns: string[]): void
  setSize(size: TableSize): void
  /** Every column and the default size again. */
  reset(): void
}

export interface UseTableSettingsOptions {
  /** Remembers the choice in `localStorage` under `bizkit:table:<storageKey>`. */
  storageKey?: string
  size?: TableSize
}

interface Stored {
  hidden?: string[]
  size?: TableSize
}

const sizes: TableSize[] = ['large', 'default', 'small']

// Storage can be missing or throw (private windows, blocked site data); settings then
// last for the page only.
function read(key: string | undefined): Stored {
  if (!key) return {}
  try {
    const stored = JSON.parse(localStorage.getItem(`bizkit:table:${key}`) ?? '{}') as Stored
    return stored && typeof stored === 'object' ? stored : {}
  } catch {
    return {}
  }
}

function write(key: string | undefined, value: Stored) {
  if (!key) return
  try {
    localStorage.setItem(`bizkit:table:${key}`, JSON.stringify(value))
  } catch {
    // Not persisted; the choice still applies to this page.
  }
}

/**
 * Column visibility and density for a schema table. Hidden columns are stored rather than
 * shown ones, so columns added to the schema later appear by default.
 */
export function useTableSettings(
  schema: FieldSchema<any>[],
  options: UseTableSettingsOptions = {}
): TableSettings {
  const defaultSize = options.size ?? 'default'
  const stored = read(options.storageKey)
  const state = reactive({
    hidden: Array.isArray(stored.hidden) ? stored.hidden : [],
    size: sizes.includes(stored.size as TableSize) ? (stored.size as TableSize) : defaultSize
  })
  const columnOptions = viewSchema(schema, 'table')
    .filter((field) => isFieldVisible(field, {}))
    .map((field) => ({ label: field.label, value: field.prop }))
  const save = () => write(options.storageKey, { hidden: state.hidden, size: state.size })

  const settings = reactive({
    options: columnOptions,
    columns: computed(() =>
      columnOptions.map((option) => option.value).filter((prop) => !state.hidden.includes(prop))
    ),
    size: computed(() => state.size),
    setColumns(columns: string[]) {
      state.hidden = columnOptions
        .map((option) => option.value)
        .filter((prop) => !columns.includes(prop))
      save()
    },
    setSize(size: TableSize) {
      state.size = size
      save()
    },
    reset() {
      state.hidden = []
      state.size = defaultSize
      save()
    }
  })
  return settings as unknown as TableSettings
}

export const tableToolbarProps = {
  /** Adds a refresh button. */
  table: { type: Object as PropType<TableController<any>>, default: undefined },
  /** Adds density and column settings. */
  settings: { type: Object as PropType<TableSettings>, default: undefined }
} as const

/**
 * A table's toolbar: the default slot on the left (business actions), refresh, density and
 * column settings on the right. Built from `BizButton`, `BizPopover` and fields, so it runs
 * on every PC adapter.
 */
export const BizTableToolbar = defineComponent({
  name: 'BizTableToolbar',
  props: tableToolbarProps,
  setup(props, { slots }) {
    const { t } = useBizKit()
    const open = reactive({ density: false, columns: false })
    const densityOptions = computed<FieldOption[]>(() => [
      { label: t('table.densityLarge'), value: 'large' },
      { label: t('table.densityDefault'), value: 'default' },
      { label: t('table.densitySmall'), value: 'small' }
    ])
    // The last shown column cannot be hidden: a table without columns has nothing to show.
    const columnOptions = computed(() =>
      (props.settings?.options ?? []).map((option) => ({
        ...option,
        disabled:
          props.settings!.columns.length === 1 && props.settings!.columns[0] === option.value
      }))
    )

    const density = (settings: TableSettings) =>
      h(
        BizPopover,
        {
          label: t('table.density'),
          open: open.density,
          width: 160,
          'onUpdate:open': (value: boolean) => (open.density = value)
        },
        () =>
          h('div', { class: 'bk-table-settings' }, [
            h(BizField, {
              valueType: 'radio',
              label: t('table.density'),
              modelValue: settings.size,
              options: densityOptions.value,
              'onUpdate:modelValue': (value: unknown) => settings.setSize(value as TableSize)
            })
          ])
      )

    const columns = (settings: TableSettings) =>
      h(
        BizPopover,
        {
          label: t('table.columns'),
          open: open.columns,
          'onUpdate:open': (value: boolean) => (open.columns = value)
        },
        () =>
          h('div', { class: 'bk-table-settings' }, [
            h(BizField, {
              valueType: 'checkbox',
              label: t('table.visibleColumns'),
              modelValue: settings.columns,
              options: columnOptions.value,
              'onUpdate:modelValue': (value: unknown) => settings.setColumns(value as string[])
            }),
            h(
              BizButton,
              { variant: 'text', type: 'primary', size: 'small', onClick: () => settings.reset() },
              () => t('table.resetColumns')
            )
          ])
      )

    return () => {
      const { table, settings } = props
      const row = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }
      return h(
        'div',
        // Grows to the width of a flex parent such as the table's toolbar row.
        {
          class: 'bk-table-toolbar',
          style: { ...row, flex: '1 1 auto', justifyContent: 'space-between' }
        },
        [
          h('div', { class: 'bk-table-toolbar__main', style: row }, slots.default?.()),
          h('div', { class: 'bk-table-toolbar__tools', style: row }, [
            table &&
              h(BizButton, { loading: table.loading, onClick: () => void table.refresh() }, () =>
                t('table.refresh')
              ),
            settings && density(settings),
            settings && columns(settings)
          ])
        ]
      )
    }
  }
})
