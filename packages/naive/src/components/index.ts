import type { ComponentRegistry } from '@bizkit/vue'
import Button from './Button.vue'
import Descriptions from './Descriptions.vue'
import ModalForm from './ModalForm.vue'
import ProForm from './ProForm.vue'
import ProTable from './ProTable.vue'
import Provider from './Provider.vue'
import QueryForm from './QueryForm.vue'

export const components: ComponentRegistry = {
  Button,
  Provider,
  ProForm,
  QueryForm,
  ProTable,
  Descriptions,
  ModalForm
}
