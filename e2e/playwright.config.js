const { defineConfig } = require('@playwright/test');

// E2E_NEXT=1: tests of the new front end (frontend-next), until it replaces the current one
const NEXT = Boolean(process.env.E2E_NEXT);
const PORT = Number(process.env.E2E_PORT) || (NEXT ? 4174 : 4173);

module.exports = defineConfig({
  testDir: NEXT ? 'next' : 'tests',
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
    { name: 'phone', testMatch: NEXT ? '**/*.spec.js' : 'auth.spec.js', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
  webServer: {
    command: 'node server.js',
    env: { E2E_PORT: String(PORT), FRONT_DIST: NEXT ? '../frontend-next/dist' : '' },
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
});
