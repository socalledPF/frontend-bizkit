// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import {
  applyCssVars,
  darken,
  darkTokens,
  defineTheme,
  lighten,
  lightTokens,
  mix,
  parseHex,
  toCssText,
  toCssVars,
  toElementPlusVars,
  toNaiveOverrides,
  toVantVars
} from './index'

describe('color', () => {
  it('parses short and long hex and mixes like Sass', () => {
    expect(parseHex('#fff')).toEqual([255, 255, 255])
    expect(parseHex('2563EB')).toEqual([37, 99, 235])
    expect(() => parseHex('red')).toThrow('Expected a hex color')
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080')
    // Element Plus' default primary light-3 / dark-2.
    expect(lighten('#409eff', 0.3)).toBe('#79bbff')
    expect(darken('#409eff', 0.2)).toBe('#337ecc')
  })
})

describe('tokens', () => {
  it('derives themes from a base', () => {
    expect(defineTheme({ colorPrimary: '#000' }).colorPrimary).toBe('#000')
    expect(defineTheme({}, darkTokens).colorBgContainer).toBe(darkTokens.colorBgContainer)
  })
})

describe('bridges', () => {
  const tokens = defineTheme({ colorPrimary: '#409eff', borderRadius: 4 })

  it('maps tokens onto each library', () => {
    expect(toCssVars(tokens)['--bk-color-primary']).toBe('#409eff')
    expect(toCssVars(tokens)['--bk-border-radius']).toBe('4px')

    const element = toElementPlusVars(tokens)
    expect(element['--el-color-primary-light-3']).toBe('#79bbff')
    expect(element['--el-color-primary-dark-2']).toBe('#337ecc')
    expect(element['--el-color-error']).toBe(lightTokens.colorDanger)
    expect(element['--el-border-radius-base']).toBe('4px')

    expect(toNaiveOverrides(tokens).common).toMatchObject({
      primaryColor: '#409eff',
      errorColor: lightTokens.colorDanger,
      borderRadius: '4px'
    })
    expect(toVantVars(tokens)['--van-primary-color']).toBe('#409eff')
  })

  it('renders CSS text', () => {
    expect(toCssText(':root', { '--a': '1', '--b': '2' })).toBe(':root {\n  --a: 1;\n  --b: 2;\n}')
  })

  it('applies variables and restores the previous ones', () => {
    const root = document.documentElement
    root.style.setProperty('--a', 'old')

    const restore = applyCssVars({ '--a': 'new', '--b': 'x' })
    expect(root.style.getPropertyValue('--a')).toBe('new')
    expect(root.style.getPropertyValue('--b')).toBe('x')

    restore()
    expect(root.style.getPropertyValue('--a')).toBe('old')
    expect(root.style.getPropertyValue('--b')).toBe('')
  })
})
