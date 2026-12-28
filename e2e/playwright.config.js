const { defineConfig } = require('@playwright/test');

// Each project has its own server and database: the tests of one never see the data of the other
const PORT = Number(process.env.E2E_PORT) || 4173;
const PORTS = { pc: PORT, phone: PORT + 1 };
const urlOf = (project) => `http://localhost:${PORTS[project]}`;

module.exports = defineConfig({
  testDir: 'tests',
  // The two projects side by side; one worker in each, as its tests share a database
  workers: 2,
  timeout: 20_000,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    actionTimeout: 5_000,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // CHROMIUM_PATH: use an already installed browser instead of the one from `npx playwright install`
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  projects: [
    { name: 'pc', workers: 1, use: { baseURL: urlOf('pc'), viewport: { width: 1440, height: 900 } } },
    { name: 'phone', workers: 1, use: { baseURL: urlOf('phone'), viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
  webServer: Object.entries(PORTS).map(([name, port]) => ({
    name,
    command: 'node server.js',
    env: { E2E_PORT: String(port) },
    url: urlOf(name),
    reuseExistingServer: false,
  })),
});
