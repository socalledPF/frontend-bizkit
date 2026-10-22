import { shallowReactive, type App } from 'vue'
import type { PermissionOptions, UploadRequest } from '@bizkit/shared'
import { createTranslator, evaluatePermission, type LocaleConfig } from '@bizkit/core'
import { defineTheme, type ThemeTokens } from '@bizkit/theme'
import {
  CONTRACT_VERSION,
  type AdapterFeedback,
  type FeedbackService,
  type FieldRegistry,
  type UIAdapter
} from './adapter'
import { BizField } from './BizField'
import { BizPermission, createPermissionDirective, toPermissionQuery } from './permission'
import { adapterComponents } from './components'
import { BizCrudPage } from './crud'
import { BizCrudForm } from './crudForm'
import { BizImportDialog } from './importDialog'
import { BizStatusSwitch } from './statusSwitch'
import { BizTableToolbar } from './tableSettings'
import { BIZKIT_KEY, type BizKitContext } from './context'
import { createDictStore, type DictLoader } from './dict'

export interface BizKitOptions {
  adapter: UIAdapter
  /** Extra or overriding field components, e.g. `{ orgPicker: OrgPicker }`. */
  fields?: FieldRegistry
  /** Host overrides for feedback, e.g. to route errors through an existing notifier. */
  feedback?: Partial<AdapterFeedback>
  locale?: LocaleConfig
  /** Loads dictionary options for schema fields with `dict`. */
  dict?: DictLoader
  /** Token overrides over the light theme; applied by the adapter's `BizProvider`. */
  theme?: Partial<ThemeTokens>
  /** Sends files picked in `upload` fields to the backend. */
  upload?: UploadRequest
  /** The current user's permissions and roles for `v-permission`, `BizPermission`, `can`. */
  permission?: PermissionOptions
}

export interface BizKit extends BizKitContext {
  install(app: App): void
}

/** Creates an app-scoped kit; nothing is shared between apps or SSR requests. */
export function createBizKit(options: BizKitOptions): BizKit {
  const { adapter } = options
  if (adapter.contract !== CONTRACT_VERSION) {
    throw new Error(
      `[bizkit] Adapter "${adapter.name}" implements contract v${adapter.contract}, ` +
        `but @bizkit/vue expects v${CONTRACT_VERSION}. Upgrade them together.`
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

  const kit: BizKit = {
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
      app.provide(BIZKIT_KEY, kit)
      app.component('BizField', BizField)
      app.component('BizPermission', BizPermission)
      app.component('BizCrudPage', BizCrudPage)
      app.component('BizCrudForm', BizCrudForm)
      app.component('BizStatusSwitch', BizStatusSwitch)
      app.component('BizImportDialog', BizImportDialog)
      app.component('BizTableToolbar', BizTableToolbar)
      app.directive('permission', createPermissionDirective(kit.can))
      for (const [name, component] of Object.entries(adapterComponents)) {
        app.component(name, component)
      }
      adapter.install?.(app, kit)
    }
  }
  return kit
}
