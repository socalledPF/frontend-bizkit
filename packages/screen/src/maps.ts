import { registerMap } from 'echarts/core'

/**
 * Returns the GeoJSON for a map name, or nothing when there is no finer map to drill into.
 * Map data is never bundled: the host supplies it and answers for its source and approval.
 */
export type GeoJsonLoader = (name: string) => Promise<object | null | undefined>

let defaultLoader: GeoJsonLoader | undefined
const loaded = new Map<string, Promise<boolean>>()

/** Sets the loader `HsGeoMap` uses when it is not given one. */
export function setGeoJsonLoader(loader: GeoJsonLoader | undefined): void {
  defaultLoader = loader
}

/**
 * Loads and registers a map once; resolves false when the loader has no data for it. Only loaded
 * maps are remembered: a loader may also return nothing because its request failed.
 */
export function loadMap(name: string, loader = defaultLoader): Promise<boolean> {
  if (!loader) {
    return Promise.reject(
      new Error(`[hotshoe] No GeoJSON loader for map "${name}"; call setGeoJsonLoader().`)
    )
  }
  let pending = loaded.get(name)
  if (!pending) {
    pending = Promise.resolve(loader(name)).then((geoJson) => {
      if (!geoJson) return false
      registerMap(name, geoJson as never)
      return true
    })
    loaded.set(name, pending)
    // The next attempt may succeed, e.g. after the network returns.
    const forget = () => loaded.delete(name)
    pending.then((found) => found || forget(), forget)
  }
  return pending
}
