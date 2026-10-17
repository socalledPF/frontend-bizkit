import type { MetricInput } from '@bizkit/charts-core'

/** A column of `BizScrollBoard`. */
export interface ScrollColumn {
  key: string
  label: string
  /** A CSS grid track; default `1fr`. */
  width?: string
  align?: 'left' | 'center' | 'right'
  /** Formats the cells; numbers then align right by default. */
  metric?: MetricInput
}
