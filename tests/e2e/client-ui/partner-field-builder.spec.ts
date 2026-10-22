import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { flattenFields } from '../../../shared/clientIntake/selection';
import { canCollectField, needsPartnerReview } from '../../../shared/clientIntake/collectionPolicy';
import { initialBuilderFields, planFieldAddition, planFieldRemoval, planRestoreAll } from '../../../shared/clientIntake/builderSelection';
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
async function setup(page: Page, index = 0, saved: 'none' | 'full' | 'empty' | 'partial' | 'legacy' = 'none') {
  const user = { id: 'partner', name: 'Partner', role: 'BOSS', email: 'partner@example.test', organizationId: 'org', organization: { id: 'org', name: 'Test Firm', plan: 'PRO' } };
  const state = { saves: [] as any[], publications: [] as any[], draft: null as any, saveStatus: 200 };
  const discovery = (i: number): IntakeDiscovery => ({ ...builtins[i], organizationId: 'org', templateId: ids[i], templateVersion: '1.0', contractVersion: 1, ...(i === 8 ? { documentType: 'special_power_of_attorney' } : {}) });
  if (saved !== 'none') {
    const d = discovery(index);
    state.draft = { revision: 7, publishedDefinitionId: 'prior-version', selection: { ...(saved === 'legacy' ? {} : { builderMode: 'exclude-v1' }), organizationId: 'org', templateId: d.templateId, templateVersion: '1.0', sourceHash: d.sourceHash,
      fields: saved === 'empty' ? [] : saved === 'partial' || saved === 'legacy' ? planFieldAddition(d.fields, [], flattenFields(d.fields).find(f => canCollectField(f) && !needsPartnerReview(f) && !f.children.length && !f.dependencies.length)!.id).next : planRestoreAll(d.fields, []).next } };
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
        state.draft = { revision: (state.draft?.revision ?? 0) + 1, selection: { ...d, fields: state.saves.at(-1).fields, builderMode: state.saves.at(-1).builderMode }, publishedDefinitionId: state.draft?.publishedDefinitionId ?? null, publishedDefinition: state.draft?.publishedDefinition ?? null };
        data = { draft: state.draft, issues: [] };
      } else if (path.endsWith('/publish')) {
        state.publications.push(route.request().postDataJSON()); state.draft.revision++;
        state.draft.publishedDefinitionId = 'published-2';
        state.draft.publishedDefinition = { id: 'published-2', version: 2, sourceHash: d.sourceHash, selection: structuredClone(state.draft.selection) };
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

async function panel(page: Page, name: 'Selected' | 'Excluded') {
  const toggle = page.getByRole('button', { name: new RegExp('^' + name + ' \\(') });
  if (await toggle.isVisible()) await toggle.click();
}
async function authorize(page: Page) {
  const button = page.getByRole('button', { name: 'Review collection authorization', exact: true });
  if (await button.count()) {
    await button.click();
    await page.getByRole('button', { name: 'Authorize selected review fields', exact: true }).click();
  }
}

test('older partial configuration opens fully included; newly saved exclusions survive reload', async ({ page }) => {
  const { state, discovery } = await setup(page, 5, 'legacy');
  const eligible = flattenFields(discovery.fields).filter(canCollectField);
  await expect(page.locator('[data-selected-field-id]')).toHaveCount(eligible.length);
  await expect(page.locator('[data-excluded-field-id]')).toHaveCount(0);
  await expect(page.getByRole('note')).toContainText('older configuration');
  expect(state.saves).toHaveLength(0);
  await authorize(page);
  const field = discovery.fields.find(f => canCollectField(f) && !f.children.length && !needsPartnerReview(f))!;
  await page.locator(`[data-selected-field-id="${field.id}"]`).getByRole('button', { name: 'Remove ' + field.label, exact: true }).click();
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByText('Draft saved.', { exact: false })).toBeVisible();
  expect(state.saves[0].builderMode).toBe('exclude-v1');
  expect(state.publications).toHaveLength(0);
  await page.reload();
  await page.getByRole('button', { name: 'Document catalogue & intake', exact: true }).click();
  await page.getByRole('combobox', { name: 'Supported document', exact: true }).selectOption(ids[5]);
  await page.getByRole('button', { name: 'Client intake fields', exact: true }).click();
  await expect(page.locator(`[data-selected-field-id="${field.id}"]`)).toHaveCount(0);
  await expect(page.getByRole('note')).toHaveCount(0);
});

for (let index = 0; index < builtins.length; index++) test(`${builtins[index].agreement}: defaults, both panels, automatic inclusion, preview and exact publication`, async ({ page }, info) => {
  const { state, discovery } = await setup(page, index);
  const all = flattenFields(discovery.fields), eligible = all.filter(canCollectField);
  await expect(page.locator('[data-selected-field-id]')).toHaveCount(eligible.length);
  await expect(page.locator('[data-excluded-field-id]')).toHaveCount(0);
  await expect(page.locator('[data-protected-field-id]')).toHaveCount(all.length - eligible.length);
  await expect(page.getByRole('button', { name: 'Review collection authorization', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Save draft', exact: true })).toBeEnabled();
  await authorize(page);
  const field = discovery.fields.find(f => canCollectField(f) && !needsPartnerReview(f) && !f.children.length && !f.dependencies.length)!;
  await page.locator(`[data-selected-field-id="${field.id}"]`).getByRole('button', { name: 'Remove ' + field.label, exact: true }).click();
  await expect(page.locator(`[data-selected-field-id="${field.id}"]`)).toHaveCount(0);
  await panel(page, 'Excluded');
  await expect(page.locator(`[data-excluded-field-id="${field.id}"]`)).toBeVisible();
  await page.getByLabel('Search agreement fields').fill(field.sourceId);
  await page.locator(`[data-excluded-field-id="${field.id}"]`).getByRole('button', { name: 'Restore ' + field.label, exact: true }).click();
  await expect(page.locator(`[data-excluded-field-id="${field.id}"]`)).toHaveCount(0);
  await panel(page, 'Selected');
  await expect(page.locator(`[data-selected-field-id="${field.id}"]`)).toBeVisible();
  await page.getByLabel('Search agreement fields').fill('');
  await page.locator(`[data-selected-field-id="${field.id}"]`).getByRole('button', { name: 'Remove ' + field.label, exact: true }).click();
  await page.getByRole('button', { name: 'Preview client form', exact: true }).click();
  const preview = page.getByRole('dialog', { name: 'Client form preview' });
  await expect(preview).toBeVisible();
  await expect(preview.getByLabel(field.label, { exact: false })).toHaveCount(0);
  expect(await preview.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  await page.keyboard.press('Escape');
  await page.getByLabel('I reviewed these fields and approve this form for clients.').check();
  await page.getByRole('button', { name: 'Save & Publish', exact: true }).click();
  await expect(page.getByText('Published intake version 2.', { exact: false })).toBeVisible();
  const full = planRestoreAll(discovery.fields, initialBuilderFields(discovery.fields, null)).next;
  expect(state.saves).toHaveLength(1);
  expect(state.saves[0].fields).toEqual(planFieldRemoval(discovery.fields, full, field.id).next);
  expect(state.publications).toHaveLength(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.reload();
  await page.getByRole('button', { name: 'Document catalogue & intake', exact: true }).click();
  await page.getByRole('combobox', { name: 'Supported document', exact: true }).selectOption(ids[index]);
  await page.getByRole('button', { name: 'Client intake fields', exact: true }).click();
  await expect(page.locator(`[data-selected-field-id="${field.id}"]`)).toHaveCount(0);
  await panel(page, 'Excluded');
  await expect(page.locator(`[data-excluded-field-id="${field.id}"]`)).toBeVisible();
  if (index === 5) await page.screenshot({ path: info.outputPath('reverse-builder-light.png'), fullPage: true });
});

for (const saved of ['empty', 'partial'] as const) test(`existing ${saved} published configuration never gets default fields added`, async ({ page }) => {
  const { state, discovery } = await setup(page, 2, saved);
  const original = structuredClone(state.draft.selection.fields);
  await expect(page.locator('[data-selected-field-id]')).toHaveCount(original.length);
  expect(state.saves).toHaveLength(0);
  await panel(page, 'Excluded');
  await expect(page.locator('[data-excluded-field-id]')).toHaveCount(flattenFields(discovery.fields).filter(canCollectField).length - original.length);
  await page.getByRole('button', { name: 'Restore all eligible fields', exact: true }).click();
  await expect(page.locator('[data-selected-field-id]')).toHaveCount(flattenFields(discovery.fields).filter(canCollectField).length);
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByText('Draft saved.', { exact: false })).toBeVisible();
  expect(state.saves[0].fields).toEqual(planRestoreAll(discovery.fields, original).next);
});

test('controller and required-child removal explain cascading effects; restore retains required choice', async ({ page }) => {
  const { discovery } = await setup(page, 2, 'full');
  const all = flattenFields(discovery.fields), controller = all.find(f => f.id === 'gift:includeRelationshipRecital')!;
  await page.locator(`[data-selected-field-id="${controller.id}"]`).getByRole('button', { name: 'Remove ' + controller.label, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Remove dependent fields?' });
  await expect(dialog).toContainText('Donee relationship to donor');
  await page.getByRole('button', { name: 'Remove selected fields', exact: true }).click();
  await expect(page.locator('[data-excluded-field-id="gift:relationshipToDonor"]')).toHaveCount(1);
  await panel(page, 'Excluded');
  await page.locator('[data-excluded-field-id="gift:relationshipToDonor"]').getByRole('button').click();
  await panel(page, 'Selected');
  const child = all.find(f => f.id === 'gift:donors.*.name')!;
  await page.locator(`[data-selected-field-id="${child.id}"]`).getByRole('button', { name: 'Remove ' + child.label, exact: true }).click();
  await expect(dialog).toContainText('Donors');
  await page.getByRole('button', { name: 'Remove selected fields', exact: true }).click();
  await expect(page.locator('[data-selected-field-id="gift:donors"]')).toHaveCount(0);
  const configurable = all.find(f => !f.children.length && f.requiredPolicy === 'configurable' && !f.condition && canCollectField(f))!;
  const row = page.locator(`[data-selected-field-id="${configurable.id}"]`);
  await row.getByRole('checkbox').setChecked(true);
  await row.getByRole('button', { name: 'Remove ' + configurable.label, exact: true }).click();
  if (await dialog.isVisible()) await page.getByRole('button', { name: 'Remove selected fields', exact: true }).click();
  await panel(page, 'Excluded');
  await page.locator(`[data-excluded-field-id="${configurable.id}"]`).getByRole('button').click();
  const consent = page.getByRole('button', { name: 'Authorize & add fields', exact: true });
  if (await consent.isVisible()) await consent.click();
  await panel(page, 'Selected');
  await expect(page.locator(`[data-selected-field-id="${configurable.id}"]`).getByRole('checkbox')).toBeChecked();
});

test('filters, protected controls, conflict recovery, reflow and contrast in both themes', async ({ page }, info) => {
  const { state, discovery } = await setup(page, 0, 'full');
  const first = discovery.fields.find(f => canCollectField(f) && !f.children.length)!;
  await page.getByLabel('Search agreement fields').fill(first.sourceId);
  await expect(page.locator(`[data-selected-field-id="${first.id}"]`)).toBeVisible();
  await page.getByLabel('Search agreement fields').fill('no-such-input');
  await expect(page.getByText('No selected fields match your filters.', { exact: true })).toBeVisible();
  await page.getByLabel('Search agreement fields').fill('');
  await page.getByLabel('Filter agreement section').selectOption(first.section);
  await expect(page.locator(`[data-selected-field-id="${first.id}"]`)).toBeVisible();
  await page.getByLabel('Filter agreement section').selectOption('all');
  await page.getByText(/^Protected agreement controls \(/).click();
  await page.getByRole('button', { name: /^Why unavailable:/ }).first().click();
  await expect(page.getByRole('dialog', { name: 'Protected agreement control' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByText(/^Protected agreement controls \(/).click();
  for (const width of [360, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await panel(page, 'Selected');
    await page.getByRole('button', { name: /^Remove / }).last().scrollIntoViewIfNeeded();
    await expect(page.getByRole('button', { name: /^Remove / }).last()).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  const second = discovery.fields.filter(canCollectField)[1];
  await page.getByRole('button', { name: 'Move ' + second.label + ' up', exact: true }).click();
  state.saveStatus = 409;
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('The intake changed');
  await expect(page.getByText('Unsaved changes', { exact: true })).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const dark of [false, true]) {
    await page.evaluate(value => document.documentElement.classList.toggle('dark', value), dark);
    for (const target of [page.getByRole('heading', { name: 'Build the client intake' }), page.getByRole('heading', { name: /^Selected fields/ }), page.locator('[aria-label="Field inventory"] span').first()]) expect(await contrast(target)).toBeGreaterThanOrEqual(4.5);
  }
  await page.screenshot({ path: info.outputPath('reverse-builder-dark.png'), fullPage: true });
});

test('premium builder keeps compact rows, discoverable details and grouped actions in both themes', async ({ page }, info) => {
  const { state, discovery } = await setup(page, 5, 'full');
  const execution = discovery.fields.find(f => f.sourceId === 'execution.executionDate')!;
  const row = page.locator(`[data-selected-field-id="${execution.id}"]`);
  await expect(row).toBeVisible();
  const details = row.locator('.pfb-field-details');
  await expect(details).not.toHaveAttribute('open');
  await details.getByText('Field details', { exact: true }).click();
  await expect(details).toHaveAttribute('open', '');
  await expect(details).toContainText('Original input:');
  await details.getByText('Field details', { exact: true }).click();
  expect(await row.locator('.pfb-field').evaluate(node => node.getBoundingClientRect().height)).toBeLessThan(160);
  await row.getByRole('button', { name: 'Remove ' + execution.label, exact: true }).click();
  await panel(page, 'Excluded');
  await expect(page.locator(`[data-excluded-field-id="${execution.id}"]`)).toBeVisible();
  if (info.project.name === 'desktop') {
    const selected = await page.locator('[aria-label="Selected agreement fields"]').boundingBox();
    const excluded = await page.locator('[aria-label="Excluded agreement fields"]').boundingBox();
    expect(selected!.x).toBeLessThan(excluded!.x);
    expect(selected!.width).toBeGreaterThan(excluded!.width);
  }
  const footer = page.locator('.pfb-footer');
  for (const name of ['Preview client form', 'Save draft', 'Save & Publish']) await expect(footer.getByRole('button', { name, exact: true })).toBeVisible();
  await expect(footer).toContainText('Next: preview and approve your form');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const dark of [false, true]) {
    await page.evaluate(value => document.documentElement.classList.toggle('dark', value), dark);
    await panel(page, 'Selected');
    for (const element of [page.locator('.pfb-title'), page.locator('.pfb-stat-selected'), page.locator('.pfb-field-context').first(), page.locator('.pfb-required').first(), page.locator('.pfb-footer-copy p')]) expect(await contrast(element)).toBeGreaterThanOrEqual(4.5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('.pfb-heading').scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath(`premium-builder-${dark ? 'dark' : 'light'}.png`) });
    await page.locator('.pfb-panels').evaluate(node => node.scrollIntoView({ block: 'start' }));
    await page.screenshot({ path: info.outputPath(`premium-builder-rows-${dark ? 'dark' : 'light'}.png`) });
  }
  if (info.project.name !== 'desktop') expect(await contrast(page.locator('.pfb-tab[aria-current="page"]'))).toBeGreaterThanOrEqual(4.5);
  expect(state.saves).toHaveLength(0);
  expect(state.publications).toHaveLength(0);
});


test('published confirmation persists on reload and requires explicit editing', async ({ page }, info) => {
  const { state } = await setup(page);
  await page.getByLabel('I reviewed these fields and approve this form for clients.').check();
  await page.getByRole('button', { name: 'Save & Publish', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Published', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Save & Publish', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Remove / }).first()).toBeDisabled();
  await page.getByRole('button', { name: 'View published form', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Client form preview' })).toBeVisible();
  await page.getByRole('button', { name: 'Close Client form preview', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Document catalogue & intake', exact: true }).click();
  await page.getByRole('combobox', { name: 'Supported document', exact: true }).selectOption(ids[0]);
  await page.getByRole('button', { name: 'Client intake fields', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Edit fields', exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('published-builder.png') });
  await page.getByRole('button', { name: 'Edit fields', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Remove / }).first()).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Save & Publish', exact: true })).toBeDisabled();
  expect(state.publications).toHaveLength(1);
  const field = page.locator('[data-selected-field-id]').filter({ has: page.getByRole('button', { name: /^Remove / }) }).last();
  await field.getByRole('button', { name: /^Remove / }).click();
  const confirm = page.getByRole('button', { name: 'Remove selected fields', exact: true });
  if (await confirm.isVisible()) await confirm.click();
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByText('Draft saved.', { exact: false })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Document catalogue & intake', exact: true }).click();
  await page.getByRole('combobox', { name: 'Supported document', exact: true }).selectOption(ids[0]);
  await page.getByRole('button', { name: 'Client intake fields', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Edit fields', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Save & Publish', exact: true })).toBeVisible();
  expect(state.draft.publishedDefinitionId).toBe('published-2');
  expect(state.publications).toHaveLength(1);
});
