import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { IntakeFormField } from '../../../src/components/client-intake/IntakeFormFields';

const keys = ['house-rental', 'sale', 'gift', 'release', 'mortgage', 'trust', 'will', 'lease', 'spa'];
const loadFixture = (key: string) => JSON.parse(readFileSync(new URL(`../../fixtures/client-intake-ui/${key}.json`, import.meta.url), 'utf8')) as { templateId: string; fields: IntakeFormField[]; answers: Record<string, unknown> };
async function setup(page: Page, key: string, fields = loadFixture(key).fields) {
  const fixture = loadFixture(key);
  const state = { answers: {} as Record<string, unknown>, phone: '', revision: 1, puts: [] as any[], submits: [] as any[], corrections: [] as any[], failSave: false, failSend: false, resume: false, requestStatus: '' };
  const user = { id: 'client', name: 'Test Client', email: 'client@example.test', role: 'CLIENT', organizationId: 'org', accountStatus: 'active', emailVerifiedAt: '2026-01-01T00:00:00Z', organization: { id: 'org', name: 'Test Firm', plan: 'PRO' } };
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname, method = route.request().method();
    let data: unknown = {};
    if (path.endsWith('/auth/refresh')) data = { accessToken: 'mock-token' };
    else if (path.endsWith('/auth/me')) data = { user };
    else if (path.endsWith('/client-services')) data = { offerings: [{ id: fixture.templateId, catalogTemplateId: fixture.templateId, title: `${key} agreement`, category: 'Legal', description: 'Synthetic legal service.' }] };
    else if (path.endsWith('/client/requests')) data = { requests: state.requestStatus ? [{ id: 'request', intakeDefinitionId: 'definition', intakeRevision: state.revision, status: state.requestStatus, serviceTitle: `${key} agreement`, createdAt: '2026-10-21T07:00:00Z', fields: [], answersByField: state.answers }] : [] };
    else if (path.endsWith('/client/requests/request/intake')) data = { definitionId: 'definition', version: 1, revision: state.revision, fields, answers: state.answers, status: state.requestStatus, submissions: [{ revision: 1, answers: state.answers, createdAt: '2026-10-21T07:00:00Z' }] };
    else if (path.endsWith('/client/requests/request/intake-answers')) { state.corrections.push(route.request().postDataJSON()); state.requestStatus = 'SUBMITTED'; data = { requestId: 'request' }; }
    else if (path.endsWith('/client/intake-drafts') && method === 'GET') data = state.resume ? [{ id: 'draft', updatedAt: '2026-10-21T07:00:00Z', definition: { templateId: fixture.templateId, version: 1, template: { clientTitle: `${key} agreement` } } }] : [];
    else if (path.endsWith('/client/intake-drafts') && method === 'POST') data = { id: 'draft', revision: 1 };
    else if (path.endsWith('/client/intake-drafts/draft') && method === 'PUT') {
      const body = route.request().postDataJSON(); state.puts.push(body);
      if (state.failSave) return route.fulfill({ status: 503, json: { message: 'Draft save failed. Please retry.' } });
      state.answers = body.answers; state.phone = body.contactPhone; state.revision++;
      data = { id: 'draft', revision: state.revision };
    } else if (path.endsWith('/client/intake-drafts/draft/submit')) {
      state.submits.push(route.request().postDataJSON());
      if (state.failSend) return route.fulfill({ status: 503, json: { message: 'Could not confirm delivery. Retry the same submission.' } });
      data = { requestId: 'sent-request' };
    } else if (path.includes('/client/intake/') || path.endsWith('/client/intake-drafts/draft')) data = { definitionId: 'definition', version: 1, fields, ...(path.endsWith('/draft') ? { id: 'draft', revision: state.revision, answers: state.answers, contactPhone: state.phone } : {}) };
    await route.fulfill({ json: { status: 'success', data } });
  });
  await page.goto('/client/services', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Request this document', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Agreement sections' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save draft', exact: true })).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Review answers', exact: true })).toBeInViewport();
  return state;
}
async function chooseSection(page: Page, name: string) {
  const select = page.getByLabel('Jump to section', { exact: true });
  if ((page.viewportSize()?.width ?? 1440) < 1024) {
    const option = select.locator('option').filter({ hasText: name }).first();
    await select.selectOption(await option.getAttribute('value') || '');
  } else await page.getByRole('navigation', { name: 'Agreement sections' }).getByRole('button').filter({ hasText: name }).first().click();
}

for (const key of keys) test(`${key}: published sections, drafts and review validation retain state`, async ({ page }, info) => {
  const fixture = loadFixture(key);
  const state = await setup(page, key);
  if (key === 'trust') {
    await page.screenshot({ path: info.outputPath('intake-light.png') });
    await page.getByRole('button', { name: 'Switch to dark mode' }).click();
    await page.screenshot({ path: info.outputPath('intake-dark.png') });
    await page.getByRole('button', { name: 'Switch to light mode' }).click();
  }
  const firstInput = page.locator('fieldset input:not([type=checkbox]), fieldset textarea').first();
  if (await firstInput.count()) {
    const type = await firstInput.getAttribute('type');
    await firstInput.fill(type === 'date' ? '2026-10-21' : type === 'number' ? '42' : 'Synthetic client answer');
  }
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByText('Draft saved privately.', { exact: false })).toBeVisible();
  const saved = JSON.stringify(state.answers);
  for (const section of [...new Set(fixture.fields.filter(f => !f.condition).map(f => f.section.trim() || 'Agreement details'))]) {
    await chooseSection(page, section);
    await expect(page.getByRole('heading', { level: 3, name: section, exact: true })).toBeFocused();
  }
  await chooseSection(page, 'Contact details');
  await page.getByRole('textbox', { name: /Contact phone/ }).fill('+919876543210');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect.poll(() => state.puts.length).toBe(2);
  await expect(page.getByText('No unsaved changes', { exact: true })).toBeVisible();
  expect(JSON.stringify(state.answers)).toBe(saved);
  await page.getByRole('button', { name: 'Review answers', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Please check these fields');
  expect(state.submits).toHaveLength(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (['trust', 'gift', 'sale'].includes(key)) await page.screenshot({ path: info.outputPath(`${key}-validation.png`) });
  // Resume through the existing Services draft entry, not a replacement local store.
  state.resume = true;
  page.once('dialog', dialog => dialog.accept());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Resume draft', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Agreement sections' })).toBeVisible();
  await chooseSection(page, 'Contact details');
  await expect(page.getByRole('textbox', { name: /Contact phone/ })).toHaveValue('+919876543210');
});

test('review/send retry preserves payload and idempotency key', async ({ page }) => {
  // A genuine published single-field selection, using the original source descriptor.
  const field = loadFixture('trust').fields.find(f => !f.condition && f.type === 'text')!;
  const state = await setup(page, 'trust', [field]);
  await page.getByLabel(field.label, { exact: false }).fill('Synthetic Trust');
  await chooseSection(page, 'Contact details');
  await page.getByRole('textbox', { name: /Contact phone/ }).fill('+919876543210');
  await page.getByRole('button', { name: 'Review answers', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Review before sending' })).toBeVisible();
  state.failSend = true;
  await page.getByRole('button', { name: 'Send request', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Could not confirm delivery');
  await expect(page.getByRole('button', { name: 'Edit answers', exact: true })).toBeDisabled();
  state.failSend = false;
  await page.getByRole('button', { name: 'Retry same submission', exact: true }).click();
  await expect(page).toHaveURL(/\/client\/requests$/);
  expect(state.submits).toHaveLength(2);
  expect(state.submits[0]).toEqual(state.submits[1]);
  expect(state.answers).toEqual({ [field.id]: 'Synthetic Trust' });
});

for (const key of ['trust', 'gift', 'sale']) test(`${key}: guided people retain row identity and answers`, async ({ page }, info) => {
  const field = loadFixture(key).fields.find(f => f.type === 'repeater' && f.collection?.kind === 'object')!;
  const state = await setup(page, key, [field]);
  const add = page.getByRole('button', { name: `Add ${field.label.toLowerCase()}`, exact: true });
  const editor = page.getByRole('region', { name: /Editing entry/ });
  const name = field.children.find(f => /name/i.test(f.label) && f.type === 'text')!;
  await add.click();
  await expect(editor).toHaveCount(1);
  await editor.getByLabel(name.label, { exact: false }).fill('Synthetic person one');
  await page.getByRole('button', { name: 'Done with entry', exact: true }).click();
  await page.getByRole('button', { name: 'Close and finish later', exact: true }).click();
  await expect(editor).toHaveCount(0);
  await add.click();
  await editor.getByLabel(name.label, { exact: false }).fill('Synthetic person two');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByText('Draft saved privately.', { exact: false })).toBeVisible();
  const rows = state.answers[field.id] as Record<string, unknown>[];
  expect(rows).toHaveLength(2);
  expect(rows[0][name.id]).toBe('Synthetic person one');
  expect(rows[0]._rowId).not.toBe(rows[1]._rowId);
  await page.getByRole('button', { name: `Edit ${field.label} entry 1`, exact: true }).click();
  await expect(editor.getByLabel(name.label, { exact: false })).toHaveValue('Synthetic person one');
  await expect(page.getByRole('button', { name: 'Save draft', exact: true })).toBeInViewport();
  await page.screenshot({ path: info.outputPath(`${key}-guided.png`) });
  await page.getByRole('button', { name: 'Review answers', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Please check');
  await expect(editor).toHaveCount(1);
  await expect(editor.locator('[aria-invalid="true"]').first()).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: `Remove ${field.label} entry 2`, exact: true }).click();
  await expect(page.getByRole('button', { name: `Edit ${field.label} entry 2`, exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect.poll(() => (state.answers[field.id] as unknown[]).length).toBe(1);
  expect((state.answers[field.id] as Record<string, unknown>[])[0]._rowId).toBe(rows[0]._rowId);
});

test('save failure retains edits and accurately reports unsaved state', async ({ page }) => {
  const field = loadFixture('trust').fields.find(f => !f.condition && f.type === 'text')!;
  const state = await setup(page, 'trust', [field]);
  await page.getByLabel(field.label, { exact: false }).fill('Preserve this answer');
  state.failSave = true;
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Draft save failed');
  await expect(page.getByLabel(field.label, { exact: false })).toHaveValue('Preserve this answer');
  state.failSave = false;
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByText('Draft saved privately.', { exact: false })).toBeVisible();
  expect(state.answers[field.id]).toBe('Preserve this answer');
});

for (const key of keys) test(`${key}: complete saved answers review and submit unchanged`, async ({ page }) => {
  const fixture = loadFixture(key);
  const state = await setup(page, key);
  // Simulate a previously saved valid private draft through the existing resume endpoint.
  state.resume = true; state.answers = fixture.answers; state.phone = '+919876543210'; state.revision = 2;
  page.once('dialog', dialog => dialog.accept());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Resume draft', exact: true }).click();
  await page.getByRole('button', { name: 'Review answers', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Review before sending' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Send request', exact: true }).click();
  await expect(page).toHaveURL(/\/client\/requests$/);
  expect(state.submits).toHaveLength(1);
  expect(state.submits[0].expectedRevision).toBe(2);
  expect(state.answers).toEqual(fixture.answers);
});

test('Sale payment conditions retain hidden edits privately and omit them from submission', async ({ page }) => {
  const field = loadFixture('sale').fields.find(f => f.label === 'Payment installments')!;
  const state = await setup(page, 'sale', [field]);
  await page.getByRole('button', { name: 'Add payment installments', exact: true }).click();
  await page.getByLabel('Payment mode', { exact: false }).selectOption('cheque');
  await page.getByLabel('Instrument / transaction reference', { exact: false }).fill('KEEP-REFERENCE');
  await page.getByLabel('Amount', { exact: false }).first().fill('42');
  await page.getByLabel('Amount in words', { exact: false }).fill('Forty two');
  await page.getByLabel('Payment mode', { exact: false }).selectOption('cash');
  await expect(page.getByLabel('Instrument / transaction reference', { exact: false })).not.toBeVisible();
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByText('Draft saved privately.', { exact: false })).toBeVisible();
  expect((state.answers[field.id] as Record<string, unknown>[])[0]['sale:paymentInstallments.*.instrumentNumber']).toBe('KEEP-REFERENCE');
  await page.getByLabel('Payment mode', { exact: false }).selectOption('cheque');
  await expect(page.getByLabel('Instrument / transaction reference', { exact: false })).toHaveValue('KEEP-REFERENCE');
  await page.getByLabel('Payment mode', { exact: false }).selectOption('cash');
  await chooseSection(page, 'Contact details');
  await page.getByRole('textbox', { name: /Contact phone/ }).fill('+919876543210');
  await page.getByRole('button', { name: 'Review answers', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Review before sending' })).toBeVisible();
  await expect(page.getByText('KEEP-REFERENCE', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Send request', exact: true }).click();
  await expect(page).toHaveURL(/\/client\/requests$/);
  expect((state.answers[field.id] as Record<string, unknown>[])[0]).not.toHaveProperty('sale:paymentInstallments.*.instrumentNumber');
});

test('corrections preserve revision transport and submitted answers remain read-only', async ({ page }) => {
  const field = loadFixture('trust').fields.find(f => !f.condition && f.type === 'text')!;
  const state = await setup(page, 'trust', [field]);
  state.requestStatus = 'NEEDS_INFORMATION'; state.answers = { [field.id]: 'Original answer' }; state.revision = 3;
  await page.goto('/client/requests', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Provide information', exact: true }).click();
  await page.getByLabel(field.label, { exact: false }).fill('Corrected answer');
  await expect(page.getByRole('button', { name: 'Save draft', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Review answers', exact: true }).click();
  await page.getByRole('button', { name: 'Send correction', exact: true }).click();
  await expect.poll(() => state.corrections.length).toBe(1);
  expect(state.corrections[0]).toEqual({ expectedRevision: 3, answers: { [field.id]: 'Corrected answer' } });
  expect(state.answers[field.id]).toBe('Original answer');
  await page.getByRole('button', { name: 'View submitted answers', exact: true }).click();
  await expect(page.getByText('This submission is already with your legal team.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send correction', exact: true })).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: field.label })).toHaveCount(0);
  await page.getByText('Original answers and correction history', { exact: true }).click();
  await expect(page.getByRole('heading', { name: /Revision 1/ })).toBeVisible();
});

for (const count of [5, 10]) test(`${count} guided authors keep one editor and stable saved order`, async ({ page }, info) => {
  const field = loadFixture('trust').fields.find(f => f.label === 'Authors')!;
  const state = await setup(page, 'trust', [field]);
  const name = field.children.find(f => f.label === 'Full name')!;
  const editor = page.getByRole('region', { name: /Editing entry/ });
  for (let index = 0; index < count; index++) {
    await page.getByRole('button', { name: 'Add authors', exact: true }).click();
    await expect(editor).toHaveCount(1);
    await editor.getByLabel(name.label, { exact: false }).fill(`Person ${index + 1}`);
  }
  await expect(page.getByRole('list', { name: 'Authors entries' }).getByRole('listitem')).toHaveCount(count);
  const box = await page.getByRole('list', { name: 'Authors entries' }).boundingBox();
  const maxHeight = await page.getByRole('list', { name: 'Authors entries' }).evaluate(node => parseFloat(getComputedStyle(node).maxHeight));
  expect(box!.height).toBeLessThanOrEqual(maxHeight + 2);
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByText('Draft saved privately.', { exact: false })).toBeVisible();
  const rows = state.answers[field.id] as Record<string, string>[];
  expect(rows.map(row => row[name.id])).toEqual(Array.from({ length: count }, (_, i) => `Person ${i + 1}`));
  expect(new Set(rows.map(row => row._rowId)).size).toBe(count);
  await page.getByRole('button', { name: 'Find an unfinished entry', exact: true }).click();
  await expect(page.getByRole('heading', { name: `Editing entry 1 of ${count}`, exact: true })).toBeVisible();
  await expect(editor.locator('[aria-invalid="true"]').first()).toBeFocused();
  await expect(page.getByRole('button', { name: 'Review answers', exact: true })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath(`authors-${count}.png`) });
});

test('keyboard entry editing exposes names, required state and validation focus', async ({ page }) => {
  const field = loadFixture('trust').fields.find(f => f.label === 'Authors')!;
  await setup(page, 'trust', [field]);
  const add = page.getByRole('button', { name: 'Add authors', exact: true });
  await add.focus(); await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Editing entry 1 of 1', exact: true })).toBeFocused();
  const editor = page.getByRole('region', { name: 'Editing entry 1 of 1', exact: true });
  await page.keyboard.press('Tab');
  await expect(editor.getByRole('combobox').first()).toBeFocused();
  await expect(editor.getByRole('combobox').first()).toHaveAttribute('aria-required', 'true');
  await page.getByRole('button', { name: 'Done with entry', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(editor.locator('[aria-invalid="true"]').first()).toBeFocused();
  await page.getByRole('button', { name: 'Close and finish later', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(add).toBeFocused();
  await expect(editor).toHaveCount(0);
  const edit = page.getByRole('button', { name: 'Edit Authors entry 1', exact: true });
  await edit.focus(); await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Editing entry 1 of 1', exact: true })).toBeFocused();
});

for (const key of ['sale', 'mortgage', 'trust', 'lease']) test(`${key}: amount words update immediately and custom wording survives numeric edits`, async ({ page }) => {
  const fixture = loadFixture(key);
  const flat = (fields: IntakeFormField[]): IntakeFormField[] => fields.flatMap(field => [field, ...flat(field.children)]);
  const fields = flat(fixture.fields);
  const pairs: Record<string, [string, string]> = {
    sale: ['sale:totalSaleConsideration', 'sale:totalSaleConsiderationInWords'],
    mortgage: ['mortgage:loan.amount_numeric', 'mortgage:loan.amount_words'],
    trust: ['trust:corpus.amountNumeric', 'trust:corpus.amountWords'],
    lease: ['lease:financials.totalLeaseAmount', 'lease:financials.totalLeaseAmountWords'],
  };
  const [amountId, wordsId] = pairs[key];
  const amount = fields.find(field => field.id === amountId)!;
  const words = fields.find(field => field.id === wordsId)!;
  expect(amount).toBeTruthy(); expect(words).toBeTruthy();
  const state = await setup(page, key, [amount, words]);
  const numeric = page.getByLabel(amount.label, { exact: false });
  const written = page.getByLabel(words.label, { exact: false });
  await numeric.fill('1500');
  if (amount.section !== words.section) await chooseSection(page, words.section);
  await expect(written).toHaveValue('Rupees One Thousand Five Hundred only');
  await written.fill('Custom agreed wording');
  if (amount.section !== words.section) await chooseSection(page, amount.section);
  await numeric.fill('25000');
  if (amount.section !== words.section) await chooseSection(page, words.section);
  await expect(written).toHaveValue('Custom agreed wording');
  if (amount.section !== words.section) await chooseSection(page, amount.section);
  await numeric.fill('50a'); await numeric.press('Tab');
  await expect(numeric).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText(/Enter a valid amount/)).toBeVisible();
  await expect(numeric).toHaveValue('50a');
  await page.getByRole('button', { name: 'Review answers', exact: true }).click();
  expect(state.submits).toHaveLength(0);
});
