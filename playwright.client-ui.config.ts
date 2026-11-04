import { browserLaunchOptions } from './playwright.browser';
import { defineConfig } from '@playwright/test';

// Frontend-only browser verification. All API traffic is fulfilled by fixtures;
// this config never starts the backend or connects to a database.
export default defineConfig({
  testDir: './tests/e2e/client-ui',
  workers: 1,
  reporter: 'line',
  use: { baseURL: 'http://127.0.0.1:5180', browserName: 'chromium', launchOptions: browserLaunchOptions },
  webServer: { command: 'npm run dev -- --host 127.0.0.1 --port 5180 --strictPort', url: 'http://127.0.0.1:5180', reuseExistingServer: false, timeout: 60000 },
});
