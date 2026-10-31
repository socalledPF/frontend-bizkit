import { darken, lighten } from './color'
import type { ThemeTokens } from './tokens'

export type CssVars = Record<`--${string}`, string>

const px = (value: number) => `${value}px`

/** hotshoe's own variables, used by component styles shared across adapters. */
export function toCssVars(tokens: ThemeTokens): CssVars {
  return {
    '--hs-color-primary': tokens.colorPrimary,
    '--hs-color-success': tokens.colorSuccess,
    '--hs-color-warning': tokens.colorWarning,
    '--hs-color-danger': tokens.colorDanger,
    '--hs-color-info': tokens.colorInfo,
    '--hs-color-text': tokens.colorText,
    '--hs-color-text-secondary': tokens.colorTextSecondary,
    '--hs-color-border': tokens.colorBorder,
    '--hs-color-bg-page': tokens.colorBgPage,
    '--hs-color-bg-container': tokens.colorBgContainer,
    '--hs-border-radius': px(tokens.borderRadius),
    '--hs-font-size': px(tokens.fontSize)
  }
}

/** Element Plus CSS variables, including the light/dark steps it derives with Sass. */
export function toElementPlusVars(tokens: ThemeTokens): CssVars {
  const vars: CssVars = {}
  const palette = {
    primary: tokens.colorPrimary,
    success: tokens.colorSuccess,
    warning: tokens.colorWarning,
    danger: tokens.colorDanger,
    error: tokens.colorDanger,
    info: tokens.colorInfo
  }
  for (const [name, color] of Object.entries(palette)) {
    vars[`--el-color-${name}`] = color
    for (const step of [3, 5, 7, 8, 9])
      vars[`--el-color-${name}-light-${step}`] = lighten(color, step / 10)
    vars[`--el-color-${name}-dark-2`] = darken(color, 0.2)
  }
  return {
    ...vars,
    '--el-text-color-primary': tokens.colorText,
    '--el-text-color-regular': tokens.colorText,
    '--el-text-color-secondary': tokens.colorTextSecondary,
    '--el-border-color': tokens.colorBorder,
    '--el-bg-color': tokens.colorBgContainer,
    '--el-bg-color-page': tokens.colorBgPage,
    '--el-border-radius-base': px(tokens.borderRadius),
    '--el-font-size-base': px(tokens.fontSize)
  }
}

/** Shape-compatible with Naive's `GlobalThemeOverrides`, without depending on Naive. */
export function toNaiveOverrides(tokens: ThemeTokens) {
  const scale = (name: string, color: string) => ({
    [`${name}Color`]: color,
    [`${name}ColorHover`]: lighten(color, 0.2),
    [`${name}ColorPressed`]: darken(color, 0.15),
    [`${name}ColorSuppl`]: lighten(color, 0.2)
  })
  return {
    common: {
      ...scale('primary', tokens.colorPrimary),
      ...scale('success', tokens.colorSuccess),
      ...scale('warning', tokens.colorWarning),
      ...scale('error', tokens.colorDanger),
      ...scale('info', tokens.colorInfo),
      textColorBase: tokens.colorText,
      textColor1: tokens.colorText,
      textColor2: tokens.colorText,
      textColor3: tokens.colorTextSecondary,
      borderColor: tokens.colorBorder,
      bodyColor: tokens.colorBgPage,
      cardColor: tokens.colorBgContainer,
      borderRadius: px(tokens.borderRadius),
      fontSize: px(tokens.fontSize)
    }
  }
}

/** Vant CSS variables (also accepted by `ConfigProvider` as `theme-vars` in camelCase). */
export function toVantVars(tokens: ThemeTokens): CssVars {
  return {
    '--van-primary-color': tokens.colorPrimary,
    '--van-success-color': tokens.colorSuccess,
    '--van-warning-color': tokens.colorWarning,
    '--van-danger-color': tokens.colorDanger,
    '--van-text-color': tokens.colorText,
    '--van-text-color-2': tokens.colorTextSecondary,
    '--van-border-color': tokens.colorBorder,
    '--van-background': tokens.colorBgPage,
    '--van-background-2': tokens.colorBgContainer,
    '--van-radius-md': px(tokens.borderRadius),
    '--van-font-size-md': px(tokens.fontSize)
  }
}

export function toCssText(selector: string, vars: CssVars): string {
  const body = Object.entries(vars)
    .map(([name, value]) => `  ${name}: ${value};`)
    .join('\n')
  return `${selector} {\n${body}\n}`
}

/**
 * Sets variables on an element (the document root by default) and returns a function that
 * restores the previous values, so a provider can undo its theme on unmount.
 */
export function applyCssVars(vars: CssVars, target?: HTMLElement): () => void {
  const element = target ?? globalThis.document?.documentElement
  if (!element) return () => {}
  const previous = Object.keys(vars).map((name) => [name, element.style.getPropertyValue(name)])
  for (const [name, value] of Object.entries(vars)) element.style.setProperty(name, value)
  return () => {
    for (const [name, value] of previous) {
      if (value) element.style.setProperty(name, value)
      else element.style.removeProperty(name)
    }
  }
}
