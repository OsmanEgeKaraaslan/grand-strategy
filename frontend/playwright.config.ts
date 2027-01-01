import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:5174'

export default defineConfig({
  testDir: './tests',
  forbidOnly: !!process.env.CI,
  use: { baseURL, channel: process.env.PLAYWRIGHT_CHANNEL },
  globalSetup: './tests/start-server.ts',
})
