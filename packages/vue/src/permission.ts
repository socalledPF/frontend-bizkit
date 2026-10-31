import { computed, defineComponent, type Directive, type PropType } from 'vue'
import type { PermissionQuery, PermissionRequirement } from '@hotshoe/shared'
import { useHotshoe } from './context'

/** `can(query)` for the current app; reactive when the host's grants come from a store. */
export function usePermission() {
  return { can: useHotshoe().can }
}

const requirement = {
  type: [String, Array] as PropType<PermissionRequirement>,
  default: undefined
}

/**
 * Renders its default slot only for users satisfying the query, otherwise the `fallback`
 * slot. Front-end checks only shape the UI; the backend must authorize every operation.
 */
export const HsPermission = defineComponent({
  name: 'HsPermission',
  props: {
    permission: requirement,
    roles: requirement,
    match: { type: String as PropType<'any' | 'all'>, default: 'any' }
  },
  setup(props, { slots }) {
    const kit = useHotshoe()
    const allowed = computed(() =>
      kit.can({ permission: props.permission, roles: props.roles, match: props.match })
    )
    return () => (allowed.value ? slots.default?.() : slots.fallback?.())
  }
})

export type PermissionBinding = PermissionQuery | PermissionRequirement

const isRequirement = (value: PermissionBinding): value is PermissionRequirement =>
  typeof value === 'string' || Array.isArray(value)

/** A bare value means permissions: `'system:user:add'` → `{ permission: 'system:user:add' }`. */
export function toPermissionQuery(value: PermissionBinding): PermissionQuery {
  return isRequirement(value) ? { permission: value } : { ...value }
}

/**
 * The app's `v-permission`: `v-permission="'system:user:add'"`, `v-permission.all="[...]"` or
 * `v-permission="{ roles: 'admin' }"` hides the element for users lacking the grant. It is
 * re-evaluated whenever the owning component updates.
 */
export function createPermissionDirective(
  can: (query: PermissionQuery) => boolean
): Directive<HTMLElement, PermissionBinding> {
  const displays = new WeakMap<HTMLElement, string>()
  const apply = (
    element: HTMLElement,
    binding: { value: PermissionBinding; modifiers: Partial<Record<string, boolean>> }
  ) => {
    const query = toPermissionQuery(binding.value)
    if (binding.modifiers.all) query.match = 'all'
    if (!displays.has(element)) displays.set(element, element.style.display)
    element.style.display = can(query) ? (displays.get(element) ?? '') : 'none'
  }
  return { mounted: apply, updated: apply, unmounted: (element) => displays.delete(element) }
}
