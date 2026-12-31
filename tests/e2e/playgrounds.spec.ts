import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'

// Every playground renders the same UI-agnostic pages on a different adapter, so one spec
// written against roles and accessible names must pass on all of them.
const playgrounds = [
  { adapter: 'element-plus', url: 'http://127.0.0.1:4181' },
  { adapter: 'naive', url: 'http://127.0.0.1:4182' },
  { adapter: 'vant', url: 'http://127.0.0.1:4183' }
] as const

async function expectAccessible(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .disableRules(['color-contrast'])
    .analyze()
  const blocking = result.violations
    .filter(({ impact }) => impact === 'critical' || impact === 'serious')
    .map(
      ({ id, help, nodes }) => `${id}: ${help}\n${nodes.map((node) => `  ${node.html}`).join('\n')}`
    )
  expect(blocking, blocking.join('\n')).toEqual([])
}

async function expectNoHorizontalOverflow(page: Page) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true)
}

/** What a field shows: its text plus the values of its inputs (pickers show values there). */
const shownText = (field: Locator) =>
  field.evaluate((element) =>
    [
      element.textContent,
      ...[...element.querySelectorAll('input')].map((input) => input.value)
    ].join(' ')
  )

// Searching and picking in a remote select is the one gesture each library does its own way.
const remoteSelect = {
  'element-plus': {
    async search(page: Page, keyword: string) {
      const box = page.getByRole('combobox', { name: '直属上级' })
      await box.click()
      await box.fill(keyword)
    },
    option: (page: Page, name: string) => page.getByRole('option', { name, exact: true }),
    confirm: undefined
  },
  naive: {
    async search(page: Page, keyword: string) {
      await page.getByTestId('field-leader').locator('.n-base-selection').click()
      await page.keyboard.type(keyword)
    },
    option: (page: Page, name: string) =>
      page.locator('.n-base-select-option', { hasText: new RegExp(`^${name}$`) }),
    confirm: undefined
  },
  vant: {
    async search(page: Page, keyword: string) {
      await page.getByTestId('field-leader').locator('.van-field').first().click()
      await page.locator('.van-popup .van-search input').fill(keyword)
    },
    option: (page: Page, name: string) =>
      page.locator('.van-popup .van-picker-column__item', { hasText: new RegExp(`^${name}$`) }),
    confirm: (page: Page) => page.locator('.van-popup--bottom .van-picker__confirm').click()
  }
} as const

async function expectModel(page: Page, fields: Record<string, unknown>) {
  await expect
    .poll(async () => JSON.parse((await page.getByTestId('model').textContent()) ?? '{}'))
    .toMatchObject(fields)
}

for (const { adapter, url } of playgrounds) {
  test.describe(`${adapter} fields page`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`${url}/#fields`)
      await expect(page.getByRole('heading', { name: '用户信息' })).toBeVisible()
      await expect(page.locator('main')).toHaveAttribute('data-adapter', adapter)
      // Dictionary options arrive asynchronously.
      await expect(page.getByTestId('field-gender')).toContainText('女')
    })

    test('renders every field type accessibly without horizontal overflow', async ({ page }) => {
      await expectNoHorizontalOverflow(page)
      await expectAccessible(page)
    })

    test('drives the model through fields and linkage', async ({ page }) => {
      const name = page.getByRole('textbox', { name: '姓名' })
      const nickname = page.getByRole('textbox', { name: '昵称' })

      await name.fill('Ada')
      await expectModel(page, { name: 'Ada', enabled: false })
      await expect(nickname).toBeDisabled()
      await expect(page.getByRole('switch', { name: '接收通知' })).toHaveCount(0)

      // Keyboard is the interaction every library exposes on its role="switch" element;
      // Element Plus keeps that element visually hidden behind its styled track.
      const enabled = page.getByRole('switch', { name: '启用' })
      await enabled.focus()
      await enabled.press('Space')
      await expect(enabled).toHaveAttribute('aria-checked', 'true')
      await expect(nickname).toBeEnabled()
      await expect(page.getByRole('switch', { name: '接收通知' })).toHaveCount(1)

      await nickname.fill('Countess')
      await page.getByTestId('field-gender').getByText('女').click()
      await page.getByTestId('field-hobbies').getByText('运动').click()
      await expect(page.getByRole('radio', { name: '女' })).toBeChecked()
      await expect(page.getByRole('checkbox', { name: '运动' })).toBeChecked()
      await expectModel(page, {
        name: 'Ada',
        enabled: true,
        nickname: 'Countess',
        notify: true,
        gender: '1',
        hobbies: ['sport']
      })
      await expectAccessible(page)
    })

    test('shows validation errors produced by the headless form', async ({ page }) => {
      await page.getByRole('button', { name: '保存' }).click()
      await expect(page.getByRole('alert')).toHaveText('姓名不能为空')

      await page.getByRole('textbox', { name: '姓名' }).fill('Ada')
      await expect(page.getByRole('alert')).toHaveCount(0)
    })

    test('switches every field to read-only display text', async ({ page }) => {
      await page.getByRole('textbox', { name: '姓名' }).fill('Ada')
      await page.getByTestId('field-gender').getByText('男').click()
      await page.getByRole('switch', { name: '只读模式' }).check()

      await expect(page.getByRole('textbox')).toHaveCount(0)
      await expect(page.getByTestId('field-name')).toContainText('Ada')
      await expect(page.getByTestId('field-gender')).toHaveText(/男/)
      await expect(page.getByTestId('field-nickname')).toContainText('-')
    })

    test('uploads, rejects and removes attachments', async ({ page }) => {
      const field = page.getByTestId('field-attachments')
      const buffer = Buffer.from('%PDF-1.4')
      await field.locator('input[type="file"]').setInputFiles([
        { name: '合同.pdf', mimeType: 'application/pdf', buffer },
        { name: 'virus.exe', mimeType: 'application/octet-stream', buffer }
      ])

      await expect(page.getByText('不支持的文件类型：virus.exe')).toBeVisible()
      await expectModel(page, { attachments: [expect.objectContaining({ name: '合同.pdf' })] })
      await expect(field).toContainText('合同.pdf')
      await expectAccessible(page)

      await page.getByRole('button', { name: '删除 合同.pdf' }).click()
      await expectModel(page, { attachments: [] })
    })

    test('shows tree, path, remote and date-time values by their labels', async ({ page }) => {
      const shows = (prop: string, text: string) =>
        expect.poll(() => shownText(page.getByTestId(`field-${prop}`))).toContain(text)
      await shows('dept', '平台组')
      await shows('region', '浙江省 / 杭州市 / 西湖区')
      // The saved leader is looked up by id through the remote field's resolver.
      await shows('leader', '王芳')
      await shows('tags', '重点客户')
      await shows('joinedAt', '2026-03-02 09:00:00')
      await shows('remindAt', '09:30')

      await page.getByLabel('登录密码', { exact: true }).fill('secret1')
      await expectModel(page, { password: 'secret1' })
      await page.getByRole('switch', { name: '只读模式' }).check()
      await expect(page.getByTestId('field-password')).toContainText('••••••')
      await expect(page.getByTestId('field-password')).not.toContainText('secret1')
      await expect(page.getByTestId('field-region')).toContainText('浙江省 / 杭州市 / 西湖区')
      await expect(page.getByTestId('field-leader')).toContainText('王芳')
    })

    test('searches the backend in a remote select', async ({ page }) => {
      const remote = remoteSelect[adapter]
      await shownText(page.getByTestId('field-leader'))
      await expect.poll(() => shownText(page.getByTestId('field-leader'))).toContain('王芳')

      await remote.search(page, '刘')
      // Only the search for 刘 lists 刘洋13; the list opened with lists the first users instead.
      await expect(remote.option(page, '刘洋13')).toBeVisible()
      await remote.option(page, '刘洋').click()
      await remote.confirm?.(page)
      await expectModel(page, { leader: 4 })
      await expect.poll(() => shownText(page.getByTestId('field-leader'))).toContain('刘洋')
    })

    test('edits, validates and removes the rows of a sub table', async ({ page }) => {
      const contacts = page.getByRole('group', { name: '紧急联系人' })
      await expect(contacts.getByRole('textbox', { name: '联系人（第 1 行）' })).toHaveValue('李雷')

      await contacts.getByRole('button', { name: '添加一行' }).click()
      await page.getByRole('textbox', { name: '姓名' }).fill('Ada')
      await page.getByRole('button', { name: '保存' }).click()
      await expect(contacts.getByText('联系人不能为空')).toBeVisible()
      await expectAccessible(page)

      await contacts.getByRole('textbox', { name: '联系人（第 2 行）' }).fill('韩梅梅')
      await contacts.getByRole('textbox', { name: '手机号（第 2 行）' }).fill('13900000000')
      await expect(contacts.getByText('联系人不能为空')).toHaveCount(0)
      await expectModel(page, {
        contacts: [
          { name: '李雷', phone: '13800000000', relation: 'friend' },
          { name: '韩梅梅', phone: '13900000000', relation: 'family' }
        ]
      })

      await contacts.getByRole('button', { name: '删除第 1 行' }).click()
      await expectModel(page, {
        contacts: [{ name: '韩梅梅', phone: '13900000000', relation: 'family' }]
      })
    })

    test('confirms through the adapter feedback service', async ({ page }) => {
      await page.getByRole('textbox', { name: '姓名' }).fill('Ada')
      await page.getByRole('button', { name: '保存' }).click()
      await expect(page.getByText('保存用户「Ada」？')).toBeVisible()

      await page.getByRole('button', { name: '确定' }).click()
      await expect(page.getByTestId('confirm-result')).toHaveText('confirmed')
      await expect(page.getByText('已保存')).toBeVisible()
    })

    test('resolves confirm to false when cancelled', async ({ page }) => {
      await page.getByRole('textbox', { name: '姓名' }).fill('Ada')
      await page.getByRole('button', { name: '保存' }).click()
      await page.getByRole('button', { name: '取消' }).click()

      await expect(page.getByTestId('confirm-result')).toHaveText('cancelled')
    })
  })
}

// Adapters implementing the composite components run the same CRUD scenarios; only the pager
// gesture is library-specific.
const crudPlaygrounds = [
  {
    adapter: 'element-plus',
    url: 'http://127.0.0.1:4181',
    pageButton: (page: Page, number: number) =>
      page.locator('.el-pager li', { hasText: new RegExp(`^${number}$`) })
  },
  {
    adapter: 'naive',
    url: 'http://127.0.0.1:4182',
    pageButton: (page: Page, number: number) =>
      page.locator('.n-pagination-item', { hasText: new RegExp(`^${number}$`) })
  }
] as const

for (const { adapter, url, pageButton } of crudPlaygrounds) {
  test.describe(`${adapter} user CRUD page`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`${url}/#crud`)
      await expect(page.getByRole('heading', { name: '用户管理' })).toBeVisible()
      await expect(page.getByText('共 25 条')).toBeVisible()
    })

    const rows = (page: Page) => page.locator('.hs-pro-table tbody tr')

    test('renders accessibly without horizontal overflow', async ({ page }) => {
      await expect(rows(page)).toHaveCount(10)
      await expect(rows(page).first()).toContainText('正常')
      await expectNoHorizontalOverflow(page)
      await expectAccessible(page)
    })

    test('searches, resets and pages through the table', async ({ page }) => {
      await page.getByRole('textbox', { name: '姓名' }).fill('张')
      await page.getByRole('button', { name: '查询' }).click()
      await expect(page.getByText('共 3 条')).toBeVisible()
      await expect(rows(page)).toHaveCount(3)

      await page.getByRole('button', { name: '重置' }).click()
      await expect(page.getByText('共 25 条')).toBeVisible()
      await expect(page.getByRole('textbox', { name: '姓名' })).toHaveValue('')

      await pageButton(page, 2).click()
      await expect(rows(page).first()).toContainText('张伟10')
    })

    test('folds the extra query conditions behind expand', async ({ page }) => {
      const email = page.getByRole('textbox', { name: '邮箱' })
      await expect(email).toHaveCount(0)
      await page.getByRole('button', { name: '展开' }).click()
      await email.fill('user1')
      await page.getByRole('button', { name: '查询' }).click()
      await expect(page.getByText('共 11 条')).toBeVisible()

      await page.getByRole('button', { name: '收起' }).click()
      await expect(email).toHaveCount(0)
      await page.getByRole('button', { name: '重置' }).click()
      await expect(page.getByText('共 25 条')).toBeVisible()
    })

    test('exports the current query and hides what the user may not do', async ({ page }) => {
      await expect(page.getByText('无导入权限')).toBeVisible()
      await expect(page.getByRole('button', { name: '导入' })).toHaveCount(0)

      await page.getByRole('textbox', { name: '姓名' }).fill('张')
      await page.getByRole('button', { name: '查询' }).click()
      await expect(page.getByText('共 3 条')).toBeVisible()
      const download = page.waitForEvent('download')
      await page.getByRole('button', { name: '导出' }).click()

      const file = await download
      expect(file.suggestedFilename()).toBe('用户数据.csv')
      const lines = (await readFile(await file.path(), 'utf8')).trim().split('\n')
      expect(lines).toHaveLength(4)
      await expect(page.getByText('导出成功')).toBeVisible()
    })

    test('creates a user after fixing validation errors', async ({ page }) => {
      // Three submits and an axe scan of the open dialog take ~25s on a cold Naive dev server.
      test.slow()
      await page.getByRole('button', { name: '新增用户' }).click()
      const dialog = page.getByRole('dialog', { name: '新增用户' })
      await dialog.getByRole('button', { name: '提交' }).click()
      await expect(dialog.getByText('姓名不能为空')).toBeVisible()
      await expect(dialog.getByText('邮箱不能为空')).toBeVisible()
      await expectAccessible(page)

      await dialog.getByRole('textbox', { name: '姓名' }).fill('Ada')
      await dialog.getByRole('textbox', { name: '邮箱' }).fill('not-an-email')
      await dialog.getByRole('button', { name: '提交' }).click()
      await expect(dialog.getByText('请输入正确的邮箱地址')).toBeVisible()

      await dialog.getByRole('textbox', { name: '邮箱' }).fill('ada@example.com')
      await dialog.getByRole('button', { name: '提交' }).click()
      await expect(page.getByText('新增成功')).toBeVisible()
      await expect(dialog).toBeHidden()
      await expect(page.getByText('共 26 条')).toBeVisible()
      await expect(rows(page).first()).toContainText('ada@example.com')
    })

    test('edits a user in a prefilled dialog', async ({ page }) => {
      await rows(page).first().getByRole('button', { name: '编辑' }).click()
      const dialog = page.getByRole('dialog', { name: '编辑用户' })
      await expect(dialog.getByRole('textbox', { name: '姓名' })).toHaveValue('张伟')

      await dialog.getByRole('textbox', { name: '姓名' }).fill('张伟伟')
      await dialog.getByRole('button', { name: '提交' }).click()
      await expect(page.getByText('修改成功')).toBeVisible()
      await expect(rows(page).first()).toContainText('张伟伟')
    })

    test('deletes a user after confirmation', async ({ page }) => {
      await rows(page).nth(1).getByRole('button', { name: '删除' }).click()
      await expect(page.getByText('确定删除用户「王芳」吗？')).toBeVisible()
      await page.getByRole('button', { name: '确定' }).click()

      await expect(page.getByText('删除成功')).toBeVisible()
      await expect(page.getByText('共 24 条')).toBeVisible()
      await expect(page.locator('.hs-pro-table')).not.toContainText('王芳')
    })

    test('shows record details', async ({ page }) => {
      await page.getByRole('button', { name: '李娜' }).click()
      const detail = page.getByRole('region', { name: '用户详情' })

      await expect(detail).toContainText('用户详情 · 李娜')
      await expect(detail).toContainText('user3@example.com')
      await expect(detail).toContainText('男')
    })
  })
}

test.describe('vant user list page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://127.0.0.1:4183/#crud')
    await expect(page.getByRole('heading', { name: '用户管理' })).toBeVisible()
    await expect(cards(page)).toHaveCount(10)
  })

  const cards = (page: Page) => page.locator('.hs-pro-list__item')

  test('renders accessibly without horizontal overflow', async ({ page }) => {
    await expect(cards(page).first()).toContainText('正常')
    await expectNoHorizontalOverflow(page)
    await expectAccessible(page)
  })

  test('loads more cards when scrolled to the end', async ({ page }) => {
    // Not `mouse.wheel`: mobile WebKit lacks it and Firefox scrolls one screen at most.
    for (const count of [20, 25]) {
      await cards(page).last().scrollIntoViewIfNeeded()
      await expect(cards(page)).toHaveCount(count)
    }
    await cards(page).last().scrollIntoViewIfNeeded()
    await expect(page.getByText('没有更多了')).toBeVisible()
  })

  test('folds the other conditions behind a toggle that counts them', async ({ page }) => {
    // The count depends on how many fields fit before the toggle at this width.
    const toggle = page.getByRole('button', { name: /更多条件/ })
    await expect(toggle).toHaveText(/更多条件\s*\d+/)
    await expect(page.getByRole('textbox', { name: '邮箱' })).toHaveCount(0)
    await toggle.click()
    await expect(page.getByRole('textbox', { name: '邮箱' })).toBeVisible()
    await expect(page.getByRole('button', { name: '收起' })).toHaveAttribute(
      'aria-expanded',
      'true'
    )
  })

  test('searches by name', async ({ page }) => {
    await page.getByRole('textbox', { name: '姓名' }).fill('张')
    await page.getByRole('button', { name: '查询' }).click()
    await expect(cards(page)).toHaveCount(3)
  })

  test('creates a user in a bottom sheet after fixing validation errors', async ({ page }) => {
    await page.getByRole('button', { name: '新增用户' }).click()
    const sheet = page.getByRole('dialog', { name: '新增用户' })
    await sheet.getByRole('button', { name: '提交' }).click()
    await expect(sheet.getByText('姓名不能为空')).toBeVisible()
    await expectAccessible(page)

    await sheet.getByRole('textbox', { name: '姓名' }).fill('Ada')
    await sheet.getByRole('textbox', { name: '邮箱' }).fill('ada@example.com')
    await sheet.getByRole('button', { name: '提交' }).click()
    await expect(page.getByText('新增成功')).toBeVisible()
    await expect(sheet).toBeHidden()
    await expect(cards(page).first()).toContainText('Ada')
  })

  test('edits a user in a prefilled sheet', async ({ page }) => {
    await cards(page).first().getByRole('button', { name: '编辑' }).click()
    const sheet = page.getByRole('dialog', { name: '编辑用户' })
    await expect(sheet.getByRole('textbox', { name: '姓名' })).toHaveValue('张伟')

    await sheet.getByRole('textbox', { name: '姓名' }).fill('张伟伟')
    await sheet.getByRole('button', { name: '提交' }).click()
    await expect(page.getByText('修改成功')).toBeVisible()
    await expect(cards(page).first()).toContainText('张伟伟')
  })

  test('deletes a user after confirmation', async ({ page }) => {
    await cards(page).nth(1).getByRole('button', { name: '删除' }).click()
    await expect(page.getByText('确定删除用户「王芳」吗？')).toBeVisible()
    await page.getByRole('button', { name: '确定' }).click()

    await expect(page.getByText('删除成功')).toBeVisible()
    await expect(page.locator('.hs-pro-list')).not.toContainText('王芳')
  })

  test('shows record details in a read-only sheet', async ({ page }) => {
    await cards(page).nth(2).getByRole('button', { name: '查看' }).click()
    const sheet = page.getByRole('dialog', { name: '用户详情' })

    await expect(sheet).toContainText('李娜')
    await expect(sheet).toContainText('user3@example.com')
    await expect(sheet.getByRole('textbox')).toHaveCount(0)
    await sheet.getByRole('button', { name: '关闭' }).click()
    await expect(sheet).toBeHidden()
  })
})

// HsCrudPage builds the whole page from the schema and an API object, on every adapter.
const quickPages = [
  {
    adapter: 'element-plus',
    url: 'http://127.0.0.1:4181',
    records: (page: Page) => page.locator('.hs-pro-table tbody tr'),
    check: (row: Locator) => row.locator('.el-checkbox')
  },
  {
    adapter: 'naive',
    url: 'http://127.0.0.1:4182',
    records: (page: Page) => page.locator('.hs-pro-table tbody tr'),
    check: (row: Locator) => row.getByRole('checkbox')
  },
  {
    adapter: 'vant',
    url: 'http://127.0.0.1:4183',
    records: (page: Page) => page.locator('.hs-pro-list__item'),
    check: undefined
  }
] as const

for (const { adapter, url, records, check } of quickPages) {
  test.describe(`${adapter} one-click CRUD page`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`${url}/#page`)
      await expect(page.getByRole('heading', { name: '一键页面' })).toBeVisible()
      await expect(records(page)).toHaveCount(10)
    })

    test('renders the toolbar the API and permissions allow, accessibly', async ({ page }) => {
      for (const name of ['新增', '导出', '导入']) {
        await expect(page.getByRole('button', { name, exact: true })).toBeVisible()
      }
      await expect(page.getByRole('button', { name: '批量删除' })).toHaveCount(check ? 1 : 0)
      await expect(records(page).first().getByRole('button', { name: '编辑' })).toBeVisible()
      await expectNoHorizontalOverflow(page)
      await expectAccessible(page)
    })

    test('creates a user after fixing validation errors', async ({ page }) => {
      await page.getByRole('button', { name: '新增', exact: true }).click()
      const dialog = page.getByRole('dialog', { name: '新增用户' })
      await dialog.getByRole('button', { name: '提交' }).click()
      await expect(dialog.getByText('姓名不能为空')).toBeVisible()

      await dialog.getByRole('textbox', { name: '姓名' }).fill('Ada')
      await dialog.getByRole('textbox', { name: '邮箱' }).fill('ada@example.com')
      await dialog.getByRole('button', { name: '提交' }).click()
      await expect(page.getByText('新增成功')).toBeVisible()
      await expect(dialog).toBeHidden()
      await expect(records(page).first()).toContainText('ada@example.com')
    })

    test('edits a user and shows its details', async ({ page }) => {
      await records(page).first().getByRole('button', { name: '编辑' }).click()
      const editor = page.getByRole('dialog', { name: '编辑用户' })
      await expect(editor.getByRole('textbox', { name: '姓名' })).toHaveValue('张伟')
      await editor.getByRole('textbox', { name: '姓名' }).fill('张伟伟')
      await editor.getByRole('button', { name: '提交' }).click()
      await expect(page.getByText('修改成功')).toBeVisible()
      await expect(records(page).first()).toContainText('张伟伟')

      await records(page).nth(2).getByRole('button', { name: '查看' }).click()
      const detail = page.getByRole('dialog', { name: '用户详情' })
      await expect(detail).toContainText('user3@example.com')
      await expect(detail.getByRole('textbox')).toHaveCount(0)
    })

    test('deletes a user after confirmation', async ({ page }) => {
      await records(page).nth(1).getByRole('button', { name: '删除' }).click()
      await expect(page.getByText('确定删除用户「王芳」吗？')).toBeVisible()
      await page.getByRole('button', { name: '确定' }).click()

      await expect(page.getByText('删除成功')).toBeVisible()
      await expect(records(page).nth(1)).not.toContainText('王芳')
    })

    test('switches a user off in place after confirming', async ({ page }) => {
      const status = records(page).first().getByRole('switch', { name: '张伟 账号状态' })
      await expect(status).toHaveAttribute('aria-checked', 'true')
      // Keyboard is the gesture every library's role="switch" element answers to.
      await status.focus()
      await status.press('Space')
      await expect(page.getByText('确认要停用用户“张伟”吗？')).toBeVisible()
      await page.getByRole('button', { name: '确定' }).click()
      await expect(page.getByText('停用成功')).toBeVisible()
      await expect(status).toHaveAttribute('aria-checked', 'false')

      await page
        .getByRole('button', { name: '刷新' })
        .or(page.getByRole('button', { name: '查询' }))
        .first()
        .click()
      await expect(status).toHaveAttribute('aria-checked', 'false')
    })

    test('edits a user on a page of its own', async ({ page }) => {
      // The axe scan of a full page takes a while under a parallel run.
      test.slow()
      await page.getByRole('button', { name: '独立页' }).click()
      await records(page).first().getByRole('button', { name: '编辑' }).click()
      const form = page.getByRole('region', { name: '编辑用户' })
      await expect(form.getByRole('textbox', { name: '姓名' })).toHaveValue('张伟')
      await expectAccessible(page)

      await form.getByRole('textbox', { name: '姓名' }).fill('张伟伟')
      await form.getByRole('button', { name: '提交' }).click()
      await expect(page.getByText('修改成功')).toBeVisible()
      await expect(records(page).first()).toContainText('张伟伟')
    })

    test('imports a spreadsheet and downloads the template', async ({ page }) => {
      await page.getByRole('button', { name: '导入', exact: true }).click()
      const dialog = page.getByRole('dialog', { name: '导入数据' })
      await dialog.getByRole('button', { name: '开始导入' }).click()
      await expect(dialog.getByText('数据文件不能为空')).toBeVisible()

      const template = page.waitForEvent('download')
      await dialog.getByRole('button', { name: '下载模板' }).click()
      expect((await template).suggestedFilename()).toBe('用户导入模板.csv')

      await dialog.locator('input[type="file"]').setInputFiles({
        name: 'users.xlsx',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        buffer: Buffer.from('demo')
      })
      await expect(dialog).toContainText('users.xlsx')
      const updateExisting = dialog.getByRole('switch', { name: '更新已有数据' })
      await updateExisting.focus()
      await updateExisting.press('Space')
      await expect(updateExisting).toHaveAttribute('aria-checked', 'true')
      await dialog.getByRole('button', { name: '开始导入' }).click()
      await expect(page.getByText('已接收 users.xlsx，更新已有用户')).toBeVisible()
      await expect(dialog).toBeHidden()
    })

    if (check) {
      test('goes back a page after deleting every row of the last one', async ({ page }) => {
        const pages = page
          .locator('.hs-pro-table__pagination')
          .locator('.number, .n-pagination-item--clickable')
        const last = pages.filter({ hasText: /^\d+$/ }).last()
        const lastPage = Number(await last.textContent())
        expect(lastPage).toBeGreaterThan(1)
        await last.click()
        await expect(last).toHaveClass(/active/)
        await expect(records(page).first()).not.toContainText('user1@example.com')

        await page.locator('.hs-pro-table thead').getByRole('checkbox').first().press('Space')
        await page.getByRole('button', { name: '批量删除' }).click()
        await page.getByRole('button', { name: '确定' }).click()
        await expect(page.getByText('删除成功')).toBeVisible()
        await expect(records(page)).toHaveCount(10)
        await expect(last).toHaveText(String(lastPage - 1))
        await expect(last).toHaveClass(/active/)
      })

      test('edits a user in a drawer', async ({ page }) => {
        // The axe scan of a full page takes a while under a parallel run.
        test.slow()
        await page.getByRole('button', { name: '抽屉' }).click()
        await records(page).first().getByRole('button', { name: '编辑' }).click()
        const drawer = page.getByRole('dialog', { name: '编辑用户' })
        await expect(drawer.getByRole('textbox', { name: '姓名' })).toHaveValue('张伟')
        // Once it has slid in, the drawer sits against the right edge, within the window.
        const edges = async () => {
          const box = await drawer.boundingBox()
          return [Math.round(box!.x) >= 0, Math.round(box!.x + box!.width)]
        }
        await expect.poll(edges).toEqual([true, page.viewportSize()!.width])
        await expectAccessible(page)

        await drawer.getByRole('button', { name: '提交' }).click()
        await expect(page.getByText('修改成功')).toBeVisible()
        await expect(drawer).toBeHidden()
      })

      test('sorts on the backend from a column header', async ({ page }) => {
        const age = page.getByRole('columnheader', { name: /年龄/ })
        await expect(age).toHaveAttribute('aria-sort', 'none')
        // Element Plus starts a column ascending, Naive descending.
        await age.click()
        await expect(age).toHaveAttribute('aria-sort', /^(ascending|descending)$/)
        if ((await age.getAttribute('aria-sort')) === 'ascending') await age.click()
        await expect(age).toHaveAttribute('aria-sort', 'descending')
        // The oldest of all 25 users, not of the first page.
        await expect(records(page).first()).toContainText('46')
      })

      test('hides columns from the column settings and resets them', async ({ page }) => {
        // Includes an axe scan of the open panel, which takes a while under a parallel run.
        test.slow()
        const email = page.getByRole('columnheader', { name: '邮箱' })
        await expect(email).toHaveCount(1)
        const toggle = page.getByRole('button', { name: '列设置' })
        await toggle.click()
        await expect(toggle).toHaveAttribute('aria-expanded', 'true')
        const panel = page.getByRole('dialog', { name: '列设置' })
        await expect(panel).toBeVisible()
        await expectAccessible(page)

        await panel.getByText('邮箱', { exact: true }).click()
        await expect(email).toHaveCount(0)
        await panel.getByRole('button', { name: '重置' }).click()
        await expect(email).toHaveCount(1)
        await page.keyboard.press('Escape')
        await expect(panel).toBeHidden()
        await expect(toggle).toHaveAttribute('aria-expanded', 'false')
      })

      test('deletes the selected users in one go', async ({ page }) => {
        const removeSelected = page.getByRole('button', { name: '批量删除' })
        await expect(removeSelected).toBeDisabled()
        await check(records(page).nth(0)).click()
        await check(records(page).nth(1)).click()
        await removeSelected.click()
        await expect(page.getByText('确定删除选中的 2 条用户吗？')).toBeVisible()
        await page.getByRole('button', { name: '确定' }).click()

        await expect(page.getByText('删除成功')).toBeVisible()
        await expect(page.getByText('共 23 条')).toBeVisible()
      })
    }
  })
}

for (const { adapter, url } of crudPlaygrounds) {
  test.describe(`${adapter} department tree table`, () => {
    test('nests departments, totals them and collapses the tree', async ({ page }) => {
      await page.goto(`${url}/#dept`)
      await expect(page.getByRole('heading', { name: '部门', exact: true })).toBeVisible()
      const table = page.locator('.hs-pro-table')
      await expect(table.getByText('平台组', { exact: true })).toBeVisible()
      await expect(table).toContainText('合计')
      await expect(table).toContainText('6,180,000.00')
      await expectNoHorizontalOverflow(page)
      await expectAccessible(page)

      await page.getByRole('button', { name: '折叠全部' }).click()
      await expect(table.getByText('总部', { exact: true })).toBeVisible()
      await expect(table.getByText('平台组', { exact: true })).toBeHidden()
    })
  })
}

// The statistics page uses @hotshoe/charts; only its table twin comes from the adapter.
const statsPages = [
  {
    adapter: 'element-plus',
    url: 'http://127.0.0.1:4181',
    rows: (panel: Locator) => panel.locator('.hs-pro-table tbody tr')
  },
  {
    adapter: 'naive',
    url: 'http://127.0.0.1:4182',
    rows: (panel: Locator) => panel.locator('.hs-pro-table tbody tr')
  },
  {
    adapter: 'vant',
    url: 'http://127.0.0.1:4183',
    rows: (panel: Locator) => panel.locator('.hs-pro-list__item')
  }
] as const

for (const { adapter, url, rows } of statsPages) {
  test.describe(`${adapter} statistics page`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`${url}/#stats`)
      await expect(page.getByRole('heading', { name: '经营统计' })).toBeVisible()
      await expect(page.locator('.hs-metric')).toHaveCount(4)
    })

    const panel = (page: Page, name: string) => page.getByRole('region', { name })

    test('shows metric cards and draws every chart accessibly', async ({ page }) => {
      // Scrolls three charts into view and runs axe; a cold dev server needs the headroom.
      test.slow()
      const revenue = page.locator('.hs-metric').filter({ hasText: '销售额' })
      await expect(revenue).toContainText('¥34.8万')
      await expect(revenue).toContainText('+13.6%')
      await expect(page.getByRole('progressbar', { name: '销售额 完成率' })).toHaveAttribute(
        'aria-valuenow',
        '97'
      )
      await expect(page.locator('.hs-metric').filter({ hasText: '退款率' })).toContainText('偏高')

      for (const [name, label] of [
        ['访客趋势', '访客趋势折线图'],
        ['区域销售额', '区域销售额排行'],
        ['渠道订单占比', '渠道订单占比环形图']
      ]) {
        const chart = panel(page, name)
        await chart.scrollIntoViewIfNeeded()
        await expect(chart.locator('canvas').first()).toBeVisible()
        await expect(chart.getByRole('img', { name: label })).toBeVisible()
      }
      await expectNoHorizontalOverflow(page)
      await expectAccessible(page)
    })

    test('switches the period and reads the data as a table', async ({ page }) => {
      const trend = panel(page, '访客趋势')
      await trend.getByRole('button', { name: '表格' }).click()
      await expect(rows(trend)).toHaveCount(7)
      await expect(rows(trend).last()).toContainText('10-17')

      const longer = page.getByRole('button', { name: '近 30 天' })
      await longer.click()
      await expect(longer).toHaveAttribute('aria-pressed', 'true')
      await expect(rows(trend)).toHaveCount(30)
      await expect(page.locator('.hs-metric').first()).toContainText('较前 30 天')

      await trend.getByRole('button', { name: '图表' }).click()
      await expect(trend.locator('canvas').first()).toBeVisible()
    })

    test('downloads a chart as an image', async ({ page }) => {
      const download = page.waitForEvent('download')
      await panel(page, '访客趋势').getByRole('button', { name: '下载图片' }).click()
      expect((await download).suggestedFilename()).toBe('访客趋势.png')
    })
  })
}
