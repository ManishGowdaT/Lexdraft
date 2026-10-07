import { expect, test, type Page } from '@playwright/test';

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
    } else if (path.endsWith('/partner/client-catalog')) data = { templates: [{ id: 'trust', name: 'Trust Deed', title: 'Trust Deed', description: 'Prepare a trust deed with the legal team.', category: 'General', visibility: 'PUBLIC' }] };
    await route.fulfill({ json: { status: 'success', data } });
  });
  await page.goto('/partner/client-requests');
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
  await page.getByText('Manage Client document catalogue', { exact: true }).click();
  await expect(page.getByLabel('Client-facing document name')).toHaveAttribute('readonly', '');
  await expect(page.getByText('Published details are read-only.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Remove from Client catalogue' }).click();
  await expect(page.getByRole('button', { name: 'Confirm removal' })).toBeVisible();
  await page.getByRole('button', { name: 'Keep published' }).click();
  await expect(page.getByRole('button', { name: 'Confirm removal' })).toHaveCount(0);
});
