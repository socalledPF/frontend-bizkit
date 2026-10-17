import { describe, expect, it } from 'vitest'
import { layoutStage, stagePixelRatio } from '../index'

const design = { width: 1920, height: 1080 }

describe('layoutStage', () => {
  it('fits the canvas, centering it with bands on the spare side', () => {
    expect(layoutStage({ width: 3840, height: 2160 }, design, 'fit')).toEqual({
      scaleX: 2,
      scaleY: 2,
      left: 0,
      top: 0
    })
    const square = layoutStage({ width: 1280, height: 1024 }, design, 'fit')
    expect(square.scaleX).toBeCloseTo(2 / 3)
    expect(square.top).toBeCloseTo(152)
    expect(square.left).toBe(0)
    const tall = layoutStage({ width: 1920, height: 540 }, design, 'fit')
    expect(tall).toEqual({ scaleX: 0.5, scaleY: 0.5, left: 480, top: 0 })
  })

  it('fills one dimension and lets the other overflow', () => {
    const width = layoutStage({ width: 1280, height: 400 }, design, 'width')
    expect(width.scaleX).toBeCloseTo(2 / 3)
    expect(width.top).toBe(0)
    const height = layoutStage({ width: 800, height: 540 }, design, 'height')
    expect(height).toEqual({ scaleX: 0.5, scaleY: 0.5, left: 0, top: 0 })
  })

  it('stretches both axes independently', () => {
    expect(layoutStage({ width: 1920, height: 1200 }, design, 'stretch')).toEqual({
      scaleX: 1,
      scaleY: 1200 / 1080,
      left: 0,
      top: 0
    })
  })

  it('keeps the design size until the viewport is measured', () => {
    expect(layoutStage({ width: 0, height: 0 }, design, 'fit')).toEqual({
      scaleX: 1,
      scaleY: 1,
      left: 0,
      top: 0
    })
  })
})

describe('stagePixelRatio', () => {
  const at = (scale: number) => ({ scaleX: scale, scaleY: scale, left: 0, top: 0 })

  it('raises canvas resolution with the scale in half steps, between 1 and 4', () => {
    expect(stagePixelRatio(at(2))).toBe(2)
    expect(stagePixelRatio(at(0.71), 2)).toBe(1.5)
    expect(stagePixelRatio(at(0.3))).toBe(1)
    expect(stagePixelRatio(at(2), 3)).toBe(4)
  })
})
