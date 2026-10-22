import { test, expect } from '@playwright/test';

const agreements = [
  ['house-rental', 'tpl_house_rental'], ['agreement-of-sale', 'tpl_agreement_of_sale'],
  ['gift-deed', 'tpl_gift_deed'], ['release-deed', 'tpl_release_deed'],
  ['mortgage-deed', 'tpl_simple_mortgage_deed'], ['trust-deed', 'tpl_trust_deed'],
  ['will', 'tpl_will'], ['lease-agreement', 'tpl_lease_agreement'],
  ['special-power-of-attorney', 'tpl_spa'],
];
for (const role of ['BOSS', 'EMPLOYEE']) for (const [agreement, id] of agreements) test(`${role}: ${agreement} wizard renders with validation controls`, async ({ page }) => {
  const errors: string[] = [], writes: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const user = { id: 'staff', name: 'Synthetic Staff', role, email: 'staff@example.test', organizationId: 'org', organization: { id: 'org', name: 'Synthetic Firm', plan: 'PRO' } };
  const template = { id, name: agreement, status: 'active', processingStatus: 'active', version: '1.0', documentType: agreement === 'special-power-of-attorney' ? 'special_power_of_attorney' : agreement, variables: [], extractedVariables: [], contentTemplate: '<p>Synthetic template</p>', wizardSteps: {}, category: 'General' };
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (!['GET', 'HEAD'].includes(route.request().method()) && !path.endsWith('/auth/refresh')) writes.push(path);
    let data: any = { users: [], clients: [], matters: [], templates: [template], documents: [], tasks: [], notifications: [], logs: [], organization: user.organization };
    if (path.endsWith('/auth/refresh')) data = { accessToken: 'mock' };
    else if (path.endsWith('/auth/me')) data = { user };
    else if (path === `/api/templates/${id}`) data = { template };
    await route.fulfill({ json: { status: 'success', data } });
  });
  await page.goto(`/document-generator/${agreement}-wizard`, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('iframe').first()).toBeAttached();
  if ((page.viewportSize()?.width ?? 0) >= 1024) await expect(page.locator('iframe:visible').first()).toBeVisible();
  else {
    const form = page.getByRole('button', { name: 'Form', exact: true }).first();
    if (await form.isVisible()) await form.click();
  }
  await expect(page.locator('input[type=date]').first()).toBeAttached();
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(writes).toEqual([]);
  if (agreement === 'trust-deed') {
    await page.getByRole('button', { name: /Authors/ }).first().click();
    const name = page.getByLabel('Full name', { exact: false }).first();
    await name.fill('John123'); await name.press('Tab');
    await expect(page.getByText(/numbers are not allowed/).first()).toBeVisible();
    await name.fill('ಮಂಜುನಾಥ್ ಗೌಡ'); await name.press('Tab');
    await expect(name).toHaveValue('ಮಂಜುನಾಥ್ ಗೌಡ');
    await page.getByRole('button', { name: /Corpus.*Trust Setup/i }).first().click();
    const amount = page.getByLabel('Corpus amount (numeric)', { exact: false });
    await amount.fill('50a'); await amount.press('Tab');
    await expect(amount).toHaveValue('50a');
    await expect(page.getByText(/Enter a valid number|Enter a valid amount/).first()).toBeVisible();
  }
});
