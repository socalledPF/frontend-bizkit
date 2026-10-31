import type { App, Component } from 'vue'
import type { ValueType } from '@hotshoe/shared'
import type { HotshoeContext } from './context'

export type FeedbackType = 'info' | 'success' | 'warning' | 'error'

export interface MessageOptions {
  content: string
  type?: FeedbackType
  duration?: number
}

export interface ConfirmOptions {
  content: string
  title?: string
  type?: FeedbackType
  confirmText?: string
  cancelText?: string
}

/** What callers use; the kit fills every omitted text from the active locale. */
export interface FeedbackService {
  message(options: MessageOptions): void
  /** Resolves `true` on confirm and `false` on cancel or dismiss; never rejects. */
  confirm(options: ConfirmOptions): Promise<boolean>
}

/** What adapters implement: options arrive fully resolved. */
export interface AdapterFeedback {
  message(options: MessageOptions & { type: FeedbackType }): void
  confirm(options: Required<ConfirmOptions>): Promise<boolean>
}

export type FieldRegistry = Partial<Record<ValueType, Component>>

/** Composite components an adapter implements natively; pages use them through `Hs*`. */
export type ProComponentName =
  | 'Button'
  | 'Popover'
  | 'Provider'
  | 'ProForm'
  | 'QueryForm'
  | 'ProTable'
  | 'ProList'
  | 'Descriptions'
  | 'ModalForm'

export type ComponentRegistry = Partial<Record<ProComponentName, Component>>

/**
 * Version of the adapter contract: the field and component props, events, slots and
 * behaviours asserted by the conformance suites. It changes only when adapters must change.
 */
export const CONTRACT_VERSION = 7

/** What a UI library has to provide for hotshoe components to render on it. */
export interface UIAdapter {
  readonly name: string
  /** The contract version this adapter implements, written as a literal (e.g. `7`). */
  readonly contract: number
  readonly platform: 'pc' | 'mobile'
  readonly fields: FieldRegistry
  readonly feedback: AdapterFeedback
  readonly components?: ComponentRegistry
  install?(app: App, kit: HotshoeContext): void
}

export function defineAdapter<T extends UIAdapter>(adapter: T): T {
  return adapter
}
