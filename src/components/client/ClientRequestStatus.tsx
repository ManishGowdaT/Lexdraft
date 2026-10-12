import React from 'react';

const statusCopy: Record<string, { label: string; detail: string; tone: string }> = {
  SUBMITTED: {
    label: 'Submitted',
    detail: 'Your request is in the Partner inbox for review.',
    tone: 'border-[var(--color-stone-border)] bg-[var(--color-paper-mist)] text-[var(--color-ink-black)]'
  },
  UNDER_REVIEW: {
    label: 'Under review',
    detail: 'A Partner is reviewing your request.',
    tone: 'border-[var(--color-stone-border)] bg-[color-mix(in_srgb,var(--color-cyan-signal)_10%,var(--color-pure-white))] text-[var(--color-cyan-edge)] dark:text-[var(--color-cyan-signal)]'
  },
  NEEDS_INFORMATION: {
    label: 'Your response needed',
    detail: 'The Partner needs more information. Open this request to reply.',
    tone: 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100'
  },
  CONVERTED: {
    label: 'Accepted',
    detail: 'Your matter is set up. Open it to follow progress and next steps.',
    tone: 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100'
  },
  ACCEPTED: {
    label: 'Accepted',
    detail: 'Your matter is being set up by the legal team.',
    tone: 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100'
  },
  REJECTED: {
    label: 'Closed',
    detail: 'The Partner has closed this request. Review their message for details.',
    tone: 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-100'
  },
  WITHDRAWN: {
    label: 'Withdrawn',
    detail: 'This request is no longer active.',
    tone: 'border-[var(--color-stone-border)] bg-[var(--color-paper-mist)] text-[var(--color-warm-gray)]'
  }
};

export const ClientRequestStatus: React.FC<{ status: string; compact?: boolean }> = ({ status, compact = false }) => {
  const copy = statusCopy[status] ?? {
    label: status.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, character => character.toUpperCase()),
    detail: 'Check this request for the latest information.',
    tone: 'border-[var(--color-stone-border)] bg-[var(--color-paper-mist)] text-[var(--color-ink-black)]'
  };

  const statusClass = status.toLowerCase().replaceAll('_', '-');
  return <div className={`client-request-status client-request-status-${statusClass} min-w-0`}>
    <span className={`inline-flex w-fit items-center rounded-full border px-3 py-1.5 text-xs font-semibold ${copy.tone}`}>{copy.label}</span>
    {!compact && <p className="mt-2 text-sm leading-5 text-[var(--color-warm-gray)]">{copy.detail}</p>}
  </div>;
};
