import { createRealtimeHub, type WebSocketLike } from '@hotshoe/screen'
import { demoDistricts, demoRegions, demoSites } from './geo'

/**
 * Query parameters for demos and tests: `interval` sets the push period in ms, `stall` stops
 * pushing after the first message so the "data delayed" state shows.
 */
const params = new URLSearchParams(location.search)
export const pushInterval = Number(params.get('interval')) || 2000
const stall = params.has('stall')

function random(seed: number) {
  let state = seed
  return () => (state = (state * 16807) % 2147483647) / 2147483647
}

const levels = ['普通', '加急', '大额']

/** Stands in for a WebSocket server that pushes `{ topic, data }` messages. */
class DemoSocket implements WebSocketLike {
  onopen: WebSocketLike['onopen'] = null
  onmessage: WebSocketLike['onmessage'] = null
  onerror: WebSocketLike['onerror'] = null
  onclose: WebSocketLike['onclose'] = null
  private timer: ReturnType<typeof setInterval> | undefined
  private tick = 0
  private next = random(42)

  constructor() {
    setTimeout(() => {
      this.onopen?.({})
      this.push()
      if (!stall) this.timer = setInterval(() => this.push(), pushInterval)
    }, 200)
  }

  send() {}

  close() {
    clearInterval(this.timer)
  }

  private emit(topic: string, data: unknown) {
    this.onmessage?.({ data: JSON.stringify({ topic, data }) })
  }

  private push() {
    const next = this.next
    const tick = ++this.tick
    const revenue = 4_200_000 + tick * 9_100 + Math.round(next() * 5_000)
    this.emit('kpi', {
      orders: 18_000 + tick * 37 + Math.round(next() * 30),
      revenue,
      // Yesterday's takings at the same time of day, for the change beside today's.
      revenueYesterday: Math.round(revenue / 1.082),
      devices: 1_200 + Math.round(next() * 60),
      offline: 8 + Math.round(next() * 8),
      conversion: 0.31 + next() * 0.04,
      conversionTarget: 0.35,
      load: 0.55 + next() * 0.4
    })
    // The last 24 hours, ending with the current one.
    const now = new Date().getHours()
    this.emit(
      'trend',
      Array.from({ length: 24 }, (_, index) => {
        const hour = (now + 1 + index) % 24
        // One cycle a day: quietest around 03:00, busiest around 15:00.
        const cycle = Math.sin(((hour - 9) / 24) * 2 * Math.PI)
        return {
          hour: `${String(hour).padStart(2, '0')}:00`,
          placed: Math.round(540 + cycle * 360 + next() * 80),
          paid: Math.round(430 + cycle * 290 + next() * 60)
        }
      })
    )
    const regionValues = (names: string[], base: number) =>
      names.map((name, index) => ({
        name,
        value: Math.round(base * (1.4 - index * 0.15) * (0.9 + next() * 0.2))
      }))
    this.emit('regions', regionValues(demoRegions, 820_000))
    this.emit(
      'districts',
      Object.fromEntries(
        Object.entries(demoDistricts).map(([region, names]) => [
          region,
          regionValues(names, 210_000)
        ])
      )
    )
    this.emit(
      'orders',
      Array.from({ length: 12 }, (_, index) => {
        const site = demoSites[(tick + index) % demoSites.length]
        return {
          id: `${tick}-${index}`,
          time: new Date(Date.now() - index * 7_000).toTimeString().slice(0, 8),
          site: site.name,
          region: site.region,
          coord: site.coord,
          level: levels[(tick + index) % levels.length],
          amount: Math.round(80 + next() * 2_400)
        }
      })
    )
  }
}

/** One connection feeds every panel on the screen. */
export const live = createRealtimeHub({
  type: 'websocket',
  url: 'wss://demo.invalid/screen',
  factory: () => new DemoSocket()
})
