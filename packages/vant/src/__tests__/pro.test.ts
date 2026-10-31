import { List, PullRefresh } from 'vant'
import type { VueWrapper } from '@vue/test-utils'
import { runProConformance } from '@hotshoe-internal/conformance'
import { vantAdapter } from '../index'

const emitFrom = async (wrapper: VueWrapper, component: object, event: string) => {
  ;(wrapper.findComponent(component as never) as VueWrapper).vm.$emit(event)
  await wrapper.vm.$nextTick()
}

runProConformance(vantAdapter, {
  loadMore: (wrapper) => emitFrom(wrapper, List, 'load'),
  pullRefresh: (wrapper) => emitFrom(wrapper, PullRefresh, 'refresh'),
  isMarkedRequired: (wrapper, prop) =>
    wrapper.find(`[data-prop="${prop}"] .van-field__label--required`).exists()
})
