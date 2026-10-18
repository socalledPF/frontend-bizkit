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

/**
 * Frame of `BizScreenPanel`: `corner` brackets, a top `line`, `plain`, `notch` (cut corners),
 * `tab` (the title on a plate in the top edge), `bar` (a gradient title bar), `glow` (an inner
 * glow) or `double` (two lines).
 */
export type ScreenPanelVariant =
  'corner' | 'line' | 'plain' | 'notch' | 'tab' | 'bar' | 'glow' | 'double'

/** A spot on `BizGeoMap`, in the same coordinates as the map's GeoJSON. */
export interface MapPoint {
  /** Shown in the tooltip. */
  name: string
  /** `[x, y]` in the GeoJSON's coordinates, usually longitude and latitude. */
  coord: readonly [number, number]
}
