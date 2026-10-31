import { shallowReactive, type App } from 'vue'
import type { PermissionOptions, UploadRequest } from '@hotshoe/shared'
import { createTranslator, evaluatePermission, type LocaleConfig } from '@hotshoe/core'
import { defineTheme, type ThemeTokens } from '@hotshoe/theme'
import {
  CONTRACT_VERSION,
  type AdapterFeedback,
  type FeedbackService,
  type FieldRegistry,
  type UIAdapter
} from './adapter'
import { HsField } from './HsField'
import { HsPermission, createPermissionDirective, toPermissionQuery } from './permission'
import { adapterComponents } from './components'
import { HsCrudPage } from './crud'
import { HsCrudForm } from './crudForm'
import { HsImportDialog } from './importDialog'
import { HsStatusSwitch } from './statusSwitch'
import { HsTableToolbar } from './tableSettings'
import { HOTSHOE_KEY, type HotshoeContext } from './context'
import { createDictStore, type DictLoader } from './dict'

export interface HotshoeOptions {
  adapter: UIAdapter
  /** Extra or overriding field components, e.g. `{ orgPicker: OrgPicker }`. */
  fields?: FieldRegistry
  /** Host overrides for feedback, e.g. to route errors through an existing notifier. */
  feedback?: Partial<AdapterFeedback>
  locale?: LocaleConfig
  /** Loads dictionary options for schema fields with `dict`. */
  dict?: DictLoader
  /** Token overrides over the light theme; applied by the adapter's `HsProvider`. */
  theme?: Partial<ThemeTokens>
  /** Sends files picked in `upload` fields to the backend. */
  upload?: UploadRequest
  /** The current user's permissions and roles for `v-permission`, `HsPermission`, `can`. */
  permission?: PermissionOptions
}

export interface Hotshoe extends HotshoeContext {
  install(app: App): void
}

/** Creates an app-scoped kit; nothing is shared between apps or SSR requests. */
export function createHotshoe(options: HotshoeOptions): Hotshoe {
  const { adapter } = options
  if (adapter.contract !== CONTRACT_VERSION) {
    throw new Error(
      `[hotshoe] Adapter "${adapter.name}" implements contract v${adapter.contract}, ` +
        `but @hotshoe/vue expects v${CONTRACT_VERSION}. Upgrade them together.`
    )
  }
  const fields = shallowReactive<FieldRegistry>({ ...adapter.fields, ...options.fields })
  const t = createTranslator(options.locale)
  const native: AdapterFeedback = { ...adapter.feedback, ...options.feedback }
  const feedback: FeedbackService = {
    message: (message) => native.message({ type: 'info', ...message }),
    confirm: (confirm) =>
      native.confirm({
        title: t('common.confirmTitle'),
        type: 'warning',
        confirmText: t('common.confirm'),
        cancelText: t('common.cancel'),
        ...confirm
      })
  }

  const kit: Hotshoe = {
    adapter,
    feedback,
    t,
    dict: createDictStore(options.dict),
    theme: options.theme && defineTheme(options.theme),
    upload: options.upload,
    can: (query) => evaluatePermission(toPermissionQuery(query), options.permission),
    resolveField: (type) => fields[type],
    registerField(type, component) {
      fields[type] = component
    },
    resolveComponent: (name) => adapter.components?.[name],
    install(app) {
      app.provide(HOTSHOE_KEY, kit)
      app.component('HsField', HsField)
      app.component('HsPermission', HsPermission)
      app.component('HsCrudPage', HsCrudPage)
      app.component('HsCrudForm', HsCrudForm)
      app.component('HsStatusSwitch', HsStatusSwitch)
      app.component('HsImportDialog', HsImportDialog)
      app.component('HsTableToolbar', HsTableToolbar)
      app.directive('permission', createPermissionDirective(kit.can))
      for (const [name, component] of Object.entries(adapterComponents)) {
        app.component(name, component)
      }
      adapter.install?.(app, kit)
    }
  }
  return kit
}
