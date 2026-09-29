import { expect, test, type Page } from '@playwright/test';

const employee = {
  id: 'phase1-employee',
  name: 'Phase One Associate',
  email: 'phase1-associate@example.test',
  role: 'EMPLOYEE',
  title: 'Associate Lawyer',
  organizationId: 'phase1-firm',
  organization: { id: 'phase1-firm', name: 'Phase One Firm', plan: 'PRO', totalMembers: 1, lawyerLimit: 5 },
};

const partner = { ...employee, id: 'phase1-partner', role: 'BOSS', title: 'Senior Partner' };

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
    const data = collectionKey[key] ? { [collectionKey[key]]: [] } : {};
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
  await expect(page.getByRole('heading', { name: 'Document Generator' })).toBeVisible();
  await expect.poll(() => refreshCount).toBe(1);

  await page.getByRole('button', { name: 'Payments & Delivery' }).click();
  await expect(page).toHaveURL(/\/payments-delivery$/);
  await expect(page.getByRole('heading', { name: 'Payments & Delivery' })).toBeVisible();
  expect(refreshCount).toBe(1);

  await page.goto('/payments-delivery');
  await expect(page.getByRole('heading', { name: 'Payments & Delivery' })).toBeVisible();
  await expect.poll(() => refreshCount).toBe(2);

  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Senior Partner Authorization Required' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Settings & Team' })).toHaveCount(0);
});

test('Partner retains the Settings & Team sidebar link', async ({ page }) => {
  await installAuthenticatedApiMock(page, () => {}, partner);

  await page.goto('/document-generator');
  await expect(page.getByRole('heading', { name: 'Document Generator' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Settings & Team' })).toBeVisible();
});
