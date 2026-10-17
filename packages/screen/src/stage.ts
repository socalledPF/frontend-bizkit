/**
 * How the design canvas fills the screen: `fit` keeps the aspect ratio and centers it (with
 * bands on the spare sides), `width` / `height` fill one dimension, `stretch` fills both.
 */
export type ScaleMode = 'fit' | 'width' | 'height' | 'stretch'

export interface Size {
  width: number
  height: number
}

export interface StageLayout {
  scaleX: number
  scaleY: number
  /** Offset of the scaled canvas inside the viewport, in viewport pixels. */
  left: number
  top: number
}

/** Places a fixed-size design canvas in a viewport; pure, so every mode is easy to test. */
export function layoutStage(viewport: Size, design: Size, mode: ScaleMode): StageLayout {
  if (!viewport.width || !viewport.height || !design.width || !design.height) {
    return { scaleX: 1, scaleY: 1, left: 0, top: 0 }
  }
  const scaleX = viewport.width / design.width
  const scaleY = viewport.height / design.height
  if (mode === 'stretch') return { scaleX, scaleY, left: 0, top: 0 }

  const scale = mode === 'width' ? scaleX : mode === 'height' ? scaleY : Math.min(scaleX, scaleY)
  return {
    scaleX: scale,
    scaleY: scale,
    left: Math.max(0, (viewport.width - design.width * scale) / 2),
    top: Math.max(0, (viewport.height - design.height * scale) / 2)
  }
}

/**
 * Canvas resolution for charts on a scaled stage: the device ratio times the scale, in steps
 * of 0.5 so resizing a window does not recreate every chart on each pixel.
 */
export function stagePixelRatio(layout: StageLayout, deviceRatio = 1): number {
  const ratio = deviceRatio * Math.max(layout.scaleX, layout.scaleY)
  return Math.min(4, Math.max(1, Math.ceil(ratio * 2) / 2))
}
