import { defineComponent, h, warn, type ComponentObjectPropsOptions } from 'vue'
import type { ProComponentName } from './adapter'
import { useBizKit } from './context'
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
    name: `Biz${name}`,
    inheritAttrs: false,
    props,
    setup(componentProps, { attrs, slots }) {
      const kit = useBizKit()
      return () => {
        const implementation = kit.resolveComponent(name)
        if (!implementation) {
          warn(`[bizkit] Adapter "${kit.adapter.name}" does not implement ${name}.`)
          return null
        }
        return h(implementation, { ...attrs, ...componentProps }, slots)
      }
    }
  })
}

export const BizButton = adapterComponent('Button', buttonProps)
export const BizPopover = adapterComponent('Popover', popoverProps)
/** Applies the adapter's locale and theme configuration to its subtree. */
export const BizProvider = adapterComponent('Provider', {})
export const BizProForm = adapterComponent('ProForm', proFormProps)
export const BizQueryForm = adapterComponent('QueryForm', queryFormProps)
export const BizProTable = adapterComponent('ProTable', proTableProps)
export const BizProList = adapterComponent('ProList', proListProps)
export const BizDescriptions = adapterComponent('Descriptions', descriptionsProps)
export const BizModalForm = adapterComponent('ModalForm', modalFormProps)

export const adapterComponents = {
  BizButton,
  BizPopover,
  BizProvider,
  BizProForm,
  BizQueryForm,
  BizProTable,
  BizProList,
  BizDescriptions,
  BizModalForm
}
