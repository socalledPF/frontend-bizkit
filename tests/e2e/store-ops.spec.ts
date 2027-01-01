import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// The example project: a RuoYi-style admin built from @hotshoe/create and codegen, talking HTTP to
// the mock backend in its dev server. It is a PC admin, so the phone viewport is skipped.
const url = 'http://127.0.0.1:4185'

test.skip(({ isMobile }) => isMobile, 'The example is a PC admin')
// One in-memory backend serves every test, and each test resets it: run them one at a time.
test.describe.configure({ mode: 'serial' })

test.beforeEach(async ({ page }) => {
  await page.request.post(`${url}/dev-api/__mock/reset`)
})

async function signIn(page: Page, account?: '店长 zhangsan') {
  await page.goto(`${url}/login`)
  if (account) await page.getByRole('button', { name: account }).click()
  await page.getByRole('button', { name: '登录', exact: true }).click()
  await expect(page.getByRole('navigation', { name: '主菜单' })).toBeVisible()
}

const menu = (page: Page) => page.getByRole('navigation', { name: '主菜单' }).getByRole('link')

async function expectAccessible(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .disableRules(['color-contrast'])
    .analyze()
  const blocking = result.violations.filter(
    ({ impact }) => impact === 'critical' || impact === 'serious'
  )
  expect(blocking.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([])
}

test('an administrator lands on the dashboard with every page in the menu', async ({ page }) => {
  await signIn(page)
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(menu(page)).toHaveText(['经营看板', '订单管理', '门店管理', '用户管理'])
  await expect(page.locator('.hs-metric')).toHaveCount(4)
  await expect(page.getByRole('progressbar', { name: '销售额 完成率' })).toBeVisible()
  await expect(page.getByRole('img', { name: '每日订单趋势' })).toBeVisible()
  await expectAccessible(page)
})

test('a store manager sees their own store and only what they may do', async ({ page }) => {
  // Visits five pages, one of them reloaded: more than the default budget under a full run.
  test.slow()
  const denied: string[] = []
  page.on('response', async (response) => {
    if (!response.url().includes('/dev-api/')) return
    const body = await response.json().catch(() => undefined)
    if (body?.code === 403) denied.push(new URL(response.url()).pathname)
  })
  await signIn(page, '店长 zhangsan')
  await expect(menu(page)).toHaveText(['经营看板', '订单管理', '门店管理'])
  await expect(page.getByText('数据范围：旗舰店')).toBeVisible()

  await page.getByRole('link', { name: '订单管理' }).click()
  const shops = page.locator('.hs-pro-table tbody tr td:nth-child(3)')
  await expect(shops.first()).toHaveText('旗舰店')
  expect(new Set(await shops.allTextContents())).toEqual(new Set(['旗舰店']))
  await expect(page.getByRole('button', { name: /批量发货/ })).toBeVisible()

  // The store page offers no editing, so the editor's user list is never requested.
  await page.getByRole('link', { name: '门店管理' }).click()
  await expect(page.locator('.hs-pro-table tbody tr')).toHaveCount(1)
  await expect(page.getByRole('button', { name: '新增' })).toHaveCount(0)
  // Stores open on pages of their own, which a reload or a shared link brings back.
  await page.getByRole('button', { name: '查看' }).click()
  await expect(page).toHaveURL(/\/store\/shop\/\d+$/)
  const detail = page.getByRole('region', { name: '门店详情' })
  await expect(detail).toContainText('旗舰店')
  await page.reload()
  await expect(detail).toContainText('旗舰店')
  await expect(page.getByRole('link', { name: '门店管理' })).toHaveAttribute('aria-current', 'page')
  await detail.getByRole('button', { name: '关闭' }).click()
  await expect(page).toHaveURL(/\/store\/shop$/)
  expect(denied).toEqual([])

  await page.goto(`${url}/store/shop/1/edit`)
  await expect(page.getByRole('heading', { name: '403 · 无权访问' })).toBeVisible()

  await page.goto(`${url}/system/user`)
  await expect(page.getByRole('heading', { name: '403 · 无权访问' })).toBeVisible()
})

test('users are switched off in place and imported from a file', async ({ page }) => {
  await signIn(page)
  await page.getByRole('link', { name: '用户管理' }).click()
  // Element Plus hides the native switch behind its track.
  const toggle = page.getByRole('switch', { name: 'user003 账号启用' })
  await page.locator('.el-switch', { has: toggle }).click()
  await expect(page.getByText('确认要停用用户“user003”吗？')).toBeVisible()
  await page.getByRole('button', { name: '确定' }).click()
  await expect(page.getByText('停用成功')).toBeVisible()
  await expect(toggle).not.toBeChecked()
  // The backend refuses to touch the administrator; the switch is not offered.
  await expect(page.getByRole('switch', { name: 'admin 账号启用' })).toBeDisabled()
  const administrator = page.getByRole('row', { name: /admin/ })
  await expect(administrator.getByRole('button', { name: '查看' })).toBeVisible()
  await expect(administrator.getByRole('button', { name: /编辑|删除/ })).toHaveCount(0)
  await administrator.locator('.el-checkbox').click()
  await page.getByRole('button', { name: '批量删除' }).click()
  await expect(page.getByText('「admin」不能删除，请先取消勾选')).toBeVisible()
  await administrator.locator('.el-checkbox').click()
  // The saved status is in the row, so editing the account does not switch it back on.
  await page
    .locator('.hs-pro-table tbody tr', { hasText: 'user003' })
    .getByRole('button', { name: '编辑' })
    .click()
  const editor = page.getByRole('dialog', { name: '编辑用户' })
  await expect(editor.getByRole('radio', { name: '停用' })).toBeChecked()
  // A tip goes below its control, also when the control is narrow.
  const status = editor.locator('[data-prop="status"]')
  const choices = (await status.getByRole('radiogroup').boundingBox())!
  const tip = (await status.getByText('停用后不能登录').boundingBox())!
  expect(tip.y).toBeGreaterThanOrEqual(choices.y + choices.height)
  await editor.getByRole('button', { name: '取消' }).click()

  await page.getByRole('button', { name: '导入', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '导入用户' })
  await expect(dialog.getByText('账号已存在的行会报错')).toBeVisible()
  // The long label of the switch stays on one line, clear of the action below it.
  const label = await dialog.getByText('更新已有用户的资料').evaluate((element) => {
    // The text rather than its box, which keeps its height when the text wraps.
    const text = document.createRange()
    text.selectNodeContents(element)
    return text.getBoundingClientRect().bottom
  })
  const template = (await dialog.getByRole('button', { name: '下载模板' }).boundingBox())!
  expect(label).toBeLessThanOrEqual(template.y)
  await dialog.locator('input[type="file"]').setInputFiles({
    name: 'users.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('\uFEFF用户账号,用户昵称,手机号码\nnew01,新店员,13800000001\n')
  })
  await dialog.getByRole('button', { name: '开始导入' }).click()
  await expect(page.getByText('恭喜您，数据已全部导入成功！共 1 条')).toBeVisible()
  await expect(page.getByText('共 27 条')).toBeVisible()
})

test('an import that fails for some rows shows why, and the rows it saved', async ({ page }) => {
  await signIn(page)
  await page.getByRole('link', { name: '用户管理' }).click()
  await expect(page.getByText('共 26 条')).toBeVisible()
  await page.getByRole('button', { name: '导入', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '导入用户' })
  const pick = (name: string, rows: string) =>
    dialog.locator('input[type="file"]').setInputFiles({
      name,
      mimeType: 'text/csv',
      buffer: Buffer.from(`\uFEFF用户账号,用户昵称,手机号码\n${rows}\n`)
    })
  await pick('users.csv', 'new01,新店员,\nadmin,管理员,')
  await dialog.getByRole('button', { name: '开始导入' }).click()
  const report = page.getByRole('alert').filter({ hasText: '很抱歉，导入失败！共 1 条' })
  await expect(report).toContainText('账号 admin 已存在')
  await expect(report).not.toContainText('<br')
  await expect(page.getByText('共 27 条')).toBeVisible()
  // It can be corrected and sent again: the new file takes the place of the old one.
  await pick('corrected.csv', 'new02,新店员,')
  await expect(dialog.getByText('corrected.csv')).toBeVisible()
  await expect(dialog.getByText('users.csv')).toHaveCount(0)
  await dialog.getByRole('button', { name: '开始导入' }).click()
  await expect(page.getByText('恭喜您，数据已全部导入成功！共 1 条')).toBeVisible()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('共 28 条')).toBeVisible()
})

test('a new user needs a password, which is never shown back', async ({ page }) => {
  await signIn(page)
  await page.getByRole('link', { name: '用户管理' }).click()
  await page.getByRole('button', { name: '新增', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '新增用户' })
  await dialog.getByRole('textbox', { name: '用户账号' }).fill('clerk01')
  await dialog.getByRole('textbox', { name: '用户昵称' }).fill('收银员')
  await dialog.getByRole('button', { name: '提交' }).click()
  await expect(dialog.getByText('用户密码不能为空')).toBeVisible()

  const password = dialog.getByLabel('用户密码', { exact: true })
  await expect(password).toHaveAttribute('type', 'password')
  await password.fill('s3cret')
  await dialog.getByRole('button', { name: '提交' }).click()
  await expect(page.getByText('新增成功')).toBeVisible()
  // Appended after the 26 seeded users.
  await expect(page.getByText('共 27 条')).toBeVisible()
  await expect(page.locator('body')).not.toContainText('s3cret')
})

test('a store photo is kept as a URL and shown again when editing', async ({ page }) => {
  await signIn(page)
  await page.getByRole('link', { name: '门店管理' }).click()
  const edit = () => page.locator('.hs-pro-table').getByRole('button', { name: '编辑' }).first()
  await edit().click()
  await expect(page).toHaveURL(/\/store\/shop\/\d+\/edit$/)
  const form = page.getByRole('region', { name: '编辑门店' })
  await expect(form.getByRole('combobox', { name: '店长' })).toBeVisible()
  // The manager is looked up by id, not loaded with every user.
  await expect(form.locator('[data-prop="managerId"]')).toContainText(/（\w+）/)
  // A file that is still on its way may not get lost: the form waits for it.
  let arrive = () => {}
  const arrival = new Promise<void>((resolve) => (arrive = resolve))
  await page.route('**/common/upload', async (route) => {
    await arrival
    await route.continue()
  })
  await form.locator('[data-prop="photo"] input[type="file"]').setInputFiles({
    name: 'shop.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
      'base64'
    )
  })
  await form.getByRole('button', { name: '提交' }).click()
  await expect(form.getByText('文件还在上传，请稍候')).toBeVisible()
  arrive()
  await expect(form.locator('[data-prop="photo"] img')).toHaveCount(1)
  await expect(form.getByText('文件还在上传，请稍候')).toHaveCount(0)
  await form.getByRole('button', { name: '提交' }).click()
  await expect(page.getByText('修改成功')).toBeVisible()
  await expect(page).toHaveURL(/\/store\/shop$/)

  await edit().click()
  await expect(form.locator('[data-prop="photo"] img')).toHaveAttribute(
    'src',
    /\/dev-api\/profile\/upload\/.+shop\.png$/
  )

  await page.getByRole('link', { name: '门店管理' }).click()
  await page.locator('.hs-pro-table').getByRole('button', { name: '查看' }).first().click()
  await expect(page.getByRole('link', { name: '门店照片' })).toHaveAttribute('href', /shop\.png$/)
})

test('orders ship in a batch of the pending ones and show their items', async ({ page }) => {
  await signIn(page)
  await page.getByRole('link', { name: '订单管理' }).click()
  const rows = page.locator('.hs-pro-table tbody tr')
  await expect(rows).toHaveCount(10)
  const statuses = await rows.locator('td:nth-child(5)').allTextContents()
  const pending = statuses.filter((status) => status.includes('待发货')).length
  for (let index = 0; index < 4; index++) await rows.nth(index).locator('.el-checkbox').click()
  const picked = statuses.slice(0, 4).filter((status) => status.includes('待发货')).length

  if (picked) {
    await page.getByRole('button', { name: `批量发货（${picked}）` }).click()
    await page.getByRole('button', { name: '确定' }).click()
    await expect(page.getByText(`已发货 ${picked} 单`)).toBeVisible()
  }
  expect(pending).toBeGreaterThan(0)

  await rows.first().getByRole('button', { name: '详情' }).click()
  const drawer = page.getByRole('dialog', { name: /订单详情/ })
  // The items are a sub table of the order schema, shown read-only by HsDescriptions.
  await expect(drawer.getByRole('group', { name: '商品明细' })).toBeVisible()
  await expect(drawer.locator('.el-table__row').first()).toBeVisible()
  await expect(drawer.getByText(/合计 \d/)).toBeVisible()
})

test('the order opened last stays open when an earlier one answers late', async ({ page }) => {
  await signIn(page)
  await page.getByRole('link', { name: '订单管理' }).click()
  const rows = page.locator('.hs-pro-table tbody tr')
  await expect(rows).toHaveCount(10)

  // Hold the first order's detail until the second one is open.
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  let first = true
  await page.route(/\/store\/order\/\d+$/, async (route) => {
    if (first) {
      first = false
      await held
    }
    await route.continue()
  })
  const late = page.waitForResponse(/\/store\/order\/\d+$/)
  await rows.nth(0).getByRole('button', { name: '详情' }).click()
  await rows.nth(1).getByRole('button', { name: '详情' }).click()
  const orderNo = (await rows.nth(1).locator('td').nth(1).innerText()).trim()
  const drawer = page.getByRole('dialog', { name: /订单详情/ })
  await expect(drawer).toContainText(orderNo)
  await late

  const answer = page.waitForResponse(/\/store\/order\/\d+$/)
  release()
  await (await answer).finished()
  await page.waitForTimeout(200)
  await expect(drawer).toContainText(orderNo)
})

test('orders sort by amount on the backend', async ({ page }) => {
  await signIn(page)
  await page.getByRole('link', { name: '订单管理' }).click()
  const time = page.getByRole('columnheader', { name: /下单时间/ })
  await expect(time).toHaveAttribute('aria-sort', 'descending')

  const amount = page.getByRole('columnheader', { name: /订单金额/ })
  await amount.click()
  await expect(amount).toHaveAttribute('aria-sort', 'ascending')
  await amount.click()
  await expect(amount).toHaveAttribute('aria-sort', 'descending')
  await expect(time).toHaveAttribute('aria-sort', 'none')
  // The headers change at once; the rows follow when the backend answers.
  const amounts = page.locator('.hs-pro-table tbody tr td:nth-child(6)')
  await expect(async () => {
    const values = (await amounts.allTextContents()).map((text) =>
      Number(text.replace(/[^\d.]/g, ''))
    )
    expect(values.length).toBeGreaterThan(1)
    expect(values).toEqual([...values].sort((a, b) => b - a))
  }).toPass({ timeout: 8_000 })
  await expectAccessible(page)
})

test('an expired session asks once to sign in again, without error toasts', async ({ page }) => {
  await signIn(page)
  await expect(page.locator('.hs-metric')).toHaveCount(4)
  await page.request.post(`${url}/dev-api/__mock/expire`)
  // Four report requests fail together.
  await page.getByText('近 30 天').click()
  await expect(page.getByText('登录状态已过期，您可以继续留在该页面，或者重新登录')).toHaveCount(1)
  await expect(page.locator('.el-message')).toHaveCount(0)

  await page.getByRole('button', { name: '重新登录' }).click()
  await expect(page).toHaveURL(/\/login\?redirect=%2Fdashboard/)
})

test('the operations screen streams live figures and drills into a district', async ({ page }) => {
  test.slow()
  await page.setViewportSize({ width: 1920, height: 1080 })
  await signIn(page)
  await page.goto(`${url}/screen`)
  await expect(page.getByRole('heading', { name: '滨海市门店运营中心' })).toBeVisible()
  await expect(page.getByRole('status')).toHaveText('实时')
  await expect(page.getByRole('region', { name: '今日概况' })).toContainText('今日订单')
  await expect(
    page.getByRole('table', { name: '实时订单' }).locator('[data-index]').first()
  ).toBeVisible()

  const map = page.getByRole('region', { name: '区域销售分布' }).locator('canvas').first()
  await expect(map).toBeVisible()
  await map.click({ position: { x: 330, y: 180 } })
  await expect(page.getByText('滨海市 / 北区')).toBeVisible()
})
