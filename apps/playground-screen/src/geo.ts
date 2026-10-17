// Demo map data: fictional rectangular districts, not real geographic boundaries. Real projects
// supply their own GeoJSON and are responsible for its source and map approval.
const regions = ['北区', '东区', '南区', '西区', '中心区', '港区']
const districts: Record<string, string[]> = Object.fromEntries(
  regions.map((name) => [name, [1, 2, 3, 4].map((index) => `${name}${index}片`)])
)

const rectangle = (name: string, x: number, y: number, width: number, height: number) => ({
  type: 'Feature',
  properties: { name },
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [x, y],
        [x + width, y],
        [x + width, y + height],
        [x, y + height],
        [x, y]
      ]
    ]
  }
})

const grid = (names: string[], columns: number) => ({
  type: 'FeatureCollection',
  features: names.map((name, index) =>
    rectangle(name, (index % columns) * 10, Math.floor(index / columns) * 8, 9.6, 7.6)
  )
})

/** The demo city has six regions; each region drills into four districts. */
export async function loadDemoGeoJson(name: string) {
  await new Promise((resolve) => setTimeout(resolve, 150))
  if (name === '演示城市') return grid(regions, 3)
  return districts[name] ? grid(districts[name], 2) : undefined
}

export const demoRegions = regions
export const demoDistricts = districts
