import { test, expect } from '@playwright/test';

test('Special Power of Attorney wizard keeps a live preview across every step', async ({ page }) => {
  await page.goto('/');
  await page.locator('button:has-text("Enter workspace")').first().click();
  await page.getByLabel('Enter Partner Workspace').click();
  await page.fill('#auth-email', 'partner@apexlegal.in');
  await page.fill('#auth-password', 'password123');
  await page.locator('button:has-text("Senior Partner")').click();
  await page.locator('button:has-text("Sign In to LexDraft")').click();
  await expect(page.locator('p:has-text("Adv. Rajesh Varma")')).toBeVisible({ timeout: 15000 });

  await page.locator('button:has-text("Document Generator")').click();
  const spaCard = page.locator('div').filter({ has: page.getByRole('heading', { name: 'Special Power of Attorney', exact: true }) }).last();
  await expect(spaCard).toBeVisible({ timeout: 15000 });
  await spaCard.getByText('Start Guided Wizard').click();

  const preview = page.frameLocator('iframe[title="Live Special Power of Attorney Preview"]');
  const assertPreview = async () => {
    await expect(preview.locator('body')).toContainText('SPECIAL POWER OF ATTORNEY');
    await expect(page.getByText('principal.identity_line')).toHaveCount(0);
    await expect(page.getByText('Not completed')).toHaveCount(0);
  };
  const capture = async (name: string) => {
    await assertPreview();
    await page.screenshot({ path: `tmp/pdfs/spa-wizard-phase3/${name}.png`, fullPage: false });
  };

  await expect(page.getByRole('heading', { name: 'Execution Details' })).toBeVisible();
  await expect(page.getByLabel('Document client')).toHaveCount(0);
  await capture('01-execution');
  await page.getByLabel(/Execution date/).fill('2026-09-19');
  await page.getByLabel(/Place of execution/).fill('Bengaluru');
  await page.getByRole('button', { name: 'Save and Continue' }).click();

  await expect(page.getByRole('heading', { name: 'Principal Details' })).toBeVisible();
  await capture('02-principal');
  await page.getByLabel(/Full legal name/).fill('Sample Principal');
  await page.getByLabel(/Parent, spouse, or guardian name/).nth(0).fill('Sample Parent');
  await page.getByLabel(/Age/).nth(0).fill('42');
  await page.getByLabel(/Address — line 1/).fill('10 Example Road');
  await page.getByLabel(/Address — line 2/).fill('Bengaluru, Karnataka');
  await page.getByRole('button', { name: 'Save and Continue' }).click();

  await expect(page.getByRole('heading', { name: 'Attorney Holder' })).toBeVisible();
  await capture('03-attorney');
  await page.getByLabel(/Full legal name/).fill('Sample Attorney');
  await page.getByLabel(/Parent, spouse, or guardian name/).nth(0).fill('Sample Guardian');
  await page.getByLabel(/Age/).nth(0).fill('39');
  await page.getByLabel(/Address — line 1/).fill('20 Example Avenue');
  await page.getByLabel(/Address — line 2/).fill('Mysuru, Karnataka');
  await page.getByRole('button', { name: 'Save and Continue' }).click();

  await expect(page.getByRole('heading', { name: 'Case & Authority' })).toBeVisible();
  await capture('04-case');
  await page.getByLabel(/Appellant name/).fill('Sample Appellant');
  await page.getByLabel(/Appeal number/).fill('Appeal No. 1/2026');
  await page.getByLabel(/Full authority name/).fill('Sample Appellate Authority');
  await page.getByLabel(/Approved short authority name/).fill('Sample Authority');
  await page.getByLabel(/Authority location/).fill('Bengaluru');
  await page.getByLabel(/Respondent number/).fill('1st');
  await page.getByLabel(/Reason the principal cannot attend/).fill('Unable to attend in person.');
  await page.getByRole('button', { name: 'Save and Continue' }).click();

  await expect(page.getByRole('heading', { name: 'Property Schedule' })).toBeVisible();
  await capture('05-property');
  await page.getByLabel(/Property number or identifier/).fill('Sample Property No. 1');
  await page.getByLabel(/Property measurement/).fill('30 x 40 feet');
  await page.getByLabel(/East boundary/).fill('Road');
  await page.getByLabel(/West boundary/).fill('Property 2');
  await page.getByLabel(/South boundary/).fill('Lane');
  await page.getByLabel(/North boundary/).fill('Property 3');
  await page.getByRole('button', { name: 'Save and Continue' }).click();

  await expect(page.getByRole('heading', { name: 'Witnesses' })).toBeVisible();
  await expect(page.getByLabel('Witness 1 Name *')).toBeVisible();
  await expect(page.getByLabel('Witness 2 Name *')).toBeVisible();
  await expect(page.getByLabel('Document client')).toBeVisible();
  await expect(page.getByLabel('Document matter')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save Draft to Vault' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save & Submit for Partner Review' })).toBeVisible();
  await page.getByLabel('Witness 1 Name *').fill('Sample Witness One');
  await page.getByLabel('Witness 2 Name *').fill('Sample Witness Two');
  await expect(preview.locator('[data-field="witnesses.witness_1_name"]')).toContainText('Sample Witness One');
  await expect(preview.locator('[data-field="witnesses.witness_2_name"]')).toContainText('Sample Witness Two');
  await capture('06-witnesses');
});
