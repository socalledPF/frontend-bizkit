// GeoJSON for the fictional city 滨海市, served the way a project serves its own map files. Real
// projects supply approved map data; this one is drawn by hand and matches no real place.
import { label, toCoord } from './data'

type Point = [number, number]

/** The districts, traced on an 800×560 sketch (y down) that shares its edges between them. */
const sketch: Record<string, Point[]> = {
  north: [
    [120, 90],
    [300, 40],
    [470, 70],
    [480, 210],
    [290, 230],
    [80, 250]
  ],
  east: [
    [470, 70],
    [640, 50],
    [740, 170],
    [720, 300],
    [610, 280],
    [480, 210]
  ],
  west: [
    [80, 250],
    [290, 230],
    [270, 380],
    [130, 450],
    [60, 350]
  ],
  center: [
    [290, 230],
    [480, 210],
    [610, 280],
    [450, 360],
    [270, 380]
  ],
  south: [
    [270, 380],
    [450, 360],
    [430, 500],
    [280, 530],
    [130, 450]
  ],
  harbor: [
    [610, 280],
    [720, 300],
    [760, 420],
    [620, 520],
    [430, 500],
    [450, 360]
  ]
}

/** Splits a district into four blocks: equal stretches of its outline joined to its center. */
function quarter(outline: Point[]): Point[][] {
  const edges = outline.map((start, index) => {
    const end = outline[(index + 1) % outline.length]
    return { start, end, length: Math.hypot(end[0] - start[0], end[1] - start[1]) }
  })
  const perimeter = edges.reduce((sum, edge) => sum + edge.length, 0)
  const center: Point = [
    outline.reduce((sum, [x]) => sum + x, 0) / outline.length,
    outline.reduce((sum, [, y]) => sum + y, 0) / outline.length
  ]
  const pieces: Point[][] = [[outline[0]]]
  let walked = 0
  for (const edge of edges) {
    while (pieces.length < 4) {
      const along = (perimeter / 4) * pieces.length - walked
      if (along > edge.length) break
      const ratio = along / edge.length
      const cut: Point = [
        edge.start[0] + (edge.end[0] - edge.start[0]) * ratio,
        edge.start[1] + (edge.end[1] - edge.start[1]) * ratio
      ]
      pieces.at(-1)!.push(cut)
      pieces.push([cut])
    }
    walked += edge.length
    pieces.at(-1)!.push(edge.end)
  }
  return pieces.map((piece) => [center, ...piece])
}

const feature = (name: string, points: Point[]) => {
  const ring = points.map(toCoord)
  return {
    type: 'Feature',
    properties: { name },
    geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] }
  }
}

export const CITY = '滨海市'

/** The map named `name`: the city, or one district split into blocks. */
export function geoJson(name: string) {
  if (name === CITY) {
    return {
      type: 'FeatureCollection',
      features: Object.entries(sketch).map(([region, points]) =>
        feature(label('store_region', region), points)
      )
    }
  }
  const region = Object.keys(sketch).find((key) => label('store_region', key) === name)
  if (!region) return undefined
  return {
    type: 'FeatureCollection',
    features: quarter(sketch[region]).map((points, index) =>
      feature(`${name}${index + 1}街区`, points)
    )
  }
}
