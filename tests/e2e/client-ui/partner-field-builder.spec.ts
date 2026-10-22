import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { flattenFields } from '../../../shared/clientIntake/selection';
import { canCollectField, needsPartnerReview } from '../../../shared/clientIntake/collectionPolicy';
import { planFieldAddition } from '../../../shared/clientIntake/builderSelection';
import type { IntakeDiscovery } from '../../../shared/clientIntake/types';
import type { Locator } from '@playwright/test';

async function contrast(locator: Locator) {
  return locator.evaluate(element => {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d')!;
    const rgba = (color: string) => { context.clearRect(0, 0, 1, 1); context.fillStyle = color; context.fillRect(0, 0, 1, 1); return [...context.getImageData(0, 0, 1, 1).data]; };
    const layers: number[][] = []; let node: Element | null = element;
    while (node) { layers.unshift(rgba(getComputedStyle(node).backgroundColor)); node = node.parentElement; }
    const blend = (background: number[], foreground: number[]) => background.map((c, i) => c * (1 - foreground[3] / 255) + foreground[i] * foreground[3] / 255);
    const background = layers.reduce(blend, [255, 255, 255]);
    const foreground = blend(background, rgba(getComputedStyle(element).color));
    const luminance = (rgb: number[]) => rgb.map(v => { const c = v / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }).reduce((sum, c, i) => sum + c * [.2126, .7152, .0722][i], 0);
    const light = [luminance(background), luminance(foreground)].sort((a, b) => a - b);
    return (light[1] + .05) / (light[0] + .05);
  });
}

const builtins = JSON.parse(readFileSync(new URL('../../../shared/clientIntake/builtin.generated.json', import.meta.url), 'utf8'));
const ids = ['tpl_house_rental', 'tpl_agreement_of_sale', 'tpl_gift_deed', 'tpl_release_deed', 'tpl_simple_mortgage_deed', 'tpl_trust_deed', 'tpl_will', 'tpl_lease_agreement', 'tpl_spa'];
async function setup(page: Page, index = 0, fullDraft = false) {
  const user = { id: 'partner', name: 'Partner', role: 'BOSS', email: 'partner@example.test', organizationId: 'org', organization: { id: 'org', name: 'Test Firm', plan: 'PRO' } };
  const state = { saves: [] as any[], publications: [] as any[], draft: null as any, saveStatus: 200 };
  const discovery = (i: number): IntakeDiscovery => ({ ...builtins[i], organizationId: 'org', templateId: ids[i], templateVersion: '1.0', contractVersion: 1, ...(i === 8 ? { documentType: 'special_power_of_attorney' } : {}) });
  if (fullDraft) {
    const d = discovery(index);
    state.draft = { revision: 7, publishedDefinitionId: 'prior-version', selection: { organizationId: 'org', templateId: d.templateId, templateVersion: '1.0', sourceHash: d.sourceHash,
      fields: flattenFields(d.fields).filter(canCollectField).map(f => ({ fieldId: f.id, required: f.requiredPolicy === 'required', ...(needsPartnerReview(f) ? { reviewAuthorized: true } : {}) })) } };
  }
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    let data: any = { users: [], clients: [], matters: [], templates: [], documents: [], tasks: [], notifications: [], logs: [], requests: [] };
    if (path.endsWith('/auth/refresh')) data = { accessToken: 'fixture' };
    else if (path.endsWith('/auth/me')) data = { user };
    else if (path.endsWith('/partner/client-catalog')) data = { templates: ids.map((id, i) => ({ id, name: builtins[i].agreement, title: builtins[i].agreement, description: 'Agreement fixture', category: 'General', visibility: 'PUBLIC' })) };
    else if (path.includes('/partner/client-intake/')) {
      const i = ids.findIndex(id => path.includes('/' + id));
      if (i < 0) throw new Error('Unknown fixture agreement');
      const d = discovery(i);
      if (path.endsWith('/draft')) {
        state.saves.push(route.request().postDataJSON());
        if (state.saveStatus !== 200) return route.fulfill({ status: state.saveStatus, json: { message: 'The intake changed. Reload it before trying again.' } });
        state.draft = { revision: (state.draft?.revision ?? 0) + 1, selection: { ...d, fields: state.saves.at(-1).fields }, publishedDefinitionId: null };
        data = { draft: state.draft, issues: [] };
      } else if (path.endsWith('/publish')) {
        state.publications.push(route.request().postDataJSON()); state.draft.revision++;
        data = { revision: state.draft.revision, version: 2, definitionId: 'published-2' };
      } else data = { discovery: d, draft: state.draft };
    }
    await route.fulfill({ json: { status: 'success', data } });
  });
  await page.goto('/partner/client-requests');
  await page.getByRole('button', { name: 'Document catalogue & intake', exact: true }).click();
  await page.getByRole('combobox', { name: 'Supported document', exact: true }).selectOption(ids[index]);
  await page.getByRole('button', { name: 'Client intake fields', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Build the client intake' })).toBeVisible();
  return { ...state, state, discovery: discovery(index) };
}

for (let index = 0; index < builtins.length; index++) test(`${builtins[index].agreement}: complete inventory, authorized selection, preview and publication`, async ({ page }, info) => {
  const { state, discovery } = await setup(page, index);
  const all = flattenFields(discovery.fields);
  await expect(page.locator('[data-field-id]')).toHaveCount(all.length);
  for (const f of all) await expect(page.locator(`[data-field-id="${f.id}"]`)).toHaveCount(1);
  const chosen = all.find(needsPartnerReview) ?? all.find(canCollectField)!;
  await page.getByLabel('Search agreement fields').fill(chosen.sourceId);
  const row = page.locator(`[data-field-id="${chosen.id}"]`);
  const add = row.getByRole('button');
  await add.click();
  if (needsPartnerReview(chosen)) {
    const dialog = page.getByRole('dialog', { name: 'Authorize client collection' });
    await expect(dialog).toBeVisible();
    for (let n = 0; n < 8; n++) { await page.keyboard.press('Tab'); expect(await dialog.evaluate(el => el.contains(document.activeElement))).toBe(true); }
    await page.keyboard.press('Escape'); await expect(dialog).not.toBeVisible(); await expect(add).toBeFocused();
    await expect(page.getByText('Unsaved changes', { exact: true })).toHaveCount(0);
    await add.click(); await page.getByRole('button', { name: 'Authorize & add fields', exact: true }).click();
  }
  await expect(page.getByText('Unsaved changes', { exact: true })).toBeVisible();
  if (info.project.name !== 'desktop') await page.getByRole('button', { name: /^Selected \(/ }).click();
  await expect(page.getByRole('heading', { name: /^Selected fields/ })).toBeVisible();
  await page.getByRole('button', { name: 'Preview client form', exact: true }).click();
  const preview = page.getByRole('dialog', { name: 'Client form preview' });
  await expect(preview).toBeVisible();
  expect(await preview.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.keyboard.press('Escape');
  await page.getByLabel('I reviewed these fields and approve this form for clients.').check();
  await page.getByRole('button', { name: 'Save & Publish', exact: true }).click();
  await expect(page.getByText('Published intake version 2.', { exact: false })).toBeVisible();
  expect(state.saves).toHaveLength(1); expect(state.publications).toHaveLength(1);
  expect(state.saves[0].fields).toEqual(planFieldAddition(discovery.fields, [], chosen.id).next);
  expect(state.saves[0].fields.filter((s: any) => all.some(f => f.id === s.fieldId && needsPartnerReview(f))).every((s: any) => s.reviewAuthorized === true)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (index === 5) {
    if (info.project.name !== 'desktop') await page.getByRole('button', { name: /^Available \(/ }).click();
    await page.getByLabel('Search agreement fields').fill('');
    await page.getByRole('heading', { name: 'Build the client intake' }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath('partner-builder-light.png'), fullPage: true });
  }
});

test('new Will beneficiary preview handles independent repeated-row guardian conditions', async ({ page }) => {
  const { state } = await setup(page, 6);
  await page.getByLabel('Search agreement fields').fill('beneficiaries.*.guardian.fullName');
  await page.locator('[data-field-id="will:beneficiaries.*.guardian.fullName"]').getByRole('button').click();
  await page.getByRole('button', { name: 'Preview client form', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Client form preview' });
  await dialog.getByRole('button', { name: '+ Add beneficiaries', exact: true }).click();
  await expect(dialog.getByLabel('Guardian full name', { exact: false })).toHaveCount(0);
  await dialog.getByLabel('Is this beneficiary a minor?', { exact: false }).selectOption('true');
  await dialog.getByLabel('Guardian full name', { exact: false }).fill('First guardian');
  await dialog.getByRole('button', { name: '+ Add beneficiaries', exact: true }).click();
  await dialog.getByLabel('Is this beneficiary a minor?', { exact: false }).nth(1).selectOption('false');
  await expect(dialog.getByLabel('Guardian full name', { exact: false })).toHaveCount(1);
  await expect(dialog.getByLabel('Guardian full name', { exact: false })).toHaveValue('First guardian');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByText('Draft saved.', { exact: false })).toBeVisible();
  expect(JSON.stringify(state.saves[0])).not.toContain('First guardian');
  expect(state.saves[0].fields.some((s: any) => s.fieldId === 'will:beneficiaries.*.isMinor')).toBe(true);
});

test('large saved selection supports reordering, rule controls and extra responsive widths', async ({ page }, info) => {
  const { discovery } = await setup(page, 0, true);
  const count = flattenFields(discovery.fields).filter(canCollectField).length;
  if (info.project.name !== 'desktop') await page.getByRole('button', { name: /^Selected \(/ }).click();
  await expect(page.getByRole('heading', { name: `Selected fields (${count})`, exact: true })).toHaveCount(1);
  for (const width of [360, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    if (width < 1024) await page.getByRole('button', { name: /^Selected \(/ }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)).toBe(true);
    await page.getByRole('button', { name: /^Remove / }).last().scrollIntoViewIfNeeded();
    await expect(page.getByRole('button', { name: /^Remove / }).last()).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Save & Publish', exact: true })).toBeInViewport();
  }
  const secondRoot = discovery.fields.filter(canCollectField)[1];
  await page.getByRole('button', { name: 'Move ' + secondRoot.label + ' up', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('moved to position');
  await expect(page.getByRole('button', { name: 'Save draft', exact: true })).toBeEnabled();
  await page.screenshot({ path: info.outputPath('partner-builder-large-selection.png'), fullPage: true });
});

test('builder text and controls meet measured contrast in both themes with reduced motion', async ({ page }) => {
  await setup(page, 2);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const dark of [false, true]) {
    await page.evaluate(value => document.documentElement.classList.toggle('dark', value), dark);
    const targets = [page.getByRole('heading', { name: 'Build the client intake' }), page.getByRole('heading', { name: /^Available fields/ }), page.locator('[aria-label="Field inventory"] span').nth(1), page.locator('[data-field-id="gift:executionDate"] p').nth(1), page.getByRole('button', { name: 'Save draft', exact: true })];
    for (const target of targets) expect(await contrast(target), (dark ? 'dark: ' : 'light: ') + await target.innerText()).toBeGreaterThanOrEqual(4.5);
  }
});

test('protected explanations, dependency removal, draft conflict and dark responsive layout', async ({ page }, info) => {
  const { state, discovery } = await setup(page, 2);
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await page.getByLabel('Filter collection policy').selectOption('protected');
  await page.getByRole('button', { name: /^Why unavailable:/ }).first().click();
  await expect(page.getByRole('dialog', { name: 'Protected agreement control' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByLabel('Filter collection policy').selectOption('all');
  await page.getByLabel('Search agreement fields').fill('relationshipToDonor');
  await page.locator('[data-field-id="gift:relationshipToDonor"]').getByRole('button').click();
  await page.getByRole('button', { name: 'Authorize & add fields', exact: true }).click();
  if (info.project.name !== 'desktop') await page.getByRole('button', { name: /^Selected \(/ }).click();
  const controller = flattenFields(discovery.fields).find(f => f.id === 'gift:includeRelationshipRecital')!;
  await page.getByRole('button', { name: 'Remove ' + controller.label, exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Remove dependent fields?' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  state.saveStatus = 409;
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('The intake changed');
  await expect(page.getByText('Unsaved changes', { exact: true })).toBeVisible();
  expect(state.publications).toHaveLength(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('partner-builder-dark.png'), fullPage: true });
});
