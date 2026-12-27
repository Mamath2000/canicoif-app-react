const { defineConfig } = require('@playwright/test');

const PORT = Number(process.env.E2E_PORT) || 4173;

module.exports = defineConfig({
  testDir: 'tests',
  // One server and one database for all tests
  workers: 1,
  timeout: 20_000,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    actionTimeout: 5_000,
    baseURL: `http://localhost:${PORT}`,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // CHROMIUM_PATH: use an already installed browser instead of the one from `npx playwright install`
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  projects: [
    { name: 'pc', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'phone', testMatch: 'auth.spec.js', use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
  ],
  webServer: {
    command: 'node server.js',
    env: { E2E_PORT: String(PORT) },
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
});
