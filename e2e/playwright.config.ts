import { defineConfig } from '@playwright/test';

/** Started by run.sh. The containers run in UTC and the browser in Bogotá, as in production. */
export default defineConfig({
  testDir: '.',
  outputDir: 'results',
  workers: 1, // both projects share one database and the sign-in limit
  forbidOnly: !!process.env.CI,
  timeout: 180_000, // room to wait once for the request limit
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'report' }]],
  use: {
    baseURL: 'https://app.localhost',
    ignoreHTTPSErrors: true, // Caddy signs its own certificate for localhost
    channel: 'chrome',
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
    screenshot: 'only-on-failure',
  },
  projects: [
    // Last day of each fortnight: a booking moved to the next day would land in another report
    { name: 'computador', metadata: { day: '2027-03-15' }, use: { viewport: { width: 1280, height: 800 } } },
    {
      name: 'celular',
      metadata: { day: '2027-03-31' },
      use: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true },
    },
  ],
});
