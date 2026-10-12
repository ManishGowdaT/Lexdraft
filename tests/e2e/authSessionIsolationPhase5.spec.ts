import { expect, test, type Page } from '@playwright/test';

type TestRole = 'client' | 'boss';

const userFor = (role: TestRole) => ({
  id: `phase5-${role}`,
  name: role === 'client' ? 'Phase Five Client' : 'Phase Five Partner',
  email: `${role}@example.test`,
  role,
  title: role === 'client' ? 'Client' : 'Senior Partner',
  organizationId: 'phase5-firm',
  organization: { id: 'phase5-firm', name: 'Phase Five Firm', plan: 'PRO', totalMembers: 1, lawyerLimit: 5 },
});

async function installSessionApi(page: Page, role: TestRole, initiallyAuthenticated: boolean) {
  let authenticated = initiallyAuthenticated;
  let expireOneProtectedRequest = initiallyAuthenticated;
  const refreshBoundaries: string[] = [];
  const logoutBoundaries: string[] = [];
  const loginBoundaries: string[] = [];

  await page.route('**/api/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const boundary = request.headers()['x-lexdraft-session-boundary'] ?? '';

    if (url.pathname.endsWith('/auth/refresh')) {
      refreshBoundaries.push(boundary);
      await route.fulfill(authenticated
        ? { status: 200, contentType: 'application/json', body: JSON.stringify({ data: { accessToken: `phase5-${role}-refreshed` } }) }
        : { status: 401, contentType: 'application/json', body: JSON.stringify({ message: 'Not signed in' }) });
      return;
    }
    if (url.pathname.endsWith('/auth/login')) {
      loginBoundaries.push(boundary);
      authenticated = true;
      expireOneProtectedRequest = true;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { accessToken: `phase5-${role}-access`, user: userFor(role) } }) });
      return;
    }
    if (url.pathname.endsWith('/auth/logout')) {
      logoutBoundaries.push(boundary);
      authenticated = false;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'success' }) });
      return;
    }
    if (url.pathname.endsWith('/auth/me')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { user: userFor(role) } }) });
      return;
    }

    if (expireOneProtectedRequest) {
      expireOneProtectedRequest = false;
      await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ message: 'Access token expired' }) });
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
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'success', data }) });
  });

  return { refreshBoundaries, logoutBoundaries, loginBoundaries };
}

async function signIn(page: Page, path: string, email: string) {
  await page.goto(path);
  await expect(page).toHaveURL(/\/login\?returnTo=/);
  await page.fill('#login-email', email);
  await page.fill('#login-password', 'phase-five-test-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

test('Client and Partner tabs stay signed in independently through login, refresh, and logout', async ({ browser }) => {
  const context = await browser.newContext();
  const clientPage = await context.newPage();
  const partnerPage = await context.newPage();
  const clientApi = await installSessionApi(clientPage, 'client', true);
  const partnerApi = await installSessionApi(partnerPage, 'boss', false);

  try {
    await clientPage.goto('/client');
    await expect(clientPage.getByRole('heading', { name: 'Welcome back, Phase' })).toBeVisible();

    await signIn(partnerPage, '/partner-dashboard', 'boss@example.test');
    await expect(partnerPage).toHaveURL(/\/partner-dashboard$/);
    await expect(partnerPage.getByRole('button', { name: 'User Account Menu' })).toBeVisible();
    await expect(clientPage.getByRole('heading', { name: 'Welcome back, Phase' })).toBeVisible();
    expect(partnerApi.loginBoundaries).toEqual(['auto']);
    expect(clientApi.refreshBoundaries.filter(boundary => boundary === 'client').length).toBeGreaterThanOrEqual(2);
    expect(partnerApi.refreshBoundaries.filter(boundary => boundary === 'staff').length).toBeGreaterThanOrEqual(2);

    await partnerPage.getByRole('button', { name: 'User Account Menu' }).click();
    await partnerPage.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(partnerPage).toHaveURL(/\/login$/);
    await expect.poll(() => partnerApi.logoutBoundaries).toEqual(['staff']);
    await expect(clientPage.getByRole('heading', { name: 'Welcome back, Phase' })).toBeVisible();
    expect(clientApi.logoutBoundaries).toEqual([]);
  } finally {
    await context.close();
  }
});

test('logout in one staff tab invalidates another staff tab in the same boundary', async ({ browser }) => {
  const context = await browser.newContext();
  const firstStaffTab = await context.newPage();
  const secondStaffTab = await context.newPage();
  const firstApi = await installSessionApi(firstStaffTab, 'boss', true);
  const secondApi = await installSessionApi(secondStaffTab, 'boss', true);

  try {
    await Promise.all([
      firstStaffTab.goto('/partner-dashboard'),
      secondStaffTab.goto('/partner-dashboard'),
    ]);
    await expect(firstStaffTab.getByRole('button', { name: 'User Account Menu' })).toBeVisible();
    await expect(secondStaffTab.getByRole('button', { name: 'User Account Menu' })).toBeVisible();

    await secondStaffTab.getByRole('button', { name: 'User Account Menu' }).click();
    await secondStaffTab.getByRole('button', { name: 'Sign out', exact: true }).click();

    await expect(secondStaffTab).toHaveURL(/\/login$/);
    await expect.poll(() => secondApi.logoutBoundaries).toEqual(['staff']);
    await expect(firstStaffTab).toHaveURL(/\/login\?returnTo=/);
    expect(firstApi.logoutBoundaries).toEqual([]);
  } finally {
    await context.close();
  }
});
