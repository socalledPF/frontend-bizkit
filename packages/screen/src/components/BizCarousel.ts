import {
  Comment,
  Fragment,
  Transition,
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  shallowRef,
  type VNode
} from 'vue'
import { useChartEnv } from '@bizkit/charts'
import { reducedMotion } from '../motion'

const flatten = (nodes: VNode[]): VNode[] =>
  nodes.flatMap((node) =>
    node.type === Fragment ? flatten(node.children as VNode[]) : node.type === Comment ? [] : [node]
  )

/**
 * Shows its children one at a time, e.g. several panels sharing one area of a screen. Hovering
 * pauses it; the dots switch directly.
 */
export const BizCarousel = defineComponent({
  name: 'BizCarousel',
  props: {
    /** Milliseconds per child. */
    interval: { type: Number, default: 8000 },
    indicators: { type: Boolean, default: true },
    /** Accessible name of the carousel. */
    label: { type: String, default: undefined }
  },
  setup(props, { slots }) {
    const { t } = useChartEnv()
    const active = shallowRef(0)
    const paused = shallowRef(false)
    // Updated on render, read by the timer: the slot decides how many children there are.
    let count = 0
    let timer: ReturnType<typeof setInterval> | undefined

    onMounted(() => {
      timer = setInterval(() => {
        if (!paused.value && count > 1) active.value = (active.value + 1) % count
      }, props.interval)
    })
    onBeforeUnmount(() => clearInterval(timer))

    return () => {
      const items = flatten(slots.default?.() ?? [])
      count = items.length
      const current = count ? active.value % count : 0
      return h(
        'div',
        {
          class: 'bk-carousel',
          role: 'region',
          'aria-roledescription': 'carousel',
          'aria-label': props.label,
          onMouseenter: () => (paused.value = true),
          onMouseleave: () => (paused.value = false)
        },
        [
          h(Transition, { name: reducedMotion() ? undefined : 'bk-fade', mode: 'out-in' }, () =>
            items[current]
              ? h('div', { key: current, class: 'bk-carousel__item' }, [items[current]])
              : null
          ),
          props.indicators && count > 1
            ? h(
                'div',
                { class: 'bk-carousel__dots' },
                items.map((_, index) =>
                  h('button', {
                    type: 'button',
                    class: ['bk-carousel__dot', { 'is-active': index === current }],
                    'aria-label': t('screen.page', { index: index + 1 }),
                    'aria-current': index === current ? 'true' : undefined,
                    onClick: () => (active.value = index)
                  })
                )
              )
            : null
        ]
      )
    }
  }
})
