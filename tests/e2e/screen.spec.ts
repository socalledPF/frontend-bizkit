import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

// The display-screen demo: a 1920×1080 design scaled to whatever screen it runs on.
const url = 'http://127.0.0.1:4184'

test.skip(({ isMobile }) => isMobile, 'Screens target large displays')

const resolutions = [
  [1920, 1080],
  [3840, 2160],
  [1366, 768],
  [1280, 1024]
] as const

for (const [width, height] of resolutions) {
  test.describe(`screen at ${width}×${height}`, () => {
    test.use({ viewport: { width, height } })

    test('fits the design canvas, centered, sharp and without page scroll', async ({ page }) => {
      await page.goto(url)
      await expect(page.getByRole('heading', { name: '智慧经营监控中心' })).toBeVisible()

      const scale = Math.min(width / 1920, height / 1080)
      const box = (await page.locator('.hs-screen__stage').boundingBox())!
      expect(box.width).toBeCloseTo(1920 * scale, 0)
      expect(box.height).toBeCloseTo(1080 * scale, 0)
      expect(box.x).toBeCloseTo((width - box.width) / 2, 0)
      expect(box.y).toBeCloseTo((height - box.height) / 2, 0)
      const overflow = await page.evaluate(() => [
        document.documentElement.scrollWidth - window.innerWidth,
        document.documentElement.scrollHeight - window.innerHeight
      ])
      expect(overflow).toEqual([0, 0])

      // Canvases are drawn at the scaled size, so a 4K wall gets 4K pixels.
      const trend = page.getByRole('region', { name: '近 24 小时订单' }).locator('canvas')
      await expect(trend).toBeVisible()
      const ratio = await trend.evaluate(
        (canvas: HTMLCanvasElement) => canvas.width / canvas.getBoundingClientRect().width
      )
      expect(ratio).toBeGreaterThanOrEqual(0.99)
    })
  })
}

test.describe('screen content', () => {
  test.use({ viewport: { width: 1920, height: 1080 } })

  test('shows live figures, charts and the map accessibly', async ({ page }, testInfo) => {
    await page.goto(url)
    await expect(page.getByRole('status')).toHaveText('实时')
    const kpi = page.getByRole('region', { name: '核心指标' })
    await expect(kpi.locator('.hs-count-up__tile').first()).toBeVisible()
    await expect(kpi.locator('.hs-visually-hidden').first()).toHaveText(/^[\d,]+单$/)
    for (const name of ['近 24 小时订单', '区域销售分布', '系统负载']) {
      await expect(page.getByRole('region', { name }).locator('canvas').first()).toBeVisible()
    }
    await expect(
      page.getByRole('list', { name: '区域销售额排行' }).getByRole('listitem')
    ).toHaveCount(6)
    await expect(page.getByText('地图数据加载失败')).toHaveCount(0)

    await testInfo.attach('screen-1920x1080', {
      body: await page.screenshot(),
      contentType: 'image/png'
    })
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .disableRules(['color-contrast'])
      .analyze()
    const blocking = result.violations.filter(
      ({ impact }) => impact === 'critical' || impact === 'serious'
    )
    expect(
      blocking.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html).join(' ')}`)
    ).toEqual([])
  })

  test('scrolls the order board and switches the ranking carousel', async ({ page }) => {
    await page.goto(url)
    const board = page.getByRole('table', { name: '实时订单' })
    await expect(board.locator('[data-index]')).toHaveCount(8)
    await expect
      .poll(() => board.locator('[data-index]').first().getAttribute('data-index'), {
        timeout: 8000
      })
      .not.toBe('0')

    const carousel = page.getByRole('region', { name: '区域排行与占比' })
    await carousel.getByRole('button', { name: '第 2 页' }).click()
    await expect(carousel.getByRole('img', { name: '区域销售额占比' })).toBeVisible()
    await expect(carousel.getByRole('button', { name: '第 2 页' })).toHaveAttribute(
      'aria-current',
      'true'
    )
  })

  test('says so when live data stops arriving', async ({ page }) => {
    await page.goto(`${url}/?stall=1&interval=1000`)
    await expect(page.getByRole('status')).toHaveText('实时')
    await expect(page.getByRole('status')).toHaveText('数据延迟')
  })
})
