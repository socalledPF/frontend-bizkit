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
      await page.getByRole('checkbox', { name: '只读模式' }).check()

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

    const rows = (page: Page) => page.locator('.bk-pro-table tbody tr')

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
      await expect(page.locator('.bk-pro-table')).not.toContainText('王芳')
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

  const cards = (page: Page) => page.locator('.bk-pro-list__item')

  test('renders accessibly without horizontal overflow', async ({ page }) => {
    await expect(cards(page).first()).toContainText('正常')
    await expectNoHorizontalOverflow(page)
    await expectAccessible(page)
  })

  test('loads more cards when scrolled to the end', async ({ page }) => {
    for (const count of [20, 25]) {
      await page.mouse.wheel(0, 20_000)
      await expect(cards(page)).toHaveCount(count)
    }
    await page.mouse.wheel(0, 20_000)
    await expect(page.getByText('没有更多了')).toBeVisible()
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
    await expect(page.locator('.bk-pro-list')).not.toContainText('王芳')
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

// BizCrudPage builds the whole page from the schema and an API object, on every adapter.
const quickPages = [
  {
    adapter: 'element-plus',
    url: 'http://127.0.0.1:4181',
    records: (page: Page) => page.locator('.bk-pro-table tbody tr'),
    check: (row: Locator) => row.locator('.el-checkbox')
  },
  {
    adapter: 'naive',
    url: 'http://127.0.0.1:4182',
    records: (page: Page) => page.locator('.bk-pro-table tbody tr'),
    check: (row: Locator) => row.getByRole('checkbox')
  },
  {
    adapter: 'vant',
    url: 'http://127.0.0.1:4183',
    records: (page: Page) => page.locator('.bk-pro-list__item'),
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
