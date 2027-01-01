import { computed, inject } from 'vue'
import type { FieldSchema, Recordable } from '@hotshoe/shared'
import {
  createTranslator,
  formatDisplay,
  isFieldVisible,
  viewSchema,
  type DisplayItem,
  type ViewField
} from '@hotshoe/core'
import { HOTSHOE_KEY } from './context'
import { useFieldOptions } from './options'

/**
 * Read-only projection of a schema for tables and descriptions: visible fields of the view,
 * their loaded options and a `display` helper producing text or tagged items. Views of one
 * `record` pass it, for fields whose `visible` depends on it.
 */
export function useSchemaView<M extends object, V extends 'table' | 'list' | 'detail'>(
  schema: () => FieldSchema<M>[],
  view: V,
  record: () => M = () => ({}) as M
) {
  const kit = inject(HOTSHOE_KEY, null)
  const t = kit?.t ?? createTranslator()
  const all = computed(() => viewSchema(schema(), view))
  // Options are loaded once per field; a table has no model to drive option loaders.
  const fieldOptions = useFieldOptions(all.value, {} as M, kit)
  const fields = computed<ViewField<M, V>[]>(() =>
    all.value.filter((field) => isFieldVisible(field, record()))
  )

  function display(field: ViewField<M, V>, row: M): DisplayItem[] {
    return formatDisplay((row as Recordable)[field.prop], {
      t,
      row,
      valueType: field.valueType,
      options: fieldOptions.get(field.prop).options,
      // The table, list and detail facets all carry `format`.
      format: (field as ViewField<M, 'table'>).format
    })
  }

  return { fields, display, t }
}
