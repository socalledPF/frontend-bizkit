import { BarChart, LineChart, PieChart } from 'echarts/charts'
import {
  AriaComponent,
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent
} from 'echarts/components'
import { init, use, type EChartsType } from 'echarts/core'
import { LabelLayout, UniversalTransition } from 'echarts/features'
import { CanvasRenderer, SVGRenderer } from 'echarts/renderers'

/** An ECharts chart type, component, feature or renderer, as accepted by `use`. */
export type ChartExtension = Exclude<Parameters<typeof use>[0], unknown[]>

// What the bundled components and option builders need; everything else is opt-in so an app
// only ships the ECharts modules it uses.
const defaults: ChartExtension[] = [
  LineChart,
  BarChart,
  PieChart,
  AriaComponent,
  DataZoomComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  LabelLayout,
  UniversalTransition,
  CanvasRenderer,
  SVGRenderer
]
let registered = false

/** Registers more ECharts chart types or components, e.g. `registerCharts(GaugeChart)`. */
export function registerCharts(...extensions: ChartExtension[]): void {
  use(extensions)
}

export function initChart(
  element: HTMLElement,
  theme: object,
  options: { renderer: 'canvas' | 'svg'; devicePixelRatio?: number }
): EChartsType {
  if (!registered) {
    use(defaults)
    registered = true
  }
  return init(element, theme, options)
}
