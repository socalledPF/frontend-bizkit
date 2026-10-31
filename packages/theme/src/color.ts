type Rgb = [number, number, number]

export function parseHex(color: string): Rgb {
  const hex = color.trim().replace(/^#/, '')
  const full = hex.length === 3 ? [...hex].map((char) => char + char).join('') : hex
  if (!/^[\da-f]{6}$/i.test(full))
    throw new Error(`[hotshoe] Expected a hex color, got "${color}".`)
  return [0, 2, 4].map((index) => parseInt(full.slice(index, index + 2), 16)) as Rgb
}

const toHex = (rgb: Rgb) =>
  `#${rgb.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`

/** Mixes `color` toward `target` by `weight` (0..1), as Sass `mix(target, color, weight)`. */
export function mix(color: string, target: string, weight: number): string {
  const from = parseHex(color)
  const to = parseHex(target)
  return toHex(from.map((channel, index) => channel + (to[index] - channel) * weight) as Rgb)
}

export const lighten = (color: string, weight: number) => mix(color, '#ffffff', weight)
export const darken = (color: string, weight: number) => mix(color, '#000000', weight)
