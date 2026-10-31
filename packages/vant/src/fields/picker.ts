import { computed } from 'vue'
import type { Recordable } from '@hotshoe/shared'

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

/**
 * A date-time as the picker columns of its date and its time. Besides the contract's
 * `YYYY-MM-DD HH:mm:ss` it reads what backends often send instead (`T` between the parts, no
 * seconds), as the PC pickers do; picking writes the contract's format.
 */
export function splitDatetime(value: unknown): { date: string[]; time: string[] } | undefined {
  const match =
    typeof value === 'string' &&
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/.exec(value)
  return match
    ? { date: match.slice(1, 4), time: [match[4], match[5], match[6] ?? '00'] }
    : undefined
}

/** The day of a picker's date columns. */
export const columnsDate = ([year, month, day]: string[]) =>
  new Date(Number(year), Number(month) - 1, Number(day))

/**
 * Vant's date pickers span ten years either side of today and clamp anything outside when
 * confirmed. Widened to the dates a field holds, confirming never moves them; `fieldProps.picker`
 * can still set its own bounds.
 */
export function dateBounds(dates: Array<Date | undefined>) {
  const year = new Date().getFullYear()
  let minDate = new Date(year - 10, 0, 1)
  let maxDate = new Date(year + 10, 11, 31)
  for (const date of dates) {
    if (!date) continue
    if (date < minDate) minDate = new Date(date.getFullYear(), 0, 1)
    if (date > maxDate) maxDate = new Date(date.getFullYear(), 11, 31)
  }
  return { minDate, maxDate }
}
