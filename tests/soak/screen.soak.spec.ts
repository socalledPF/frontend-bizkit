import { expect, test } from '@playwright/test'

// Screens run for days. Feed the demo every 100 ms and check that memory and the DOM stay flat.
const minutes = Number(process.env.SOAK_MINUTES ?? 30)
const warmUp = Number(process.env.SOAK_WARMUP_SECONDS ?? 60)

test('a screen fed every 100 ms keeps its memory and DOM steady', async ({ page }) => {
  test.setTimeout((minutes * 60 + warmUp + 120) * 1000)
  const cdp = await page.context().newCDPSession(page)
  await page.goto('http://127.0.0.1:4184/?interval=100')
  await expect(page.getByRole('status')).toHaveText('实时')

  const sample = async () => {
    await cdp.send('HeapProfiler.collectGarbage')
    const { usedSize } = await cdp.send('Runtime.getHeapUsage')
    return {
      heap: usedSize,
      nodes: await page.evaluate(() => document.getElementsByTagName('*').length),
      canvases: await page.locator('canvas').count()
    }
  }

  // Let caches, compiled code and lazily loaded maps settle before the baseline.
  await page.waitForTimeout(warmUp * 1000)
  const start = await sample()
  await page.waitForTimeout(minutes * 60 * 1000)
  const end = await sample()

  const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`
  test.info().annotations.push({
    type: 'heap',
    description: `${mb(start.heap)} → ${mb(end.heap)} after ${minutes} min`
  })
  expect(end.heap - start.heap).toBeLessThan(10 * 1024 * 1024)
  expect(end.canvases).toBe(start.canvases)
  expect(Math.abs(end.nodes - start.nodes)).toBeLessThan(200)
})
