import { test, expect, type Page, type Locator } from '@playwright/test';

async function renderedContrast(locator: Locator) {
  return locator.evaluate(element => {
    const rgb = (color: string) => color.match(/[\d.]+/g)!.slice(0, 3).map(Number);
    const luminance = (values: number[]) => {
      const linear = values.map(value => { const c = value / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
      return linear[0] * .2126 + linear[1] * .7152 + linear[2] * .0722;
    };
    let surface: Element | null = element;
    while (surface && ['rgba(0, 0, 0, 0)', 'transparent'].includes(getComputedStyle(surface).backgroundColor)) surface = surface.parentElement;
    const foreground = luminance(rgb(getComputedStyle(element).color));
    const background = luminance(rgb(surface ? getComputedStyle(surface).backgroundColor : 'rgb(255, 255, 255)'));
    return (Math.max(foreground, background) + .05) / (Math.min(foreground, background) + .05);
  });
}
// A valid blank PDF keeps native preview loading representative; a header-only
// fixture invokes Chromium's error viewer and can steal scroll/focus mid-action.
function blankPdf() {
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Contents 4 0 R >>', '<< /Length 0 >>\nstream\nendstream'];
  let pdf = '%PDF-1.4\n'; const offsets = [0];
  objects.forEach((object, index) => { offsets.push(Buffer.byteLength(pdf)); pdf += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = Buffer.byteLength(pdf);
  return pdf + `xref\n0 5\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
}
const user = { id: 'c', name: 'Avery Client', email: 'avery@example.test', role: 'CLIENT', title: 'Client', organizationId: 'o', accountStatus: 'active', emailVerifiedAt: '2026-01-01', organization: { id: 'o', name: 'Firm', plan: 'PRO' } };
const request = { id: 'r', status: 'NEEDS_INFORMATION', serviceTitleSnapshot: 'Trust Deed', serviceTitle: 'Trust Deed', createdAt: '2026-10-05', fields: [], answersByField: {}, partnerResponse: 'Please confirm your details.' };
const release = { id: 'v', document: { id: 'doc', title: 'Rental agreement' }, documentVersion: { id: 'dv', versionNumber: 1 }, canDecide: true, approval: { status: 'PENDING', expiresAt: '2099-01-01' }, matter: { id: 'm', title: 'Rental agreement' } };
const matter = { matter: { id: 'm', title: 'Rental agreement', status: 'active', matterCode: 'LD-001' }, permissions: { canDecide: true }, documents: [], signers: [], progress: [{ label: 'Drafting your document', handler: 'A. Lawyer', handlerRole: 'Lawyer', updatedAt: '2026-10-05' }], notifications: [], deliveries: [], quotes: [] };
async function fixture(page: Page, mode: string) {
  const calls = { decisions: [] as any[], signs: [] as any[], quotes: [] as any[], resets: 0, docx: 0, catalogStatus: 200, newRequests: 0 };
  const overview: any = { requests: [], cases: [], documents: [], updatedAt: '2026-10-21' };
  let drafts: any[] = [];
  if (mode === 'draft') drafts = [{ id: 'd', updatedAt: '2026-10-21', definition: { version: 1, template: { clientTitle: 'Trust draft' } } }];
  if (mode === 'information') overview.requests = [request];
  if (mode === 'progress') overview.cases = [matter];
  if (mode === 'document') overview.documents = [release];
  if (mode === 'review' || mode === 'sign' || mode === 'many') {
    overview.cases = [{ ...matter, documents: [release], signers: mode === 'sign' ? [{ id: 's', status: 'ACTIVE', expiresAt: '2099-01-01', signatureRequest: { status: 'IN_PROGRESS', signingMode: 'DIGITAL', documentId: 'doc', documentVersionId: 'dv' } }] : [] }];
    if (mode === 'sign') overview.cases[0].documents = [{ ...release, approval: { status: 'ACCEPTED' } }];
    if (mode === 'many') { overview.cases.push({ ...matter, matter: { ...matter.matter, id: 'm2', title: 'Gift Deed' } }); overview.requests = [request]; }
  }
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    let data: any = {};
    if (path.endsWith('/auth/refresh')) data = { accessToken: 'fixture' };
    else if (path.endsWith('/auth/me')) data = { user };
    else if (path.endsWith('/client/overview')) data = overview;
    else if (path.endsWith('/client/documents/v/pdf')) {
      if (mode === 'html') return route.fulfill({ status: 503, body: 'unavailable' });
      return route.fulfill({ contentType: 'application/pdf', body: blankPdf() });
    }
    else if (path.endsWith('/client/documents/v/docx')) { calls.docx++; return route.fulfill({ contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', body: 'fixture' }); }
    else if (path.endsWith('/client/documents/v/decision')) { calls.decisions.push(route.request().postDataJSON()); }
    else if (path.endsWith('/client/documents/v')) data = { title: 'Rental agreement', version: 1, contentHtml: '<p>Released document content</p>', matter: matter.matter, canDecide: mode !== 'view-only', approval: { status: calls.decisions.length ? 'ACCEPTED' : 'PENDING', expiresAt: mode === 'expired' ? '2020-01-01' : '2099-01-01' }, signatures: [] };
    else if (path.endsWith('/client/matters/m/lifecycle')) data = { ...matter, permissions: { canPay: mode === 'fulfillment', canDecide: true }, documents: [release] };
    else if (path.endsWith('/client/signatures/s/sign') || path.endsWith('/client/signatures/s/decline')) calls.signs.push(route.request().postDataJSON());
    else if (path.endsWith('/client/signatures/s')) data = { title: 'Rental agreement', version: 1, signerName: 'Avery Client', contentHtml: '<p>Exact released signing version</p>' };
    else if (path.endsWith('/fulfillment/quote')) { calls.quotes.push(route.request().postDataJSON()); data = { quoteId: 'q', currency: 'INR', totalPaise: 10000 }; }
    else if (path.endsWith('/auth/forgot-password')) { calls.resets++; }
    else if (path.endsWith('/client/intake-drafts')) data = drafts;
    else if (path.endsWith('/client/requests')) { if (route.request().method() === 'POST') calls.newRequests++; data = { requests: [request] }; }
    else if (path.endsWith('/client-services')) {
      if (calls.catalogStatus !== 200) return route.fulfill({ status: calls.catalogStatus, contentType: 'application/json', body: JSON.stringify({ status: 'error', message: 'Temporary catalog failure' }) });
      data = { offerings: ['gallery', 'empty', 'catalog'].includes(mode) ? ['Rental Agreement', 'Trust Deed', 'Gift Deed'].map((title, index) => ({ id: `offering-${index}`, title, description: 'Share the details your legal team needs to prepare your agreement.', category: index ? 'Personal & family' : 'Property' })) : [] };
    }
    else if (path.endsWith('/client/matters')) data = { matters: mode === 'gallery' ? ['Rental Agreement', 'Trust Deed', 'Gift Deed'].map((title, index) => ({ id: `matter-${index}`, title, matterCode: `LD-00${index}`, status: 'active', client: { name: 'Avery Client' }, releasedDocumentCount: index, pendingDecisionCount: 0 })) : [] };
    else if (path.endsWith('/client/documents')) data = { documents: mode === 'gallery' ? ['Rental Agreement', 'Trust Deed', 'Gift Deed'].map((title, index) => ({ ...release, id: `release-${index}`, document: { title }, approval: { status: index ? 'ACCEPTED' : 'PENDING', expiresAt: '2099-01-01' } })) : [] };
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ status: 'success', data }) });
  });
  return calls;
}

for (const [mode, label, href] of [
  ['empty', 'Request a document', '/client/services'], ['draft', 'Continue your draft', '/client/services'],
  ['information', 'Provide information', '/client/requests'], ['review', 'Review document', '/client/documents/v'],
  ['sign', 'Review & sign', '/client/signatures/s'], ['progress', 'View agreement progress', '/client/matters/m'],
  ['document', 'View your document', '/client/documents/v'], ['many', 'Review document', '/client/documents/v'],
]) test(`home ${mode} resolves one primary action and fits the viewport`, async ({ page }, testInfo) => {
  await fixture(page, mode); await page.goto('/client');
  const primary = page.getByLabel('Your primary next action').getByRole('link');
  await expect(primary).toHaveCount(1); await expect(primary).toHaveText(label); await expect(primary).toHaveAttribute('href', href);
  await expect(page.getByLabel('Workspace summary')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const box = await primary.boundingBox(); expect(box!.y + box!.height).toBeLessThan(page.viewportSize()!.height);
  await page.screenshot({ path: testInfo.outputPath(`home-${mode}.png`), fullPage: true });
});

test('navigation, utilities, dark mode and reduced motion remain operable', async ({ page }, testInfo) => {
  await fixture(page, 'many'); await page.goto('/client');
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.locator('.client-workspace-shell')).toHaveClass(/dark/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'Search shared work' }).click();
  await page.getByRole('searchbox').fill('Trust');
  await expect(page.getByRole('dialog')).toContainText('Trust Deed');
  await page.keyboard.press('Escape'); await expect(page.getByRole('button', { name: 'Search shared work' })).toBeFocused();
  await page.getByRole('button', { name: 'Open account menu' }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Sign out' })).toBeVisible();
  await page.keyboard.press('Escape');
  if (page.viewportSize()!.width < 768) {
    await page.getByRole('button', { name: 'Open client navigation' }).click();
    await expect(page.getByRole('dialog', { name: 'Client navigation' }).getByRole('link', { name: 'My requests' })).toBeVisible();
    await page.keyboard.press('Escape');
  }
  await page.screenshot({ path: testInfo.outputPath('home-dark.png'), fullPage: true });
});

test('matter sections are directly reachable without expanding task details', async ({ page }) => {
  await fixture(page, 'progress'); await page.goto('/client/matters/m');
  await page.getByRole('link', { name: 'Documents & signing', exact: true }).click();
  await expect(page.locator('#case-documents')).toBeFocused();
  await expect(page.getByRole('link', { name: /Rental agreement.*Version 1/ })).toBeVisible();
  await page.getByRole('link', { name: 'Legal team', exact: true }).click();
  await page.getByText('View assigned tasks (1)', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Drafting your document' })).toBeVisible();
});

test('released version supports both download choices and confirmed rejection', async ({ page }) => {
  const calls = await fixture(page, 'review'); await page.goto('/client/documents/v');
  await page.getByRole('button', { name: 'Download document' }).click();
  await expect(page.getByRole('menuitem', { name: 'PDF (.pdf)' })).toBeVisible();
  const downloaded = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: 'Word (.docx)' }).click(); await downloaded;
  expect(calls.docx).toBe(1);
  await page.getByRole('link', { name: 'Review actions', exact: true }).click();
  await expect(page.locator('#client-document-actions')).toBeFocused();
  await page.getByRole('button', { name: 'Request changes', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Confirm', exact: true })).toBeDisabled();
  await page.getByRole('textbox', { name: /Reason/ }).fill('Please correct the address.');
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(calls.decisions).toEqual([{ action: 'reject', rejectionReason: 'Please correct the address.' }]);
});

for (const mode of ['view-only', 'expired', 'html']) test(`reader ${mode} preserves preview and action eligibility`, async ({ page }, testInfo) => {
  await fixture(page, mode); await page.goto('/client/documents/v');
  await expect(page.getByRole('heading', { name: 'Rental agreement', exact: true })).toBeVisible();
  if (mode === 'html') await expect(page.getByText('Released document content', { exact: true })).toBeVisible();
  else await expect(page.getByRole('button', { name: 'Approve this version' })).toHaveCount(0);
  if (mode === 'html') await page.screenshot({ path: testInfo.outputPath('document-review.png') });
});

test('signing keeps exact content, explicit consent and decline payload', async ({ page }) => {
  const calls = await fixture(page, 'sign'); await page.goto('/client/signatures/s');
  await expect(page.getByText('Exact released signing version')).toBeVisible();
  await page.getByRole('link', { name: 'Your signature & response' }).click();
  await expect(page.locator('#signing-response')).toBeFocused();
  await expect(page.getByRole('button', { name: 'Sign this version' })).toBeDisabled();
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await page.getByRole('checkbox').check();
  await expect(page.getByRole('button', { name: 'Sign this version' })).toBeDisabled();
  await page.getByText('Prefer not to sign? Decline with a reason').click();
  await page.getByRole('textbox', { name: 'Reason for declining' }).fill('Incorrect details');
  await page.getByRole('button', { name: 'Decline signing' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Your response was recorded.' })).toBeVisible();
  expect(calls.signs).toEqual([{ declineReason: 'Incorrect details' }]);
});

test('fulfillment retains delivery inputs and server quote transport', async ({ page }) => {
  const calls = await fixture(page, 'fulfillment'); await page.goto('/client/documents/v');
  await page.getByRole('textbox', { name: 'Recipient name' }).fill('Avery Client');
  await page.getByRole('textbox', { name: /^Phone/ }).fill('+919876543210');
  await page.getByRole('textbox', { name: 'Delivery address' }).fill('123 Example Road');
  await page.getByRole('button', { name: 'Get fulfillment quote' }).click();
  await expect(page.getByLabel('Server quote')).toContainText('INR 100.00');
  expect(calls.quotes).toEqual([{ deliveryOption: 'STANDARD', recipientName: 'Avery Client', recipientPhone: '+919876543210', address: '123 Example Road' }]);
});

test('account reset and help remain available at narrow width', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 844 });
  const calls = await fixture(page, 'empty'); await page.goto('/client/account');
  await page.getByRole('button', { name: 'Send password reset link' }).click();
  await expect(page.getByRole('status')).toContainText('password reset link'); expect(calls.resets).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto('/client/help');
  await page.getByRole('searchbox', { name: 'Search help topics' }).fill('review');
  await page.getByText('How do I review or sign a document?').click();
  await expect(page.getByText(/Viewing a document does not mean/)).toBeVisible();
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await page.screenshot({ path: testInfo.outputPath('help-narrow-dark.png'), fullPage: true });
});

test('single agreement has a focused dossier with its existing destination', async ({ page }, testInfo) => {
  await fixture(page, 'progress'); await page.goto('/client');
  const card = page.locator('.client-showcase-grid.is-single .client-folio-record');
  await expect(card).toHaveCount(1);
  await expect(card.locator('.agreement-art')).toHaveCount(0);
  await expect(card.getByRole('link', { name: 'View progress' })).toHaveAttribute('href', '/client/matters/m');
  await card.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath('single-showcase.png') });
});

test('service agreement and document directories retain content in both themes', async ({ page }, testInfo) => {
  await fixture(page, 'gallery');
  for (const [route, selector] of [['services', '.client-service-card'], ['matters', '.client-matter-list-card'], ['documents', '.client-document-list-row']]) {
    await page.goto(`/client/${route}`);
    const cards = page.locator(selector); await expect(cards).toHaveCount(3);
    await expect(cards.nth(0)).toContainText('Rental Agreement');
    await expect(cards.nth(1)).toContainText('Trust Deed');
    await expect(cards.nth(2)).toContainText('Gift Deed');
    await expect(page.locator('.agreement-art')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await cards.first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath(`${route}-light.png`) });
    await page.getByRole('button', { name: 'Switch to dark mode' }).click();
    if (route === 'services') await expect(cards.first().getByRole('button', { name: 'Request this document' })).toHaveCSS('color', 'rgb(196, 217, 172)');
    await page.screenshot({ path: testInfo.outputPath(`${route}-dark.png`) });
    await page.getByRole('button', { name: 'Switch to light mode' }).click();
  }
});

test('new client discovers real services and enters existing intake without automatic submission', async ({ page }, testInfo) => {
  const calls = await fixture(page, 'empty'); await page.goto('/client');
  await expect(page.getByRole('heading', { name: 'Life moves forward. Make it official.' })).toBeVisible();
  const region = page.getByRole('region', { name: 'Selected service details' });
  await expect(region).toContainText('Rental Agreement');
  await expect(region.getByRole('heading')).toHaveCSS('color', 'rgb(239, 245, 233)');
  await page.getByRole('searchbox', { name: 'Find a legal service' }).fill('trust');
  await expect(page.getByRole('list', { name: 'Available service choices' }).getByRole('button')).toHaveCount(1);
  await expect(region).toContainText('Trust Deed');
  await page.getByRole('searchbox', { name: 'Find a legal service' }).fill('');
  await page.getByRole('group', { name: 'Browse by category' }).getByRole('button', { name: 'Property', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Browse by category' }).getByRole('button', { name: 'Property', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('group', { name: 'Browse by category' }).getByRole('button', { name: 'Property', exact: true })).toHaveCSS('background-color', 'rgb(23, 61, 50)');
  await expect(region).toContainText('Rental Agreement');
  await page.getByRole('group', { name: 'Browse by category' }).getByRole('button', { name: 'All services', exact: true }).click();
  await page.getByRole('button', { name: /Trust Deed.*Personal/ }).click();
  await page.screenshot({ path: testInfo.outputPath('zero-data-discovery.png') });
  await region.getByRole('link', { name: 'Explore this document' }).click();
  await expect(page).toHaveURL(/\/client\/services$/);
  await expect(page.locator('.client-service-intake')).toContainText('Trust Deed');
  await expect(page.getByRole('textbox', { name: 'Phone number' })).toBeVisible();
  expect(calls.newRequests).toBe(0);
});

test('catalog failure retries independently and no catalog invents services', async ({ page }) => {
  const calls = await fixture(page, 'catalog'); calls.catalogStatus = 503;
  await page.goto('/client');
  await expect(page.getByRole('alert')).toContainText('Services couldn’t be loaded.');
  await expect(page.getByLabel('Your primary next action').getByRole('link')).toHaveText('Request a document');
  calls.catalogStatus = 200; await page.getByRole('button', { name: 'Retry services' }).click();
  await expect(page.getByRole('region', { name: 'Selected service details' })).toContainText('Rental Agreement');
  await page.getByRole('searchbox', { name: 'Find a legal service' }).fill('no-such-service');
  await expect(page.getByText('No matching services.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search & filters' }).click();
  await expect(page.getByRole('list', { name: 'Available service choices' }).getByRole('button')).toHaveCount(3);
});

test('guest catalog and authentication retain inputs and transport', async ({ page }, testInfo) => {
  if (testInfo.project.name === 'mobile') await page.setViewportSize({ width: 360, height: 800 });
  const submissions: any[] = []; const registrations: any[] = [];
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/auth/refresh') || path.endsWith('/auth/me')) return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ status: 'error', message: 'Authentication required' }) });
    let data: any = {};
    if (path.endsWith('/client-services')) data = { offerings: [{ id: 'guest-service', title: 'Rental Agreement', category: 'Property', description: 'THIS IS Rental Agreement' }] };
    if (path.endsWith('/public/client-requests')) { submissions.push(route.request().postDataJSON()); data = { request: { id: 'guest-r', reference: 'LD-GUEST-1' } }; }
    if (path.endsWith('/auth/client/register')) registrations.push(route.request().postDataJSON());
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ status: 'success', data }) });
  });
  await page.goto('/services');
  await expect(page.getByText('THIS IS Rental Agreement')).toHaveCount(0);
  await page.getByRole('group', { name: 'Filter services' }).getByRole('button', { name: 'Property', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Rental Agreement' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('public-services.png'), fullPage: true });
  await page.getByRole('button', { name: 'Request this document' }).click();
  await page.getByRole('textbox', { name: 'Full name' }).fill('Avery Client');
  await page.getByRole('textbox', { name: 'Email address' }).fill('avery@example.test');
  await page.getByRole('textbox', { name: 'Phone number' }).fill('+919876543210');
  await page.getByRole('button', { name: 'Send request', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your request was sent' })).toBeVisible();
  expect(submissions).toHaveLength(1);
  expect(submissions[0]).toMatchObject({ offeringId: 'guest-service', contactName: 'Avery Client', contactEmail: 'avery@example.test', contactPhone: '+919876543210' });
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Sign in to LexDraft' })).toBeVisible();
  await page.getByLabel('Email address', { exact: true }).fill('avery@example.test');
  await page.getByLabel('Password', { exact: true }).fill('example-long-password');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text');
  await page.screenshot({ path: testInfo.outputPath('login.png'), fullPage: true });
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await expect(page.locator('.client-auth-card')).toHaveCSS('background-color', 'rgb(23, 40, 32)');
  await page.screenshot({ path: testInfo.outputPath('login-dark.png'), fullPage: true });
  await page.evaluate(() => document.documentElement.classList.remove('dark'));
  await page.goto('/client/register');
  await page.getByRole('textbox', { name: 'Full name' }).fill('Avery Client');
  await page.getByRole('textbox', { name: 'Email address' }).fill('avery@example.test');
  await page.getByLabel('Password', { exact: true }).fill('example-long-password');
  await page.getByRole('button', { name: 'Create Client account', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  expect(registrations).toEqual([{ name: 'Avery Client', email: 'avery@example.test', password: 'example-long-password' }]);
  await page.goto('/client/verify-email');
  await expect(page.getByRole('heading', { name: 'Link invalid or expired' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Email address' }).fill('avery@example.test');
  await page.getByRole('button', { name: 'Send verification email' }).click();
  await expect(page.getByRole('status')).toContainText('If verification is available');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('verify.png'), fullPage: true });
});

test('claim keeps explicit action and invalid-token protection in both themes', async ({ page }, testInfo) => {
  await fixture(page, 'empty'); await page.goto('/client/claim/invalid');
  await expect(page.getByRole('heading', { name: 'Connect your accepted request' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Connect request', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('claim-dark.png'), fullPage: true });
});

test('category keyboard controls retain contrast and reflow from 1440 to 320 pixels', async ({ page }, testInfo) => {
  await fixture(page, 'empty'); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/client');
  for (const width of [1440, 720, 360, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const group = page.getByRole('group', { name: 'Browse by category' });
    const property = group.getByRole('button', { name: 'Property', exact: true });
    await property.focus(); await page.keyboard.press('Space');
    await expect(property).toHaveAttribute('aria-pressed', 'true');
    await expect(property).toBeFocused();
    expect(await property.evaluate(node => getComputedStyle(node).outlineStyle)).not.toBe('none');
    expect(await renderedContrast(property)).toBeGreaterThanOrEqual(4.5);
    await expect(page.getByRole('region', { name: 'Selected service details' })).toContainText('Rental Agreement');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await group.getByRole('button', { name: 'All services', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('list', { name: 'Available service choices' }).getByRole('button')).toHaveCount(3);
  }
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  const selected = page.getByRole('group', { name: 'Browse by category' }).getByRole('button', { name: 'All services', exact: true });
  expect(await renderedContrast(selected)).toBeGreaterThanOrEqual(4.5);
  expect(await page.locator('.client-service-discovery').evaluate(node => getComputedStyle(node).animationName)).toBe('none');
  await page.screenshot({ path: testInfo.outputPath('discovery-320-dark.png'), fullPage: true });
});

test('login text contrast and controls remain readable at 320 pixels in both themes', async ({ page }, testInfo) => {
  await page.route('**/api/**', route => route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ status: 'error', message: 'Authentication required' }) }));
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/login');
  const heading = page.getByRole('heading', { name: 'Sign in to LexDraft' });
  await expect(heading).toBeVisible();
  for (const dark of [false, true]) {
    await page.evaluate(value => document.documentElement.classList.toggle('dark', value), dark);
    // Theme colors transition for 140ms. Measure their settled rendered state.
    await expect.poll(() => renderedContrast(heading)).toBeGreaterThanOrEqual(4.5);
    await expect.poll(() => renderedContrast(page.locator('.client-auth-card > p').nth(1))).toBeGreaterThanOrEqual(4.5);
    await expect.poll(() => renderedContrast(page.getByRole('button', { name: 'Sign in', exact: true }))).toBeGreaterThanOrEqual(4.5);
    await page.getByLabel('Email address', { exact: true }).focus();
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Password', { exact: true })).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`login-320-${dark ? 'dark' : 'light'}.png`), fullPage: true });
  }
});
