import { expect, test, type Page } from '@playwright/test';

const client = { id: 'client-ux-fixture', name: 'Avery Client', email: 'avery@example.test', role: 'CLIENT', title: 'Client', organizationId: 'fixture-org', accountStatus: 'active', emailVerifiedAt: '2026-01-01T00:00:00Z', organization: { id: 'fixture-org', name: 'Fixture Firm', plan: 'PRO' } };
const request = { id: 'request-fixture', status: 'NEEDS_INFORMATION', serviceTitle: 'Trust Deed', serviceTitleSnapshot: 'Trust Deed', createdAt: '2026-10-05T07:00:00Z', fields: [{ id: 'name', label: 'Contact name', type: 'text', required: true, options: [] }], answers: {}, answersByField: {}, partnerResponse: 'Please confirm the contact details.' };
// This suite exercises the legacy contact-only offering; versioned intake has its own suite.
const service = { id: 'trust', title: 'Trust Deed', description: 'Prepare a trust deed with your legal team.', category: 'General' };

async function mockApi(page: Page) {
  const state = { submissions: [] as any[], overviewStatus: 200, overviewCalls: 0, requestsStatus: 200, failSubmission: false, failAnswers: false };
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown = {};
    if (path.endsWith('/auth/refresh')) data = { accessToken: 'client-fixture-token' };
    else if (path.endsWith('/auth/me')) data = { user: client };
    else if (path.endsWith('/client/overview')) {
      state.overviewCalls++;
      if (state.overviewStatus !== 200) return route.fulfill({ status: state.overviewStatus, contentType: 'application/json', body: JSON.stringify({ status: 'error', message: state.overviewStatus === 403 ? 'Access denied.' : 'Temporary connection failure.' }) });
      data = { requests: [request], cases: [], updatedAt: '2026-10-05T07:00:00Z' };
    }
    else if (path.endsWith('/client-services')) data = { offerings: [service] };
    else if (path.endsWith('/client/requests') && route.request().method() === 'POST') {
      state.submissions.push(route.request().postDataJSON());
      if (state.failSubmission) return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ status: 'error', message: 'Service temporarily unavailable.' }) });
      data = { request: { id: 'new-request', reference: 'LD-TEST' } };
    }
    else if (path.endsWith('/client/requests')) {
      if (state.requestsStatus !== 200) return route.fulfill({ status: state.requestsStatus, contentType: 'application/json', body: JSON.stringify({ status: 'error', message: 'Could not refresh requests.' }) });
      data = { requests: [request] };
    }
    else if (path.endsWith('/answers') && state.failAnswers) return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ status: 'error', message: 'Temporary failure.' }) });
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'success', data }) });
  });
  return state;
}

test('failed submission retains the existing form, focuses the error and retries the same key', async ({ page }) => {
  const state = await mockApi(page); state.failSubmission = true;
  await page.goto('/client/services');
  await page.getByRole('button', { name: 'Request this document' }).click();
  const phone = page.getByRole('textbox', { name: 'Phone number' });
  await expect(phone).toBeFocused();
  await phone.fill('+91 98765 43210');
  await page.getByRole('button', { name: 'Send request', exact: true }).click();
  await expect(page.getByRole('alert')).toBeFocused();
  await expect(phone).toHaveValue('+91 98765 43210');
  state.failSubmission = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Your request was sent' })).toBeVisible();
  await expect(page.locator('section[role="status"]')).toBeFocused();
  expect(state.submissions).toHaveLength(2);
  expect(state.submissions[1].idempotencyKey).toBe(state.submissions[0].idempotencyKey);
  await page.getByRole('link', { name: 'View my request' }).click();
  await expect(page).toHaveURL(/\/client\/requests$/);
});

test('invalid phone is caught before a request is sent and recovers after correction', async ({ page }) => {
  const state = await mockApi(page);
  await page.goto('/client/services');
  await page.getByRole('button', { name: 'Request this document' }).click();
  const phone = page.getByRole('textbox', { name: 'Phone number' });
  await phone.fill('123');
  await page.getByRole('button', { name: 'Send request', exact: true }).click();
  expect(state.submissions).toHaveLength(0);
  expect(await phone.evaluate((input: HTMLInputElement) => input.validationMessage)).toContain('7 to 15 digits');
  await phone.fill('+91 98765 43210');
  await page.getByRole('button', { name: 'Send request', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your request was sent' })).toBeVisible();
  expect(state.submissions).toHaveLength(1);
});

test('rapid repeated submissions send only one request', async ({ page }) => {
  const state = await mockApi(page);
  await page.goto('/client/services');
  await page.getByRole('button', { name: 'Request this document' }).click();
  await page.getByRole('textbox', { name: 'Phone number' }).fill('+91 98765 43210');
  await page.locator('form').evaluate((form: HTMLFormElement) => { form.requestSubmit(); form.requestSubmit(); });
  await expect(page.getByRole('heading', { name: 'Your request was sent' })).toBeVisible();
  expect(state.submissions).toHaveLength(1);
});

test('background refresh retains loaded data on temporary failure but clears it on denied access', async ({ page }) => {
  const state = await mockApi(page);
  await page.goto('/client');
  const heading = page.getByRole('heading', { name: 'Trust Deed', exact: true }).first();
  await expect(heading).toBeVisible();
  state.overviewStatus = 503;
  await page.getByRole('button', { name: 'Refresh updates' }).click();
  await expect(page.getByRole('alert')).toContainText('may be out of date');
  await expect(heading).toBeVisible();
  state.overviewStatus = 403;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('alert')).toContainText('Access denied');
  await expect(heading).toHaveCount(0);
  state.overviewStatus = 200;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(heading).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('additional information focuses the existing form and protects unsent mobile answers', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const state = await mockApi(page); state.failAnswers = true;
  await page.goto('/client/requests');
  await page.getByRole('button', { name: 'Provide information' }).click();
  const field = page.getByRole('textbox', { name: 'Contact name' });
  await expect(field).toBeFocused();
  await field.fill('Avery Client');
  expect(await page.evaluate(() => { const event = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(event); return event.defaultPrevented; })).toBe(true);
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(field).toHaveValue('Avery Client');
  await page.getByRole('button', { name: 'Send response' }).click();
  await expect(page.getByRole('alert')).toContainText('could not be saved');
  await expect(field).toHaveValue('Avery Client');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(field).toHaveCount(0);
});

test('a saved response is not reported as unsaved if the subsequent refresh fails', async ({ page }) => {
  const state = await mockApi(page);
  await page.goto('/client/requests');
  await page.getByRole('button', { name: 'Provide information' }).click();
  const field = page.getByRole('textbox', { name: 'Contact name' });
  await field.fill('Avery Client');
  state.requestsStatus = 503;
  await page.getByRole('button', { name: 'Send response' }).click();
  await expect(field).toHaveCount(0);
  await expect(page.getByRole('alert')).toContainText('Could not refresh requests');
  await expect(page.getByRole('alert')).not.toContainText('response could not be saved');
});
