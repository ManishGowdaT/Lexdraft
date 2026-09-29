import { describe, expect, it } from 'vitest';
import { getLegacyRedirect, getNavTabFromPath, getPathForTab, getSafeReturnTo } from '../../src/routing';

describe('application route mapping', () => {
  it('maps every primary workspace section to its existing view', () => {
    const sections = [
      ['/partner-dashboard', 'boss_dashboard'],
      ['/my-workbench', 'employee_dashboard'],
      ['/lawyer-workbench', 'lawyer_workbench'],
      ['/template-studio', 'template_studio'],
      ['/document-generator', 'document_generator'],
      ['/document-vault', 'documents'],
      ['/payments-delivery', 'payments_delivery'],
      ['/workflow-kanban', 'workflow'],
      ['/activity-logs', 'activity'],
      ['/firm-analytics', 'analytics'],
      ['/settings', 'settings'],
    ] as const;

    for (const [path, tab] of sections) expect(getNavTabFromPath(path)).toBe(tab);
  });

  it('nests every guided wizard under Document Generator', () => {
    const wizardRoutes = [
      ['/document-generator/house-rental-wizard', 'house_rental_wizard'],
      ['/document-generator/agreement-of-sale-wizard', 'agreement_of_sale_wizard'],
      ['/document-generator/release-deed-wizard', 'release_deed_wizard'],
      ['/document-generator/gift-deed-wizard', 'gift_deed_wizard'],
      ['/document-generator/mortgage-deed-wizard', 'mortgage_deed_wizard'],
      ['/document-generator/trust-deed-wizard', 'trust_deed_wizard'],
      ['/document-generator/will-wizard', 'will_wizard'],
      ['/document-generator/lease-agreement-wizard', 'lease_agreement_wizard'],
      ['/document-generator/special-power-of-attorney-wizard', 'special_power_of_attorney_wizard'],
    ] as const;

    for (const [path, tab] of wizardRoutes) {
      expect(getNavTabFromPath(path)).toBe(tab);
      expect(getLegacyRedirect(`/${path.split('/').at(-1)}`)).toBe(path);
      expect(getLegacyRedirect(`/${path.split('/').at(-1)}/`)).toBe(path);
    }
  });

  it('maps document and template detail URLs back to their owning views', () => {
    expect(getNavTabFromPath('/document-vault/doc_101')).toBe('documents');
    expect(getNavTabFromPath('/document-vault/doc_101/edit')).toBe('document_editor');
    expect(getNavTabFromPath('/template-studio/review/tpl_rental')).toBe('template_partner_review');
    expect(getPathForTab('document_editor', { documentId: 'doc_101' })).toBe('/document-vault/doc_101/edit');
    expect(getPathForTab('template_partner_review', { templateId: 'tpl_rental' })).toBe('/template-studio/review/tpl_rental');
  });

  it('keeps task IDs in wizard URLs and rejects unsafe route segments', () => {
    expect(getPathForTab('house_rental_wizard', { taskId: 'task_201' }))
      .toBe('/document-generator/house-rental-wizard?taskId=task_201');
    expect(getNavTabFromPath('/document-vault/%2Fadmin')).toBeNull();
    expect(getNavTabFromPath('/template-studio/review/%5Cadmin')).toBeNull();
  });
});

describe('post-login return URL validation', () => {
  it('accepts known same-origin paths and preserves only a safe task ID', () => {
    expect(getSafeReturnTo('/document-generator/house-rental-wizard?taskId=task_201&token=secret#step-3'))
      .toBe('/document-generator/house-rental-wizard?taskId=task_201');
    expect(getSafeReturnTo('/document-vault/doc_101/edit')).toBe('/document-vault/doc_101/edit');
    expect(getSafeReturnTo('/house-rental-wizard?taskId=task_201'))
      .toBe('/document-generator/house-rental-wizard?taskId=task_201');
  });

  it('rejects external, protocol-relative, auth-token, and unknown destinations', () => {
    expect(getSafeReturnTo('https://attacker.example/document-generator')).toBeNull();
    expect(getSafeReturnTo('//attacker.example/document-generator')).toBeNull();
    expect(getSafeReturnTo('/reset-password/private-token')).toBeNull();
    expect(getSafeReturnTo('/unknown/private')).toBeNull();
    expect(getSafeReturnTo('/document-generator?taskId=bad%2Fvalue')).toBe('/document-generator');
  });
});
