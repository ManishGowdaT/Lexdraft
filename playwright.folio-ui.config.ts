import { defineConfig, devices } from '@playwright/test';
// Frontend fixtures only. No backend or migration process is started.
export default defineConfig({
  testDir: './tests/e2e/client-ui', testMatch: ['workspace.spec.ts', 'folio.spec.ts'],
  workers: 1, retries: 0, timeout: 45000, reporter: 'line', outputDir: 'test-results/folio',
  use: { baseURL: 'http://127.0.0.1:5174', screenshot: 'only-on-failure', launchOptions: { executablePath: process.env.REQUESTS_UI_CHROMIUM_PATH || 'C:/Users/Manish gowda/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe' } },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } } },
    { name: 'tablet', use: { ...devices['Desktop Chrome'], viewport: { width: 820, height: 1180 } } },
    { name: 'mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true } },
  ],
});
