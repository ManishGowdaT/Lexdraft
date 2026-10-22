import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const builtin = JSON.parse(readFileSync(new URL('../../../shared/clientIntake/builtin.generated.json', import.meta.url), 'utf8')).find((item: { agreement: string }) => item.agreement === 'trust');
const intake = { ...builtin, organizationId: 'org', templateId: 'tpl_trust_deed', templateVersion: '1.0', contractVersion: 1 };

async function fixture(page: Page) {
  const user = { id: 'partner', name: 'Test Partner', email: 'partner@example.test', role: 'BOSS', organizationId: 'org', organization: { id: 'org', name: 'Test Firm', plan: 'PRO' } };
  const state = { status: 200, converts: [] as any[], row: { id: 'request', status: 'SUBMITTED', serviceTitleSnapshot: 'Trust Deed', contactName: 'Test Client', contactEmail: 'client@example.test', contactPhone: '+919876543210', requesterUserId: 'client', answers: {}, createdAt: '2026-10-05T07:00:00Z' } };
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    let data: any = { users: [], clients: [], matters: [], templates: [], documents: [], tasks: [], notifications: [], logs: [], requests: [] };
    if (path.endsWith('/auth/refresh')) data = { accessToken: 'fixture-token' };
    else if (path.endsWith('/auth/me')) data = { user };
    else if (path.endsWith('/partner/client-requests')) {
      if (state.status !== 200) return route.fulfill({ status: state.status, json: { message: 'Could not refresh inbox.' } });
      data = { requests: [state.row] };
    } else if (path.endsWith('/convert')) {
      state.converts.push(route.request().postDataJSON());
      state.row.status = 'CONVERTED';
      state.status = 503;
    } else if (path.endsWith('/partner/client-catalog')) data = { templates: [{ id: 'tpl_trust_deed', name: 'Trust Deed', title: 'Trust Deed', description: 'Prepare a trust deed with the legal team.', category: 'General', visibility: 'PUBLIC' }] };
    else if (path.endsWith('/partner/client-intake/tpl_trust_deed')) data = { discovery: intake, draft: null };
    await route.fulfill({ json: { status: 'success', data } });
  });
  await page.goto('/partner/client-requests', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Trust Deed', exact: true })).toBeVisible();
  return state;
}

test('temporary refresh retains inbox; forbidden access clears requests', async ({ page }) => {
  const state = await fixture(page);
  state.status = 503;
  await page.getByRole('button', { name: 'Refresh inbox', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Trust Deed', exact: true })).toBeVisible();
  state.status = 403;
  await page.getByRole('button', { name: 'Reload inbox' }).click();
  await expect(page.getByRole('heading', { name: 'Trust Deed', exact: true })).toHaveCount(0);
});

test('acceptance validates form, prevents duplicates, and distinguishes saved action from refresh failure', async ({ page }) => {
  const state = await fixture(page);
  await page.getByRole('button', { name: 'Review Trust Deed for Test Client', exact: true }).click();
  await page.getByRole('button', { name: 'Accept and set up matter' }).click();
  await expect(page.getByLabel('Who will handle this matter?')).toBeFocused();
  await page.getByLabel('Who will handle this matter?').selectOption('PARTNER');
  await page.getByRole('button', { name: 'Confirm acceptance and create matter' }).click();
  expect(state.converts).toHaveLength(0);
  await page.getByLabel('Matter reference').fill('LD-TEST');
  await page.getByLabel('Target due date').fill('2099-12-01');
  await page.getByRole('form', { name: 'Matter setup and assignment' }).evaluate((form: HTMLFormElement) => { form.requestSubmit(); form.requestSubmit(); });
  await expect(page.getByRole('alert')).toContainText('Your action was saved');
  await expect(page.getByText('Request accepted.', { exact: false })).toBeVisible();
  expect(state.converts).toHaveLength(1);
  expect(state.converts[0].handlingMode).toBe('PARTNER');
  await expect(page.getByRole('button', { name: 'Accept and set up matter' })).toHaveCount(0);
});

test('published catalogue metadata clearly stays read-only', async ({ page }) => {
  await fixture(page);
  await page.getByRole('button', { name: 'Document catalogue & intake', exact: true }).click();
  await expect(page.getByLabel('Client-facing document name')).toHaveAttribute('readonly', '');
  await expect(page.getByText('Published details are read-only.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Remove from Client catalogue' }).click();
  await expect(page.getByRole('button', { name: 'Confirm removal' })).toBeVisible();
  await page.getByRole('button', { name: 'Keep published' }).click();
  await expect(page.getByRole('button', { name: 'Confirm removal' })).toHaveCount(0);
});

test('compact inbox searches, filters and opens an accessible responsive drawer', async ({ page }, info) => {
  await fixture(page);
  await expect(page.getByRole('button', { name: 'Document catalogue & intake', exact: true })).toBeInViewport();
  await page.getByRole('searchbox', { name: 'Search requests' }).fill('does not exist');
  await expect(page.getByRole('heading', { name: 'No matching requests' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByLabel('Filter request status').selectOption('CONVERTED');
  await expect(page.getByRole('heading', { name: 'No matching requests' })).toBeVisible();
  await page.getByLabel('Filter request status').selectOption('OPEN');
  const trigger = page.getByRole('button', { name: 'Review Trust Deed for Test Client', exact: true });
  await trigger.click();
  const drawer = page.getByRole('dialog', { name: 'Request details' });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole('heading', { name: 'Request details' })).toBeFocused();
  await expect(drawer.getByText('client@example.test', { exact: true })).toBeVisible();
  for (let index = 0; index < 14; index++) {
    await page.keyboard.press('Tab');
    expect(await drawer.evaluate(node => node.contains(document.activeElement))).toBe(true);
  }
  expect(await drawer.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('request-drawer.png') });
  await page.keyboard.press('Escape');
  await expect(drawer).not.toBeVisible();
  await expect(trigger).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Document catalogue & intake', exact: true }).click();
  await page.getByRole('button', { name: 'Client intake fields', exact: true }).click();
  await expect(page.getByLabel('Client-facing document name')).not.toBeVisible();
  await expect(page.getByRole('heading', { name: 'Build the client intake' })).toBeVisible();
  await page.getByRole('button', { name: /^Remove / }).first().click();
  await page.getByRole('button', { name: 'Review collection authorization', exact: true }).click();
  await page.getByRole('button', { name: 'Authorize selected review fields', exact: true }).click();
  await expect(page.getByText('Unsaved changes', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Listing details', exact: true }).click();
  await expect(page.getByLabel('Client-facing document name')).toHaveValue('Trust Deed');
  await page.getByRole('button', { name: /^Request inbox/ }).click();
  await page.getByRole('button', { name: 'Document catalogue & intake', exact: true }).click();
  await page.getByRole('button', { name: 'Client intake fields', exact: true }).click();
  await expect(page.getByText('Unsaved changes', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save draft', exact: true })).toBeEnabled();
  if (info.project.name !== 'desktop') {
    await page.getByRole('button', { name: /^Selected \(/ }).click();
    await expect(page.getByRole('heading', { name: /^Selected fields/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: /^Excluded fields/ })).not.toBeVisible();
    await page.getByRole('button', { name: /^Excluded \(/ }).click();
    await expect(page.getByLabel('Search agreement fields')).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('catalogue.png') });
});

test('information and decline forms retain responses when cancelled and reopened', async ({ page }) => {
  await fixture(page);
  await page.getByRole('button', { name: 'Review Trust Deed for Test Client', exact: true }).click();
  await page.getByRole('button', { name: 'Request information', exact: true }).click();
  await expect(page.getByLabel('Information needed', { exact: true })).toBeFocused();
  await page.getByLabel('Information needed', { exact: true }).fill('Please confirm the property address.');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Request information', exact: true }).click();
  await expect(page.getByLabel('Information needed', { exact: true })).toHaveValue('Please confirm the property address.');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Decline request', exact: true }).click();
  await expect(page.getByLabel('Reason', { exact: true })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Confirm decline', exact: true })).toBeVisible();
});
