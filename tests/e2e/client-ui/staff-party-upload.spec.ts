import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { staffPartyMetadata } from '../../../shared/documentAutofill/staffPartyMetadata';
import { getPartyRegistration } from '../../../shared/documentAutofill/registry';
import { flattenFields } from '../../../shared/clientIntake/selection';
import type { AgreementKey, IntakeDiscovery } from '../../../shared/clientIntake/types';

const definitions = JSON.parse(readFileSync(new URL('../../../shared/clientIntake/builtin.generated.json', import.meta.url), 'utf8'));
test.setTimeout(60000);
const cases: Array<[AgreementKey, string, string, RegExp | null]> = [
  ['house-rental', 'tpl_house_rental', 'house-rental', /^Parties$/i],
  ['sale', 'tpl_agreement_of_sale', 'agreement-of-sale', null],
  ['gift', 'tpl_gift_deed', 'gift-deed', null],
  ['release', 'tpl_release_deed', 'release-deed', null],
  ['mortgage', 'tpl_simple_mortgage_deed', 'mortgage-deed', /Mortgagor/i],
  ['trust', 'tpl_trust_deed', 'trust-deed', /Authors/i],
  ['will', 'tpl_will', 'will', /Testator/i],
  ['lease', 'tpl_lease_agreement', 'lease-agreement', /Lessor/i],
  ['spa', 'tpl_spa', 'special-power-of-attorney', /Principal/i],
];

async function setup(page: Page, entry: typeof cases[number], role: 'BOSS' | 'EMPLOYEE' = 'BOSS') {
  const [agreement, templateId, path] = entry;
  const original: IntakeDiscovery = { ...definitions.find((definition: any) => definition.agreement === agreement),
    contractVersion: 1, organizationId: 'org', templateId, templateVersion: '1.0' };
  const discovery = staffPartyMetadata(original);
  const calls: Array<{ scope: string; instance: string }> = [];
  const ocrResults = new Map<string, unknown>();
  const user = { id: 'staff', name: 'Synthetic Staff', email: 'staff@example.test', role, organizationId: 'org',
    templateAccessMode: 'ALL', templateCategoryKeys: [],
    organization: { id: 'org', name: 'Synthetic Firm', plan: 'PRO' } };
  const template = { id: templateId, name: agreement, category: 'General', status: 'active', processingStatus: 'active', version: '1.0',
    documentType: agreement === 'spa' ? 'special_power_of_attorney' : agreement, variables: [], contentTemplate: '<p>Fixture</p>' };
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.fulfill({ status: 200, body: '' }));
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url()).pathname;
    let data: any = { users: [], clients: [], matters: [], templates: [template], documents: [], tasks: [], logs: [], notifications: [] };
    if (role === 'EMPLOYEE') data.tasks = [{ id: 'assigned-task', templateId, assigneeId: 'staff', status: 'in_progress', documentId: null, clientId: 'client', matterId: 'matter' }];
    if (url.endsWith('/auth/refresh')) data = { accessToken: 'fixture' };
    else if (url.endsWith('/auth/me')) data = { user };
    else if (url.endsWith('/auth/me/template-access')) data = { templateAccessMode: 'ALL', templateCategoryKeys: [], templateAccessRevision: 1 };
    else if (url.endsWith('/party-autofill')) data = { discovery: original };
    else if (url.includes('/partner/client-intake/')) data = { discovery: original, draft: null };
    else if (/\/api\/ocr-jobs\/[^/]+$/.test(url)) {
      const jobId = url.split('/').at(-1)!;
      data = { jobId, state: 'completed', result: ocrResults.get(jobId) };
    }
    else if (url.endsWith('/document-extractions')) {
      const scope = route.request().headers()['x-intake-party-scope'];
      const instance = route.request().headers()['x-intake-party-instance'];
      calls.push({ scope, instance });
      const registration = getPartyRegistration(agreement)!.scopes.find(item => item.id === scope)!;
      const field = flattenFields(discovery.fields).find(item => item.mapping.statePath.startsWith(`${registration.statePath}.`) && /\.(name|fullName)$/.test(item.mapping.statePath))!;
      const result = { matchedCount: 1, suggestions: [{ fieldId: field.id, label: field.label, value: 'Uploaded Person', path: [field.id],
        sourceExcerpt: 'Name: Uploaded Person', partyTarget: { scopeId: scope, instanceId: instance }, confidence: 0.92 }] };
      const jobId = route.request().headers()['x-ocr-job-id'];
      ocrResults.set(jobId, result);
      await route.fulfill({ status: 202, json: { status: 'success', data: { jobId, state: 'queued' } } });
      return;
    } else if (url === `/api/templates/${templateId}`) data = { template };
    await route.fulfill({ json: { status: 'success', data } });
  });
  await page.goto(`/document-generator/${path}-wizard${role === 'EMPLOYEE' ? '?taskId=assigned-task' : ''}`, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('iframe').first()).toBeAttached();
  return calls;
}

for (const entry of cases) test(`${entry[0]} exposes inline party uploads`, async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await setup(page, entry);
  if (entry[3]) {
    for (const date of await page.locator('input[type="date"]').all()) if (await date.isVisible()) await date.fill('2026-10-26');
    for (const place of await page.getByRole('textbox', { name: /place of execution|execution place/i }).all()) if (await place.isVisible()) await place.fill('Bengaluru');
    await page.getByRole('button', { name: entry[3] }).first().click();
  }
  const upload = page.getByRole('button', { name: /^Upload — Fill/ }).first();
  await expect(upload).toBeEnabled();
  await upload.locator('..').getByRole('button', { name: /^Fill manually —/ }).click();
  expect(await page.evaluate(() => document.activeElement?.matches('input, select, textarea'))).toBe(true);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('House Rental retains string inputs and stable upload targets after removing a party', async ({ page }) => {
  const calls = await setup(page, cases[0]);
  await page.getByRole('button', { name: 'Parties', exact: true }).click();
  const read = async (label: string) => {
    await page.getByRole('button', { name: `Upload — Fill ${label} from a document`, exact: true }).click();
    await page.getByLabel('Choose a file').setInputFiles({ name: 'person.txt', mimeType: 'text/plain', buffer: Buffer.from('Name: Uploaded Person') });
    await page.getByRole('button', { name: 'Read document', exact: true }).click();
    await expect(page.getByLabel(/^Suggested value for/)).toHaveValue('Uploaded Person');
  };
  await read('Landlord 1');
  await page.getByRole('button', { name: 'Apply 1 answer', exact: true }).click();
  await expect(page.getByPlaceholder('Enter full legal name').first()).toHaveValue('Uploaded Person');
  await page.getByRole('button', { name: /Add another landlord/ }).click();
  await read('Landlord 2');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Remove landlord 1', exact: true }).click();
  await read('Landlord 1');
  expect(calls[1].instance).toBe(calls[2].instance);
  expect(calls[0].instance).not.toBe(calls[1].instance);
  await page.getByRole('button', { name: 'Apply 1 answer', exact: true }).click();
  await expect(page.getByPlaceholder('Enter full legal name').first()).toHaveValue('Uploaded Person');
  await expect(page.getByPlaceholder('Enter full legal name').nth(1)).toHaveValue('');
});

test('assigned lawyer can use the Releasee upload without a published intake', async ({ page }) => {
  const calls = await setup(page, cases.find(entry => entry[0] === 'release')!, 'EMPLOYEE');
  const upload = page.getByRole('button', { name: 'Upload — Fill Releasee 1 from a document', exact: true });
  await expect(upload).toBeEnabled();
  await upload.click();
  await expect(page.getByRole('button', { name: 'Browse files', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Read document', exact: true })).toBeDisabled();
  await page.getByLabel('Choose a file').setInputFiles({ name: 'person.txt', mimeType: 'text/plain', buffer: Buffer.from('Name: Uploaded Person') });
  await page.getByRole('button', { name: 'Read document', exact: true }).click();
  await page.getByRole('button', { name: 'Apply 1 answer', exact: true }).click();
  await expect(page.locator('input[data-input-path="releasees.0.name"]')).toHaveValue('Uploaded Person');
  expect(calls[0].scope).toBe('releasees');
});

test('upload validates files and allows recovery without submitting', async ({ page }) => {
  await setup(page, cases.find(entry => entry[0] === 'gift')!);
  await page.getByRole('button', { name: /^Upload — Fill Donor 1/ }).click();
  const input = page.getByLabel('Choose a file');
  await input.setInputFiles({ name: 'unsupported.doc', mimeType: 'application/msword', buffer: Buffer.from('test') });
  await expect(page.getByRole('alert')).toContainText('DOC and DOCM');
  await expect(page.getByRole('button', { name: 'Read document' })).toBeDisabled();
  await input.setInputFiles({ name: 'large.txt', mimeType: 'text/plain', buffer: Buffer.alloc(12 * 1024 * 1024 + 1) });
  await expect(page.getByRole('alert')).toContainText('larger than 12 MB');
  await input.setInputFiles({ name: 'person.txt', mimeType: 'text/plain', buffer: Buffer.from('Name: Uploaded Person') });
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Read document' })).toBeEnabled();
});

test('suggestions can be edited and existing answers require explicit replacement confirmation', async ({ page }) => {
  await setup(page, cases.find(entry => entry[0] === 'release')!);
  const currentAnswer = page.locator('input[data-input-path="releasees.0.name"]');
  await currentAnswer.fill('Existing Person');
  await page.getByRole('button', { name: 'Upload — Fill Releasee 1 from a document', exact: true }).click();
  await page.getByLabel('Choose a file').setInputFiles({ name: 'identity.txt', mimeType: 'text/plain', buffer: Buffer.from('Name: Uploaded Person') });
  await page.getByRole('button', { name: 'Read document', exact: true }).click();
  const suggestion = page.getByLabel('Suggested value for Full name');
  await expect(suggestion).toHaveValue('Uploaded Person');
  await suggestion.fill('Corrected Person');
  await expect(page.getByLabel('Include Full name')).not.toBeChecked();
  await page.getByLabel('Include Full name').check();
  await page.getByRole('button', { name: 'Apply 1 answer', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('replace existing entries');
  await expect(currentAnswer).toHaveValue('Existing Person');
  await page.getByRole('button', { name: 'Confirm replacement', exact: true }).click();
  await expect(currentAnswer).toHaveValue('Corrected Person');
});

test('processing and OCR error states keep the modal recoverable', async ({ page }) => {
  await setup(page, cases.find(entry => entry[0] === 'gift')!);
  await page.route('**/document-extractions', async route => {
    await new Promise(resolve => setTimeout(resolve, 1200));
    await route.fulfill({ status: 503, json: { status: 'error', message: 'The document-reading service is unavailable.' } });
  });
  await page.getByRole('button', { name: 'Upload — Fill Donor 1 from a document', exact: true }).click();
  await page.getByLabel('Choose a file').setInputFiles({ name: 'identity.txt', mimeType: 'text/plain', buffer: Buffer.from('Name: Donor') });
  await page.getByRole('button', { name: 'Read document', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Reading document');
  await page.screenshot({ path: 'test-results/upload-processing-1440.png', fullPage: false });
  await expect(page.getByRole('alert')).toContainText('document-reading service is unavailable');
  await page.screenshot({ path: 'test-results/upload-error-1440.png', fullPage: false });
  await expect(page.getByRole('button', { name: 'Read document', exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeEnabled();
});

for (const width of [390, 820, 1440]) test(`Releasee upload works before manual edits at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1000 });
  const calls = await setup(page, cases.find(entry => entry[0] === 'release')!);
  const form = page.getByRole('button', { name: 'Form', exact: true });
  if (await form.isVisible()) await form.click();
  const upload = page.getByRole('button', { name: 'Upload — Fill Releasee 1 from a document', exact: true });
  await expect(upload).toBeEnabled();
  await upload.click();
  await page.screenshot({ path: `test-results/upload-dialog-${width}.png`, fullPage: false });
  await page.getByLabel('Choose a file').setInputFiles({ name: 'identity.txt', mimeType: 'text/plain', buffer: Buffer.from('Name: Uploaded Person') });
  await page.getByRole('button', { name: 'Read document', exact: true }).click();
  await expect(page.getByLabel(/^Suggested value for/)).toHaveValue('Uploaded Person');
  await expect(page.getByRole('heading', { name: 'Suggested answers', exact: true })).toBeInViewport();
  await page.screenshot({ path: `test-results/upload-review-${width}.png`, fullPage: false });
  await page.getByRole('button', { name: 'Apply 1 answer', exact: true }).click();
  await expect(page.locator('input[data-input-path="releasees.0.name"]')).toHaveValue('Uploaded Person');
  await expect(page.getByRole('textbox', { name: 'Full name', exact: true }).first()).toHaveValue('');
  await page.getByRole('button', { name: 'Add releasee', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Upload — Fill Releasee 2 from a document', exact: true })).toBeEnabled();
  expect(calls).toEqual([{ scope: 'releasees', instance: 'releasee-1' }]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/releasee-upload-${width}.png`, fullPage: false });
});
