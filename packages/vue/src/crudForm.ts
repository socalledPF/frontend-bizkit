import { defineComponent, h, ref, useId, watch, type PropType } from 'vue'
import type { FieldSchema, Recordable } from '@hotshoe/shared'
import { isEqualValue, viewSchema } from '@hotshoe/core'
import { HsButton, HsProForm } from './components'
import { useHotshoe } from './context'
import type { CrudApi } from './crud'
import { useForm } from './useForm'

export const crudFormProps = {
  schema: { type: Array as PropType<FieldSchema<any>[]>, required: true },
  /** `detail` loads the record, `create` / `update` save it. */
  api: { type: Object as PropType<CrudApi<any>>, required: true },
  entity: { type: String, default: '' },
  /**
   * The record to edit or view, or just its key (e.g. `{ userId: 7 }` from the route) when
   * `api.detail` loads the rest; omit it to create a record.
   */
  // `object` so interfaces without an index signature (e.g. `User`) are accepted.
  record: { type: Object as PropType<object>, default: undefined },
  /** Shows the `detail` facet as text, like the detail dialog of `HsCrudPage`. */
  readonly: { type: Boolean, default: false },
  columns: { type: Number, default: 2 },
  labelWidth: { type: [String, Number] as PropType<string | number>, default: undefined },
  /** Defaults to `新增` or `编辑` followed by the entity, or the entity and `详情` when readonly. */
  title: { type: String, default: undefined }
} as const

export const crudFormEmits = {
  /** After the record was created or updated, with the submitted payload. */
  saved: (_payload: Recordable) => true,
  /** Cancel, or Close when readonly: usually navigate back. */
  cancel: () => true
}

// The form of one projection (`readonly` and `schema` fixed); HsCrudForm swaps it when they
// change, since `useForm` reads its schema once.
const CrudFormBody = defineComponent({
  name: 'HsCrudFormBody',
  props: crudFormProps,
  emits: crudFormEmits,
  setup(props, { emit, slots }) {
    const kit = useHotshoe()
    const { t } = kit
    const titleId = useId()
    const form = useForm({
      schema: props.readonly
        ? (viewSchema(props.schema, 'detail') as FieldSchema<any>[])
        : props.schema
    })
    const state = ref<'loading' | 'ready' | 'failed'>('ready')
    let version = 0

    async function load() {
      const record = props.record as Recordable | undefined
      const id = ++version
      if (!record || !props.api.detail) {
        form.reset(record ?? {})
        state.value = 'ready'
        return
      }
      state.value = 'loading'
      try {
        const loaded = await props.api.detail(record)
        if (id !== version) return
        form.reset(loaded && typeof loaded === 'object' ? { ...record, ...loaded } : record)
        state.value = 'ready'
      } catch {
        // The request layer reports the failure; offer to try again.
        if (id === version) state.value = 'failed'
      }
    }
    // By value: `:record="{ userId: id }"` is a new object on every render of the parent, and
    // reloading would reset what the user has typed.
    watch(
      () => props.record,
      (record, previous) => {
        if (record === undefined || !isEqualValue(record, previous)) void load()
      },
      { immediate: true }
    )

    async function save() {
      const creating = !props.record
      const saved = await form
        .submit(async (payload) => {
          await (creating ? props.api.create! : props.api.update!)(payload)
          kit.feedback.message({
            type: 'success',
            content: t(creating ? 'crud.created' : 'crud.updated')
          })
          emit('saved', payload)
        })
        .catch(() => false)
      return saved
    }

    const title = () =>
      props.title ??
      t(props.readonly ? 'crud.viewTitle' : props.record ? 'crud.editTitle' : 'crud.createTitle', {
        entity: props.entity
      }).trim()

    const body = () => {
      if (state.value === 'loading') {
        return h('p', { class: 'hs-crud-form__status', role: 'status' }, t('common.loading'))
      }
      if (state.value === 'failed') {
        return h('div', { class: 'hs-crud-form__status', role: 'alert' }, [
          h('p', t('crud.loadFailed')),
          h(HsButton, { onClick: load }, () => t('crud.retry'))
        ])
      }
      return h(
        HsProForm,
        {
          form,
          columns: props.columns,
          readonly: props.readonly,
          ...(props.labelWidth === undefined ? {} : { labelWidth: props.labelWidth })
        },
        Object.fromEntries(Object.entries(slots).filter(([name]) => name.startsWith('field-')))
      )
    }

    const actions = () =>
      h('div', { class: 'hs-crud-form__actions', style: { display: 'flex', gap: '8px' } }, [
        h(HsButton, { onClick: () => emit('cancel') }, () =>
          t(props.readonly ? 'common.close' : 'common.cancel')
        ),
        !props.readonly &&
          h(
            HsButton,
            {
              type: 'primary',
              loading: form.submitting,
              disabled: state.value !== 'ready',
              onClick: save
            },
            () => t('common.submit')
          ),
        ...(slots.actions?.({ form }) ?? [])
      ])

    return () =>
      h(
        'section',
        {
          class: 'hs-crud-form',
          'aria-labelledby': titleId,
          style: { display: 'grid', gap: '16px' }
        },
        [
          h('h2', { id: titleId, class: 'hs-crud-form__title', style: { margin: 0 } }, title()),
          body(),
          actions()
        ]
      )
  }
})

/**
 * The create / edit / view form of a CRUD resource as a page of its own, for `HsCrudPage` in
 * `mode: 'page'` or any route: loads the record through `api.detail`, saves through `create` or
 * `update` and reports success. Slots: `field-<prop>` as on `HsProForm`, `actions` (extra
 * buttons after the built-in ones). Changing `readonly` or `schema` starts a fresh form, e.g.
 * when a router reuses the page to go from viewing a record to editing it.
 */
export const HsCrudForm = defineComponent({
  name: 'HsCrudForm',
  props: crudFormProps,
  emits: crudFormEmits,
  setup(props, { emit, slots }) {
    const generation = ref(0)
    watch(
      () => [props.readonly, props.schema],
      () => generation.value++
    )
    return () =>
      h(
        CrudFormBody,
        {
          ...props,
          key: generation.value,
          onSaved: (payload: Recordable) => emit('saved', payload),
          onCancel: () => emit('cancel')
        },
        slots
      )
  }
})
