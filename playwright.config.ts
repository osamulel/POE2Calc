import { existsSync } from 'node:fs'
import { defineConfig } from '@playwright/test'

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000'
const executablePath =
  process.env.CHROMIUM_PATH ??
  (!process.env.CI && existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const built = existsSync('apps/web/.next/BUILD_ID')

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 75_000,
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL,
    actionTimeout: 12_000,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    viewport: { width: 1440, height: 900 },
    launchOptions: { executablePath },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : [
        {
          command: 'pnpm --filter @poe2/api start',
          url: 'http://127.0.0.1:3001/readyz',
          reuseExistingServer: !process.env.CI,
          timeout: 90_000,
          env: { MARKET_DISABLED: '1' },
        },
        {
          command: 'pnpm --filter @poe2/web ' + (built ? 'start' : 'dev'),
          url: baseURL,
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
          env: { NEXT_TELEMETRY_DISABLED: '1' },
        },
      ],
})
