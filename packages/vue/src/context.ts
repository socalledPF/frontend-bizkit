import { inject, type Component, type InjectionKey } from 'vue'
import type {
  PermissionQuery,
  PermissionRequirement,
  UploadRequest,
  ValueType
} from '@hotshoe/shared'
import type { Translator } from '@hotshoe/core'
import type { ThemeTokens } from '@hotshoe/theme'
import type { FeedbackService, ProComponentName, UIAdapter } from './adapter'
import type { DictStore } from './dict'

export interface HotshoeContext {
  readonly adapter: UIAdapter
  readonly feedback: FeedbackService
  readonly t: Translator
  readonly dict: DictStore
  /** Resolved tokens when the host configured a theme; adapters' providers apply them. */
  readonly theme?: ThemeTokens
  /** The host's uploader, used by `upload` fields. */
  readonly upload?: UploadRequest
  /** Whether the current user satisfies a permission query (a bare value means permissions). */
  can(query: PermissionQuery | PermissionRequirement): boolean
  resolveField(type: ValueType): Component | undefined
  registerField(type: ValueType, component: Component): void
  resolveComponent(name: ProComponentName): Component | undefined
}

export const HOTSHOE_KEY: InjectionKey<HotshoeContext> = Symbol('hotshoe')

export function useHotshoe(): HotshoeContext {
  const kit = inject(HOTSHOE_KEY, null)
  if (!kit) throw new Error('[hotshoe] createHotshoe() is not installed on this app.')
  return kit
}

export function useDict(): DictStore {
  return useHotshoe().dict
}
