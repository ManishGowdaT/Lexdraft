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
    { role: 'Witness', namePaths: ['witnesses.witness1Name', 'witness1Name'], optional: true },
  ],
  tpl_trust_deed: [
    { role: 'Author of the Trust', namePaths: ['author1.fullName', 'author1.full_name'] },
    { role: 'Trustee', namePaths: ['trusteeSignatures.0.name', 'trustee_1.name_for_signature'] },
    { role: 'Witness', namePaths: ['witnesses.0.name', 'witness_1.name'], optional: true },
  ],
  tpl_lease_agreement: [
    { role: 'Lessor', namePaths: ['lessor.fullName', 'lessorDetails'] }, { role: 'Lessee', namePaths: ['lessee.fullName', 'lesseeDetails'] },
    { role: 'Witness', namePaths: [], optional: true },
  ],
  tpl_mortgage_deed: [
    { role: 'Mortgagor', namePaths: ['mortgagor.fullName', 'mortgagor.full_name'] },
    { role: 'Mortgagee', namePaths: ['mortgagee.fullName', 'mortgagee.full_name'] },
    { role: 'Witness', namePaths: ['witnesses.witness1Name', 'witnesses.witness1_name'], optional: true },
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
  const specialPowerState = parseObject(variables.special_power_of_attorney_state);
  if (specialPowerState) {
    const partyNames = (rows: unknown, fallback: unknown): string[] => {
      const source = Array.isArray(rows) && rows.length ? rows : Array.isArray(fallback) ? fallback : [fallback];
      return source.flatMap((party: unknown) => {
        if (!party || typeof party !== 'object') return [];
        const row = party as { name?: unknown; fullName?: unknown };
        const name = typeof row.name === 'string' ? row.name : row.fullName;
        return typeof name === 'string' && name.trim() ? [name.trim()] : [];
      });
    };
    const principals = partyNames(specialPowerState.principalEntries, { fullName: specialPowerState.principalName });
    const attorneys = partyNames(specialPowerState.attorneyEntries, { fullName: specialPowerState.attorneyName });
    const witnesses = partyNames(specialPowerState.witnessEntries, [specialPowerState.witness1Name, specialPowerState.witness2Name].map((name, index) => ({ id: `legacy-${index}`, name })));
    return [
      ...principals.map(name => ({ role: 'Principal', name })),
      ...attorneys.map(name => ({ role: 'Attorney-in-Fact', name })),
      ...witnesses.map(name => ({ role: 'Witness', name })),
    ];
  }
  return profiles.flatMap((profile) => {
    if (templateId === 'tpl_lease_agreement' && (profile.role === 'Lessor' || profile.role === 'Lessee')) {
      const key = profile.role === 'Lessor' ? 'lessors' : 'lessees';
      let collection: unknown = variables[key];
      if (typeof collection === 'string') {
        try { collection = JSON.parse(collection) as unknown; } catch { collection = undefined; }
      }
      if (Array.isArray(collection) && collection.length) {
        const named = collection.flatMap((party: unknown) => {
          if (!party || typeof party !== 'object') return [];
          const name = (party as { fullName?: unknown }).fullName;
          return typeof name === 'string' && name.trim() ? [{ role: profile.role, name: name.trim() }] : [];
        });
        if (named.length) return named;
      }
    }
    if (templateId === 'tpl_lease_agreement' && profile.role === 'Witness') {
      let collection: unknown = variables.witnesses;
      if (typeof collection === 'string') {
        try { collection = JSON.parse(collection) as unknown; } catch { collection = undefined; }
      }
      if (Array.isArray(collection)) return collection.flatMap((witness: unknown) => {
        if (!witness || typeof witness !== 'object') return [];
        const name = (witness as { name?: unknown }).name;
        return typeof name === 'string' && name.trim() ? [{ role: profile.role, name: name.trim() }] : [];
      });
    }
    if (templateId === 'tpl_will' && profile.role === 'Witness') {
      const state = parseObject(variables.will_state);
      if (state) {
        const legacyWitnesses = parseObject(state.witnesses);
        const rows: unknown[] = Array.isArray(state.witnessEntries) && state.witnessEntries.length
          ? state.witnessEntries
          : [legacyWitnesses?.witness1Name, legacyWitnesses?.witness2Name].map(name => ({ name }));
        return rows.flatMap((witness: unknown) => {
          if (!witness || typeof witness !== 'object') return [];
          const row = witness as { name?: unknown; witness1Name?: unknown; witness2Name?: unknown };
          const name = typeof row.name === 'string' ? row.name : '';
          return name.trim() ? [{ role: profile.role, name: name.trim() }] : [];
        });
      }
      const legacyNames = roots.flatMap(root => [root.witness1Name, root.witness2Name]
        .filter((name): name is string => typeof name === 'string' && Boolean(name.trim())));
      return legacyNames.map(name => ({ role: profile.role, name: name.trim() }));
    }
    if (templateId === 'tpl_trust_deed') {
      const state = parseObject(variables.trust_deed_state);
      if (profile.role === 'Author of the Trust') {
        const rows = Array.isArray(state?.authors) && state.authors.length
          ? state.authors
          : [state?.author1, state?.author2];
        const named = rows.flatMap((author: unknown) => {
          if (!author || typeof author !== 'object') return [];
          const name = (author as { fullName?: unknown }).fullName;
          return typeof name === 'string' && name.trim() ? [{ role: profile.role, name: name.trim() }] : [];
        });
        if (state) return named;
      }
      if (profile.role === 'Trustee') {
        const rows = Array.isArray(state?.trustees) ? state.trustees : Array.isArray(state?.trusteeSignatures) ? state.trusteeSignatures : [];
        const named = rows.flatMap((trustee: unknown) => {
          if (!trustee || typeof trustee !== 'object') return [];
          const name = (trustee as { name?: unknown }).name;
          return typeof name === 'string' && name.trim() ? [{ role: profile.role, name: name.trim() }] : [];
        });
        if (state) return named;
      }
      if (profile.role === 'Witness') {
        const rows = Array.isArray(state?.witnessEntries) ? state.witnessEntries : Array.isArray(state?.witnesses) ? state.witnesses : [];
        const named = rows.flatMap((witness: unknown) => {
          if (!witness || typeof witness !== 'object') return [];
          const name = (witness as { name?: unknown }).name;
          return typeof name === 'string' && name.trim() ? [{ role: profile.role, name: name.trim() }] : [];
        });
        if (state) return named;
      }
    }
    if (templateId === 'tpl_mortgage_deed' && (profile.role === 'Mortgagor' || profile.role === 'Mortgagee')) {
      const collectionKey = profile.role === 'Mortgagor' ? 'mortgagors' : 'mortgagees';
      const serialized = variables[collectionKey];
      let collection: unknown = serialized;
      if (typeof serialized === 'string') {
        try { collection = JSON.parse(serialized) as unknown; } catch { collection = undefined; }
      }
      if (Array.isArray(collection)) {
        const parties = collection.flatMap((party: unknown) => {
          if (!party || typeof party !== 'object') return [];
          const row = party as { fullName?: unknown; full_name?: unknown };
          const name = typeof row.fullName === 'string' ? row.fullName : row.full_name;
          return typeof name === 'string' && name.trim() ? [{ role: profile.role, name: name.trim() }] : [];
        });
        if (parties.length) return parties;
      }
    }
    if (templateId === 'tpl_mortgage_deed' && profile.role === 'Witness') {
      const serialized = variables.witnessEntries;
      let collection: unknown = serialized;
      if (typeof serialized === 'string') {
        try { collection = JSON.parse(serialized) as unknown; } catch { collection = undefined; }
      }
      if (Array.isArray(collection)) {
        const parties = collection.flatMap((witness: unknown) => {
          if (!witness || typeof witness !== 'object') return [];
          const name = (witness as { name?: unknown }).name;
          return typeof name === 'string' && name.trim() ? [{ role: profile.role, name: name.trim() }] : [];
        });
        if (parties.length) return parties;
      }
      const legacyWitnesses = roots.flatMap(root => [root.witness1Name, root.witness2Name, root.witness1_name, root.witness2_name]
        .filter((name): name is string => typeof name === 'string' && Boolean(name.trim())));
      return legacyWitnesses.map(name => ({ role: profile.role, name: name.trim() }));
    }
    if (templateId === 'tpl_gift_deed' && (profile.role === 'Donor' || profile.role === 'Donee')) {
      const collectionKey = profile.role === 'Donor' ? 'donors' : 'donees';
      const serialized = variables[collectionKey];
      let collection: unknown = serialized;
      if (typeof serialized === 'string') {
        try { collection = JSON.parse(serialized) as unknown; } catch { collection = undefined; }
      }
      if (Array.isArray(collection)) {
        const parties = collection.flatMap((party: unknown) => {
          if (!party || typeof party !== 'object') return [];
          const name = (party as { name?: unknown }).name;
          return typeof name === 'string' && name.trim() ? [{ role: profile.role, name: name.trim() }] : [];
        });
        if (parties.length) return parties;
      }
    }
    if (templateId === 'tpl_release_deed' && profile.role === 'Releasee') {
      const serialized = variables.releasees;
      let collection: unknown = serialized;
      if (typeof serialized === 'string') {
        try { collection = JSON.parse(serialized) as unknown; } catch { collection = undefined; }
      }
      if (Array.isArray(collection)) {
        const parties = collection.flatMap((party: unknown) => {
          if (!party || typeof party !== 'object') return [];
          const name = (party as { name?: unknown }).name;
          return typeof name === 'string' && name.trim() ? [{ role: profile.role, name: name.trim() }] : [];
        });
        if (parties.length) return parties;
      }
    }
    if (templateId === 'tpl_agreement_of_sale' && (profile.role === 'Vendor' || profile.role === 'Purchaser')) {
      const collectionKey = profile.role === 'Vendor' ? 'vendors' : 'purchasers';
      const serialized = variables[collectionKey];
      let collection: unknown = serialized;
      if (typeof serialized === 'string') {
        try { collection = JSON.parse(serialized) as unknown; } catch { collection = undefined; }
      }
      if (Array.isArray(collection)) {
        const parties = collection.flatMap((party: unknown) => {
          if (!party || typeof party !== 'object') return [];
          const name = (party as { name?: unknown }).name;
          return typeof name === 'string' && name.trim() ? [{ role: profile.role, name: name.trim() }] : [];
        });
        if (parties.length) return parties;
      }
    }
    const raw = profile.namePaths.map((path) => roots.map((root) => readPath(root, path)).find((value) => typeof value === 'string' && value.trim())).find(Boolean);
    const name = typeof raw === 'string' ? raw.trim() : '';
    return profile.optional && !name ? [] : [{ role: profile.role, name }];
  });
}

