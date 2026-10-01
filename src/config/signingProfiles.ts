type SigningRoleProfile = { role: string; namePaths: string[]; optional?: boolean };

const SIGNING_PROFILES: Record<string, SigningRoleProfile[]> = {
  tpl_agreement_of_sale: [
    { role: 'Vendor', namePaths: ['vendorName'] },
    { role: 'Purchaser', namePaths: ['purchaserName'] },
    { role: 'Witness', namePaths: ['witness1Name'], optional: true },
    { role: 'Witness', namePaths: ['witness2Name'], optional: true },
  ],
  tpl_release_deed: [
    { role: 'Releasor', namePaths: ['releasors.0.name', 'releasors__0__name'] },
    { role: 'Releasee', namePaths: ['releaseeName'] },
  ],
  tpl_gift_deed: [
    { role: 'Donor', namePaths: ['donorName'] }, { role: 'Donee', namePaths: ['doneeName'] },
    { role: 'Witness', namePaths: ['witness1Name'], optional: true }, { role: 'Witness', namePaths: ['witness2Name'], optional: true },
  ],
  tpl_will: [
    { role: 'Testator', namePaths: ['testator.fullName', 'testator.full_name'] },
    { role: 'Witness', namePaths: ['witness1Name'], optional: true }, { role: 'Witness', namePaths: ['witness2Name'], optional: true },
  ],
  tpl_trust_deed: [{ role: 'Trustee', namePaths: ['trusteeSignatures.0.name', 'trustee_1.name_for_signature'] }],
  tpl_lease_agreement: [
    { role: 'Lessor', namePaths: ['lessor.fullName', 'lessorDetails'] }, { role: 'Lessee', namePaths: ['lessee.fullName', 'lesseeDetails'] },
  ],
  tpl_mortgage_deed: [
    { role: 'Mortgagor', namePaths: ['mortgagor.fullName', 'mortgagor.full_name'] },
    { role: 'Mortgagee', namePaths: ['mortgagee.fullName', 'mortgagee.full_name'] },
  ],
  tpl_rental: [
    { role: 'Landlord', namePaths: ['landlordName'] }, { role: 'Tenant', namePaths: ['tenantName'] },
    { role: 'Guarantor', namePaths: ['guarantorName'], optional: true },
  ],
};

function parseObject(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'string') return value && typeof value === 'object' ? value as Record<string, unknown> : null;
  try { const parsed: unknown = JSON.parse(value); return parsed && typeof parsed === 'object' ? parsed as Record<string, unknown> : null; } catch { return null; }
}

function readPath(source: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((value, part) => value && typeof value === 'object' ? (value as Record<string, unknown>)[part] : undefined, source);
}

export function getSigningParties(templateId: string, variables: Record<string, string> = {}): { role: string; name: string }[] {
  const hasSpecialPowerFields = Object.keys(variables).some((key) => key.startsWith('principal.') || key.startsWith('principal__'));
  const profiles = SIGNING_PROFILES[templateId] || (hasSpecialPowerFields ? [
    { role: 'Principal', namePaths: ['principal.full_name', 'principalName'] },
    { role: 'Attorney-in-Fact', namePaths: ['attorney.full_name', 'attorneyName'] },
    { role: 'Witness', namePaths: ['witness1Name', 'witnesses.witness_1_name'], optional: true },
    { role: 'Witness', namePaths: ['witness2Name', 'witnesses.witness_2_name'], optional: true },
  ] : []);
  const roots = [variables, ...Object.values(variables).map(parseObject).filter((value): value is Record<string, unknown> => !!value)];
  return profiles.flatMap((profile) => {
    const raw = profile.namePaths.map((path) => roots.map((root) => readPath(root, path)).find((value) => typeof value === 'string' && value.trim())).find(Boolean);
    const name = typeof raw === 'string' ? raw.trim() : '';
    return profile.optional && !name ? [] : [{ role: profile.role, name }];
  });
}

