import { mix, parseHex } from './color'
import type { ThemeTokens } from './tokens'

/**
 * Categorical series colors, one step per surface. Validated as a set for colour-vision
 * deficiency on hotshoe's light and dark surfaces, so the order matters: assign series in
 * sequence and fold anything past the eighth into "Other" instead of cycling.
 */
export const chartColors = {
  light: ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'],
  dark: ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300', '#9085e9', '#e66767']
} as const

const chartFont =
  "system-ui, -apple-system, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif"

/** Whether the tokens describe a dark surface (relative luminance below one half). */
export function isDarkTheme(tokens: ThemeTokens): boolean {
  const [r, g, b] = parseHex(tokens.colorBgContainer).map((channel) => channel / 255)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.5
}

export interface EChartsThemeOptions {
  /** Replaces the categorical colors; validate a custom palette before shipping it. */
  colors?: readonly string[]
}

/**
 * An ECharts theme object derived from hotshoe tokens: series colors, text inks, recessive
 * solid hairline grids and axes, 2px lines with ringed markers, and surface-colored gaps
 * between slices and stacked segments. Pass it to `echarts.init(element, theme)`.
 */
export function toEChartsTheme(tokens: ThemeTokens, options: EChartsThemeOptions = {}) {
  const surface = tokens.colorBgContainer
  const muted = tokens.colorTextSecondary
  const grid = mix(tokens.colorBorder, surface, 0.5)
  const dark = isDarkTheme(tokens)
  const colors = options.colors ?? (dark ? chartColors.dark : chartColors.light)
  const axis = {
    axisLine: { lineStyle: { color: tokens.colorBorder } },
    axisTick: { show: false },
    axisLabel: { color: muted },
    nameTextStyle: { color: muted },
    splitLine: { lineStyle: { color: grid, width: 1, type: 'solid' } }
  }

  return {
    color: [...colors],
    backgroundColor: 'transparent',
    // With a transparent background ECharts cannot tell dark from light, and would draw labels
    // outside their marks in dark ink.
    darkMode: dark,
    textStyle: { color: tokens.colorText, fontFamily: chartFont },
    title: { textStyle: { color: tokens.colorText }, subtextStyle: { color: muted } },
    legend: { textStyle: { color: muted } },
    tooltip: {
      backgroundColor: surface,
      borderColor: tokens.colorBorder,
      borderWidth: 1,
      textStyle: { color: tokens.colorText }
    },
    categoryAxis: { ...axis, splitLine: { show: false } },
    valueAxis: { ...axis, axisLine: { show: false } },
    line: {
      lineStyle: { width: 2 },
      symbol: 'circle',
      symbolSize: 8,
      itemStyle: { borderWidth: 2, borderColor: surface }
    },
    bar: { itemStyle: { borderColor: surface } },
    pie: { itemStyle: { borderWidth: 2, borderColor: surface } },
    gauge: { title: { color: muted }, detail: { color: tokens.colorText } },
    dataZoom: { borderColor: 'transparent', textStyle: { color: muted } }
  }
}
