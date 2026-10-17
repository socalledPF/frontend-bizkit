import { defineConfig, devices } from '@playwright/test'

const localChrome = process.platform === 'darwin' ? { channel: 'chrome' as const } : {}

/** Long-running checks for display screens; `SOAK_MINUTES` sets the duration (default 30). */
export default defineConfig({
  testDir: './tests/soak',
  testMatch: '**/*.soak.spec.ts',
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    ...localChrome,
    viewport: { width: 1920, height: 1080 }
  },
  webServer: {
    command:
      'node_modules/.bin/vite apps/playground-screen --host 127.0.0.1 --port 4184 --strictPort',
    url: 'http://127.0.0.1:4184',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000
  }
})
