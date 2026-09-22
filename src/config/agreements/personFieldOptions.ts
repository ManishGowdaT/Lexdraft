export interface PersonTermOption {
  value: string;
  label: string;
}

export const PERSON_HONORIFIC_OPTIONS: readonly PersonTermOption[] = [
  { value: 'Sri.', label: 'Sri.' },
  { value: 'Smt.', label: 'Smt.' },
];

export const RELATION_PREFIX_OPTIONS_DOTTED: readonly PersonTermOption[] = [
  { value: 'S/o.', label: 'S/o.' },
  { value: 'W/o.', label: 'W/o.' },
  { value: 'D/o.', label: 'D/o.' },
  { value: 'C/o.', label: 'C/o.' },
];

export const RELATION_PREFIX_OPTIONS_UNDOTTED: readonly PersonTermOption[] = [
  { value: 'S/o', label: 'S/o' },
  { value: 'W/o', label: 'W/o' },
  { value: 'D/o', label: 'D/o' },
  { value: 'C/o', label: 'C/o' },
];
