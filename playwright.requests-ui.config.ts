import { defineConfig, devices } from '@playwright/test';

// Frontend-only mocked verification. Never launches the backend or migrations.
export default defineConfig({
  testDir: './tests/e2e/client-ui', testMatch: 'partner-requests.spec.ts',
  workers: 1, retries: 0, reporter: 'line', timeout: 60_000,
  use: {
    baseURL: 'http://127.0.0.1:5174', screenshot: 'only-on-failure',
    launchOptions: { executablePath: process.env.REQUESTS_UI_CHROMIUM_PATH || 'C:/Users/Manish gowda/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe' },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } } },
    { name: 'tablet', use: { ...devices['Desktop Chrome'], viewport: { width: 820, height: 1180 }, hasTouch: true } },
    { name: 'mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true } },
  ],
});
