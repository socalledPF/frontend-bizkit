import { computed } from 'vue'
import type { Recordable } from '@bizkit/shared'

/** Picker-backed fields read `fieldProps.picker` for the picker; the rest goes to the Field. */
export function usePickerProps(props: { fieldProps: Recordable }) {
  return {
    fieldAttrs: computed(() => {
      const { picker, ...rest } = props.fieldProps
      return rest
    }),
    pickerAttrs: computed(() => (props.fieldProps.picker ?? {}) as Recordable)
  }
}

const pad = (value: number) => String(value).padStart(2, '0')

export const toYmd = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export function fromYmd(value: unknown): Date | undefined {
  const match = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : undefined
}

/** `YYYY-MM-DD HH:mm:ss` as the picker columns of its date and its time. */
export function splitDatetime(value: unknown): { date: string[]; time: string[] } | undefined {
  const match =
    typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(value)
  return match ? { date: match.slice(1, 4), time: match.slice(4, 7) } : undefined
}
