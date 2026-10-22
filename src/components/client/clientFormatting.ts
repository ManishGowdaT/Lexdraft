export const clientDate = (value?: string | null) => value && Number.isFinite(Date.parse(value))
  ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value)) : 'Not shared';

/** Display only. Keep the source timestamp and the viewer's local time zone. */
export const clientDateTime = (value?: string | null) => value && Number.isFinite(Date.parse(value))
  ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(value)) : 'Not shared';

/** Never rewrite identifiers or search values; omit meaningless internal placeholders in display. */
export function clientMatterReference(value?: string | null) {
  const code = value?.trim() || '';
  return /^(?=.*[a-z])(?=.*[1-9])[a-z\d]+(?:[-/][a-z\d]+)+$/i.test(code) ? `Reference ${code}` : 'Shared agreement';
}

export function clientServiceDescription(description?: string | null) {
  const text = description?.trim() || '';
  return !text || /^this\s+is\b/i.test(text)
    ? 'Share the details your legal team needs to review your request and prepare this document.'
    : text;
}

export const clientStatusLabel = (value?: string | null) => {
  const label = value?.trim().replaceAll('_', ' ').toLowerCase() || 'Not shared';
  return label.charAt(0).toUpperCase() + label.slice(1);
};
