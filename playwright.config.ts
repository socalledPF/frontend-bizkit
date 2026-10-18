import { defineConfig, devices } from '@playwright/test'

const localChrome = process.platform === 'darwin' ? { channel: 'chrome' as const } : {}
const playgrounds = [
  ['element-plus', 4181],
  ['naive', 4182],
  ['vant', 4183],
  ['screen', 4184]
] as const

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['html', { open: 'never' }], ['github']] : 'list',
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  webServer: [
    ...playgrounds.map(([name, port]) => ({
      command: `node_modules/.bin/vite apps/playground-${name} --host 127.0.0.1 --port ${port} --strictPort`,
      url: `http://127.0.0.1:${port}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000
    })),
    // The example project, with its mock RuoYi backend running inside the dev server.
    {
      command:
        'node_modules/.bin/vite examples/store-ops --host 127.0.0.1 --port 4185 --strictPort',
      url: 'http://127.0.0.1:4185/login',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000
    }
  ],
  projects: [
    {
      name: 'chromium-desktop',
      use: { ...devices['Desktop Chrome'], ...localChrome, viewport: { width: 1440, height: 900 } }
    },
    {
      name: 'chromium-mobile',
      use: { ...devices['Pixel 5'], ...localChrome, viewport: { width: 390, height: 844 } }
    },
    {
      name: 'firefox-desktop',
      use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 900 } }
    },
    {
      name: 'webkit-mobile',
      use: { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }
    }
  ]
})
