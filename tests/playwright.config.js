import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: '.',
  workers: 1,
  timeout: 45000,
  use: { baseURL: 'http://127.0.0.1:5174', reducedMotion: 'reduce', screenshot: 'only-on-failure' },
  projects: [
    {
      name: 'desktop',
      testIgnore: /phone3d/,
      use: { browserName: 'chromium', channel: 'chrome', viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'phone',
      testIgnore: /phone3d/,
      use: { browserName: 'webkit', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
    {
      // The lit book on a phone. Playwright's WebKit on Windows flattens 3D transforms, so Chrome drives it.
      name: 'phone-3d',
      testMatch: /phone3d/,
      use: { browserName: 'chromium', channel: 'chrome', viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
    },
  ],
  webServer: {
    command: 'python -m http.server 5174 --bind 127.0.0.1 --directory ..',
    url: 'http://127.0.0.1:5174',
    reuseExistingServer: true,
  },
})
