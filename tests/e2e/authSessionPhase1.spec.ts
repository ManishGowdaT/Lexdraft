import { expect, test, type Page } from '@playwright/test';

const employee = {
  id: 'phase1-employee',
  name: 'Phase One Associate',
  email: 'phase1-associate@example.test',
  role: 'employee',
  title: 'Associate Lawyer',
  organizationId: 'phase1-firm',
  organization: { id: 'phase1-firm', name: 'Phase One Firm', plan: 'PRO', totalMembers: 1, lawyerLimit: 5 },
};

const partner = { ...employee, id: 'phase1-partner', role: 'boss', title: 'Senior Partner' };

async function installAuthenticatedApiMock(page: Page, onRefresh: () => void, user = employee) {
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/auth/refresh')) {
      onRefresh();
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'success', data: { accessToken: 'phase1-test-token' } }),
      });
      return;
    }
    if (url.pathname.endsWith('/auth/me')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'success', data: { user } }),
      });
      return;
    }

    const key = url.pathname.split('/').filter(Boolean).at(-1) ?? '';
    const collectionKey: Record<string, string> = {
      users: 'users', clients: 'clients', matters: 'matters', templates: 'templates',
      documents: 'documents', tasks: 'tasks', 'activity-logs': 'logs', notifications: 'notifications',
    };
    const data = url.pathname.endsWith('/client/overview')
      ? { requests: [], matters: [], documents: [], cases: [], updatedAt: new Date().toISOString() }
      : collectionKey[key] ? { [collectionKey[key]]: [] } : {};
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ status: 'success', data }),
    });
  });
}

test('session initialization runs once per app mount without repeating on route navigation', async ({ page }) => {
  let refreshCount = 0;
  await installAuthenticatedApiMock(page, () => { refreshCount += 1; });

  await page.goto('/document-generator');
  await expect(page.getByRole('heading', { name: 'Create a document draft' })).toBeVisible();
  await expect.poll(() => refreshCount).toBe(1);

  await page.getByRole('button', { name: 'Payments & Delivery' }).click();
  await expect(page).toHaveURL(/\/payments-delivery$/);
  await expect(page.getByRole('heading', { name: 'Your Partner manages payments and delivery' })).toBeVisible();
  expect(refreshCount).toBe(1);

  await page.goto('/payments-delivery');
  await expect(page.getByRole('heading', { name: 'Your Partner manages payments and delivery' })).toBeVisible();
  await expect.poll(() => refreshCount).toBe(2);
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Senior Partner Authorization Required' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Settings & Team' })).toHaveCount(0);
});

test('Partner retains the Settings & Team sidebar link', async ({ page }) => {
  await installAuthenticatedApiMock(page, () => {}, partner);

  await page.goto('/document-generator');
  await expect(page).toHaveURL(/\/document-generator$/);
  await expect(page.getByRole('button', { name: 'Settings & Team' })).toBeVisible();
});

test('CLIENT gets an isolated Client shell without loading staff data', async ({ page }) => {
  const requests: string[] = [];
  const client = { ...employee, id: 'phase1-client', email: 'client@example.test', role: 'client' };
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    requests.push(url.pathname);
    if (url.pathname.endsWith('/auth/forgot-password')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'success', message: 'If an account exists with this email, a password reset link has been sent.' }) });
      return;
    }
    if (url.pathname.endsWith('/auth/refresh')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { accessToken: 'client-phase1-token' } }) });
      return;
    }
    if (url.pathname.endsWith('/auth/me')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { user: client } }) });
      return;
    }
    if (url.pathname.endsWith('/client/overview')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { requests: [], matters: [], documents: [], cases: [], updatedAt: new Date().toISOString() } }) });
      return;
    }
    await route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ message: 'Access denied' }) });
  });

  await page.goto('/document-vault/secret-document');
  await expect(page).toHaveURL(/\/client$/);
  await expect(page.getByRole('heading', { name: 'Welcome, Phase' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Client navigation' }).getByRole('link', { name: 'Overview' })).toBeVisible();
  expect(requests.filter(path => !path.endsWith('/auth/refresh') && !path.endsWith('/auth/me') && !path.endsWith('/client/overview'))).toEqual([]);

  await page.goto('/client/account');
  await expect(page.getByRole('heading', { name: 'Account' })).toBeVisible();
  await expect(page.getByText('client@example.test')).toBeVisible();
  await page.getByRole('button', { name: 'Send password reset link' }).click();
  await expect(page.getByRole('status')).toContainText('If an account exists');
  expect(requests).toContain('/api/auth/forgot-password');

  await page.goto('/settings');
  await expect(page).toHaveURL(/\/client$/);
  expect(requests.filter(path => !path.endsWith('/auth/refresh') && !path.endsWith('/auth/me') && !path.endsWith('/auth/forgot-password') && !path.endsWith('/client/overview'))).toEqual([]);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/client/help');
  await expect(page.getByRole('heading', { name: 'Help' })).toBeVisible();
  await page.getByRole('button', { name: 'Open client navigation' }).click();
  await expect(page.getByRole('navigation', { name: 'Client navigation' }).getByRole('link', { name: 'Account' })).toBeVisible();
});

test('unauthenticated Client deep links use unified sign-in and return after auth', async ({ page }) => {
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/auth/refresh')) {
      await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ message: 'Not signed in' }) });
      return;
    }
    if (url.pathname.endsWith('/auth/login')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { accessToken: 'client-token', user: { ...employee, role: 'client' } } }) });
      return;
    }
    if (url.pathname.endsWith('/auth/forgot-password')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'success', message: 'If an account exists with this email, a password reset link has been sent.' }) });
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'success', data: {} }) });
  });
  await page.goto('/client/account');
  await expect(page).toHaveURL(/\/login\?returnTo=%2Fclient%2Faccount$/);
  await page.fill('#login-email', 'client@example.test');
  await page.fill('#login-password', 'correct horse battery staple');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/client\/account$/);
  await expect(page.getByRole('heading', { name: 'Account' })).toBeVisible();
});

test('Client logout returns to the same unified sign-in page', async ({ page }) => {
  const client = { ...employee, id: 'phase1-client-logout', email: 'client@example.test', role: 'client' };
  let logoutCount = 0;
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/auth/refresh')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { accessToken: 'client-phase1-token' } }) });
      return;
    }
    if (url.pathname.endsWith('/auth/me')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { user: client } }) });
      return;
    }
    if (url.pathname.endsWith('/auth/logout')) {
      logoutCount += 1;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'success' }) });
      return;
    }
    const data = url.pathname.endsWith('/client/overview') ? { requests: [], matters: [], documents: [], cases: [], updatedAt: new Date().toISOString() } : {};
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'success', data }) });
  });

  await page.goto('/client');
  await expect(page.getByRole('heading', { name: 'Welcome, Phase' })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Sign in to LexDraft' })).toBeVisible();
  expect(logoutCount).toBe(1);
});
