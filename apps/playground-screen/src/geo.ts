// Demo map data: a fictional city drawn by hand, not real geographic boundaries. Real projects
// supply their own GeoJSON and are responsible for its source and map approval.
type Point = [number, number]

/** The six regions, traced on an 800×560 sketch (y down) that shares its edges between them. */
const sketch: Record<string, Point[]> = {
  北区: [
    [120, 90],
    [300, 40],
    [470, 70],
    [480, 210],
    [290, 230],
    [80, 250]
  ],
  东区: [
    [470, 70],
    [640, 50],
    [740, 170],
    [720, 300],
    [610, 280],
    [480, 210]
  ],
  西区: [
    [80, 250],
    [290, 230],
    [270, 380],
    [130, 450],
    [60, 350]
  ],
  中心区: [
    [290, 230],
    [480, 210],
    [610, 280],
    [450, 360],
    [270, 380]
  ],
  南区: [
    [270, 380],
    [450, 360],
    [430, 500],
    [280, 530],
    [130, 450]
  ],
  港区: [
    [610, 280],
    [720, 300],
    [760, 420],
    [620, 520],
    [430, 500],
    [450, 360]
  ]
}
const regions = Object.keys(sketch)

// Map coordinates: y flips to point north, and x is widened by 1 / 0.75 so the map keeps the
// sketch's proportions after ECharts' default aspectScale of 0.75.
const toCoord = ([x, y]: Point): Point => [x / 7.5, (560 - y) / 10]

/** Splits a region into four districts: equal stretches of its outline joined to its center. */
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
  // Walk the outline, cutting it at every quarter of the perimeter.
  const pieces: Point[][] = [[outline[0]]]
  let walked = 0
  for (const edge of edges) {
    while (pieces.length < 4) {
      // How far along this edge the next cut falls.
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

const polygon = (name: string, points: Point[]) => {
  const ring = points.map(toCoord)
  return {
    type: 'Feature',
    properties: { name },
    geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] }
  }
}

const districts: Record<string, string[]> = Object.fromEntries(
  regions.map((name) => [name, [1, 2, 3, 4].map((index) => `${name}${index}片`)])
)
const city = {
  type: 'FeatureCollection',
  features: regions.map((name) => polygon(name, sketch[name]))
}
const regionMaps = Object.fromEntries(
  regions.map((name) => [
    name,
    {
      type: 'FeatureCollection',
      features: quarter(sketch[name]).map((piece, index) => polygon(districts[name][index], piece))
    }
  ])
)

/** The demo city has six regions; each region drills into four districts. */
export async function loadDemoGeoJson(name: string) {
  await new Promise((resolve) => setTimeout(resolve, 150))
  if (name === '演示城市') return city
  return regionMaps[name]
}

/** Stores placed inside the regions, in map coordinates. */
export const demoSites = (
  [
    ['旗舰店', '北区', [200, 120]],
    ['机场店', '东区', [660, 130]],
    ['高铁店', '东区', [560, 200]],
    ['万象城店', '中心区', [350, 335]],
    ['滨江店', '港区', [560, 450]],
    ['大学城店', '南区', [330, 470]],
    ['科技园店', '西区', [170, 380]],
    ['老城店', '中心区', [520, 300]]
  ] as const
).map(([name, region, point]) => ({ name, region, coord: toCoord(point as Point) }))

export const demoRegions = regions
export const demoDistricts = districts
