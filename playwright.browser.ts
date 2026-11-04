// Use Playwright-managed Chromium on every platform. An explicit custom binary
// remains available for controlled environments that cannot install browsers.
export const browserLaunchOptions = {
  executablePath: process.env.REQUESTS_UI_CHROMIUM_PATH || undefined,
};
