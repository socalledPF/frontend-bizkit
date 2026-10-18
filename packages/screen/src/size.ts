import { onBeforeUnmount, onMounted, shallowRef, type Ref } from 'vue'

export interface ElementSize {
  width: number
  height: number
}

/** The element's client size, kept current while it is mounted; zero until measured. */
export function useElementSize(target: Readonly<Ref<HTMLElement | null | undefined>>) {
  const size = shallowRef<ElementSize>({ width: 0, height: 0 })
  let observer: ResizeObserver | undefined

  function measure() {
    const element = target.value
    if (!element) return
    const { clientWidth: width, clientHeight: height } = element
    if (width !== size.value.width || height !== size.value.height) size.value = { width, height }
  }

  onMounted(() => {
    measure()
    if (target.value && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure)
      observer.observe(target.value)
    }
  })
  onBeforeUnmount(() => observer?.disconnect())
  return size
}
