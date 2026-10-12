import { test, expect, type Page } from '@playwright/test';

const makeUser = (role: 'BOSS' | 'EMPLOYEE') => ({
  id: `test-${role.toLowerCase()}`,
  name: role === 'BOSS' ? 'Test Partner' : 'Test Associate',
  email: role === 'BOSS' ? 'partner@example.test' : 'associate@example.test',
  role,
  title: role === 'BOSS' ? 'Senior Partner' : 'Associate Lawyer',
  organization: { id: 'test-firm', name: 'Test Firm', plan: 'PRO', totalMembers: 1, lawyerLimit: 5 },
});

async function mockApi(page: Page, role: 'BOSS' | 'EMPLOYEE', initialSession = false) {
  let authenticated = initialSession;
  const user = makeUser(role);
  await page.route('**/api/**', async route => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname.endsWith('/auth/refresh')) {
      if (!authenticated) {
        await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ message: 'Not signed in' }) });
      } else {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { accessToken: 'test-access-token' } }) });
      }
      return;
    }
    if (pathname.endsWith('/auth/login')) {
      authenticated = true;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { accessToken: 'test-access-token', user } }) });
      return;
    }
    if (pathname.endsWith('/auth/logout')) {
      authenticated = false;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'success' }) });
      return;
    }
    if (pathname.endsWith('/auth/me')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'success', data: { user } }) });
      return;
    }

    const key = pathname.split('/').pop()?.split('?')[0] ?? '';
    const collectionKey: Record<string, string> = {
      users: 'users', clients: 'clients', matters: 'matters', templates: 'templates',
      documents: 'documents', tasks: 'tasks', 'activity-logs': 'logs', notifications: 'notifications',
    };
    const value = collectionKey[key] ? { [collectionKey[key]]: [] } : {};
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'success', data: value }) });
  });
}

test('landing Enter workspace actions go directly to unified sign-in', async ({ page }) => {
  await mockApi(page, 'BOSS');
  await page.goto('/');
  await page.getByRole('button', { name: /Enter workspace/ }).first().click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Sign in to LexDraft' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('login return path, nested wizard URL, browser history, refresh, and workspace routes stay in sync', async ({ page }) => {
  const partner = makeUser('BOSS');
  await mockApi(page, 'BOSS');
  await page.addInitScript(() => {
    localStorage.setItem('lexdraft_remembered_credentials', JSON.stringify({
      email: 'partner@example.test', password: 'old-stored-password', role: 'boss',
    }));
  });

  await page.goto('/document-generator/house-rental-wizard?taskId=task_201');
  await expect(page).toHaveURL(/\/login\?returnTo=%2Fdocument-generator%2Fhouse-rental-wizard%3FtaskId%3Dtask_201$/);
  await expect(page.getByRole('heading', { name: 'Sign in to LexDraft' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('lexdraft_remembered_credentials'))).toBeNull();

  await page.fill('#login-email', partner.email);
  await page.fill('#login-password', 'test-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/document-generator\/house-rental-wizard\?taskId=task_201$/);

  await page.getByRole('button', { name: 'Document Generator' }).click();
  await expect(page).toHaveURL(/\/document-generator$/);
  await page.getByRole('button', { name: /Start Guided Wizard/ }).first().click();
  await expect(page).toHaveURL(/\/document-generator\/house-rental-wizard$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/document-generator$/);
  await page.goForward();
  await expect(page).toHaveURL(/\/document-generator\/house-rental-wizard$/);
  await page.reload();
  await expect(page).toHaveURL(/\/document-generator\/house-rental-wizard$/);

  const routeChecks = [
    ['My Workbench', '/my-workbench'],
    ['Lawyer Workbench', '/lawyer-workbench'],
    ['Document Vault', '/document-vault'],
    ['Payments & Delivery', '/payments-delivery'],
    ['Workflow Kanban', '/workflow-kanban'],
    ['Template Checker', '/template-studio'],
    ['Activity Logs', '/activity-logs'],
    ['Firm Analytics', '/firm-analytics'],
    ['Settings & Team', '/settings'],
    ['Partner Dashboard', '/partner-dashboard'],
  ] as const;
  for (const [label, path] of routeChecks) {
    await page.getByRole('button', { name: label }).click();
    await expect(page).toHaveURL(new RegExp(`${path.replaceAll('/', '\\/')}$`));
  }

  await page.goto('/house-rental-wizard?taskId=task_201');
  await expect(page).toHaveURL(/\/document-generator\/house-rental-wizard\?taskId=task_201$/);
});

test('legacy role-specific login URLs use the unified form and route by the account role', async ({ page }) => {
  await mockApi(page, 'EMPLOYEE');
  await page.goto('/login/partner');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Sign in to LexDraft' })).toBeVisible();
  await page.fill('#login-email', 'associate@example.test');
  await page.fill('#login-password', 'test-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/my-workbench$/);
});

test('Partner logout clears the workspace and returns to the unified sign-in page', async ({ page }) => {
  await mockApi(page, 'BOSS', true);
  await page.goto('/partner-dashboard');
  await expect(page.getByRole('button', { name: 'User Account Menu' })).toBeVisible();
  await page.getByRole('button', { name: 'User Account Menu' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Sign in to LexDraft' })).toBeVisible();
});

test('authenticated employees cannot open partner-only routes', async ({ page }) => {
  await mockApi(page, 'EMPLOYEE', true);
  await page.addInitScript(() => {
    localStorage.setItem('lexdraft_remembered_credentials', JSON.stringify({
      email: 'associate@example.test', password: 'old-stored-password', role: 'employee',
    }));
  });
  await page.goto('/firm-analytics');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('lexdraft_remembered_credentials'))).toBeNull();
  await expect(page).toHaveURL(/\/firm-analytics$/);
  await expect(page.getByText('Access Denied')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Senior Partner Authorization Required' })).toBeVisible();
});

