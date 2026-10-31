import { defineComponent, h, warn, type ComponentObjectPropsOptions } from 'vue'
import type { ProComponentName } from './adapter'
import { useHotshoe } from './context'
import {
  buttonProps,
  descriptionsProps,
  modalFormProps,
  popoverProps,
  proFormProps,
  proListProps,
  proTableProps,
  queryFormProps
} from './contracts'

/**
 * A UI-agnostic component that renders the active adapter's implementation, forwarding
 * props, listeners and slots. Pages written against these run on every adapter.
 */
function adapterComponent<P extends ComponentObjectPropsOptions>(name: ProComponentName, props: P) {
  return defineComponent({
    name: `Hs${name}`,
    inheritAttrs: false,
    props,
    setup(componentProps, { attrs, slots }) {
      const kit = useHotshoe()
      return () => {
        const implementation = kit.resolveComponent(name)
        if (!implementation) {
          warn(`[hotshoe] Adapter "${kit.adapter.name}" does not implement ${name}.`)
          return null
        }
        return h(implementation, { ...attrs, ...componentProps }, slots)
      }
    }
  })
}

export const HsButton = adapterComponent('Button', buttonProps)
export const HsPopover = adapterComponent('Popover', popoverProps)
/** Applies the adapter's locale and theme configuration to its subtree. */
export const HsProvider = adapterComponent('Provider', {})
export const HsProForm = adapterComponent('ProForm', proFormProps)
export const HsQueryForm = adapterComponent('QueryForm', queryFormProps)
export const HsProTable = adapterComponent('ProTable', proTableProps)
export const HsProList = adapterComponent('ProList', proListProps)
export const HsDescriptions = adapterComponent('Descriptions', descriptionsProps)
export const HsModalForm = adapterComponent('ModalForm', modalFormProps)

export const adapterComponents = {
  HsButton,
  HsPopover,
  HsProvider,
  HsProForm,
  HsQueryForm,
  HsProTable,
  HsProList,
  HsDescriptions,
  HsModalForm
}
