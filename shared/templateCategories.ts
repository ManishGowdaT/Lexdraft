/** Categories derived from trusted template metadata; never accept a client-supplied access category. */
export const GENERATOR_CATEGORY_ORDER = [
  'Real Estate', 'Trusts & Estates', 'Affidavits', 'Power of Attorney',
  'Corporate', 'IP & Tech', 'Employment', 'Litigation', 'General',
] as const;

export const AGREEMENT_GENERATOR_CATEGORIES: Readonly<Record<string, string>> = {
  tpl_agreement_of_sale: 'Real Estate',
  tpl_gift_deed: 'Real Estate',
  tpl_lease_agreement: 'Real Estate',
  tpl_release_deed: 'Real Estate',
  tpl_house_rental: 'Real Estate',
  tpl_simple_mortgage_deed: 'Real Estate',
  tpl_trust_deed: 'Trusts & Estates',
  tpl_will: 'Trusts & Estates',
  tpl_spa: 'Power of Attorney',
};

const categoryKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
const aliases = new Map<string, string>(GENERATOR_CATEGORY_ORDER.map(category => [categoryKey(category), category]));
aliases.set('realestateagreements', 'Real Estate');
aliases.set('intellectualproperty', 'IP & Tech');
aliases.set('ipandtech', 'IP & Tech');
aliases.set('trustsandestates', 'Trusts & Estates');
aliases.set('affidavit', 'Affidavits');
aliases.set('powersofattorney', 'Power of Attorney');

export function generatorCategory(template: { id: string; name?: string; category?: string | null; documentType?: string | null }): string {
  const known = Object.hasOwn(AGREEMENT_GENERATOR_CATEGORIES, template.id) ? AGREEMENT_GENERATOR_CATEGORIES[template.id] : undefined;
  if (known) return known;
  const documentType = template.documentType?.toLowerCase();
  const name = (template.name || '').replace(/[_-]+/g, ' ');
  // Uploaded DOCX templates often retain General metadata. Recognize these
  // explicit document families without changing their persisted classification.
  if (documentType === 'special_power_of_attorney' || documentType === 'general_power_of_attorney'
    || /\bpowers?\s+of\s+attorney\b/i.test(name)) return 'Power of Attorney';
  if (documentType === 'affidavit' || /\baffidavits?\b/i.test(name)) return 'Affidavits';
  const value = template.category?.trim() || 'General';
  return aliases.get(categoryKey(value)) || value;
}

function compareCategories(a: string, b: string): number {
  const rank = (value: string) => {
    const index = GENERATOR_CATEGORY_ORDER.findIndex(category => category === value);
    return index < 0 ? GENERATOR_CATEGORY_ORDER.length : index;
  };
  return rank(a) - rank(b) || a.localeCompare(b, 'en', { sensitivity: 'base' });
}

export function generatorCategoryTabs(cards: { category: string }[]): string[] {
  return ['All', ...new Set([...GENERATOR_CATEGORY_ORDER, ...cards.map(card => card.category)])]
    .sort((a, b) => a === b ? 0 : a === 'All' ? -1 : b === 'All' ? 1 : compareCategories(a, b));
}

export function compareGeneratorCards(a: { category: string; title: string; id: string }, b: { category: string; title: string; id: string }): number {
  return compareCategories(a.category, b.category)
    || a.title.localeCompare(b.title, 'en', { sensitivity: 'base', numeric: true })
    || a.id.localeCompare(b.id);
}

export type TemplateAccessMode = 'ALL' | 'SELECTED' | 'NONE';
export function templateCategoryKey(category: string): string {
  const canonical = GENERATOR_CATEGORY_ORDER.find(label => label === category);
  return canonical ? canonical.toLowerCase().replace(/ & /g, '_').replace(/ /g, '_') : 'custom:' + category.normalize('NFC').trim().toLowerCase();
}
export function templateIsAllowed(access: { templateAccessMode?: string; templateCategoryKeys?: string[] }, template: Parameters<typeof generatorCategory>[0]): boolean {
  return access.templateAccessMode === 'ALL' || access.templateAccessMode === 'SELECTED'
    && Array.isArray(access.templateCategoryKeys) && access.templateCategoryKeys.includes(templateCategoryKey(generatorCategory(template)));
}
