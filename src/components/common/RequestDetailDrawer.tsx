import React from 'react';
import { X } from 'lucide-react';

/** Native modal semantics provide focus containment and an inert background. */
export function RequestDetailDrawer({ open, busy, onClose, children }: {
  open: boolean; busy: boolean; onClose: () => void; children: React.ReactNode;
}) {
  const dialog = React.useRef<HTMLDialogElement>(null);
  const heading = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => {
    const node = dialog.current;
    if (open && !node?.open) { node?.showModal(); heading.current?.focus(); }
    if (!open && node?.open) node.close();
    const previous = document.body.style.overflow;
    if (open) document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [open]);
  return <dialog ref={dialog} aria-labelledby="request-drawer-heading" aria-busy={busy}
    onKeyDown={event => {
      if (event.key !== 'Tab') return;
      const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex]'))
        .filter(node => node.tabIndex >= 0 && !node.matches(':disabled') && node.getClientRects().length > 0);
      const first = controls[0], last = controls.at(-1);
      if (!first) { event.preventDefault(); heading.current?.focus(); }
      else if (event.shiftKey && (document.activeElement === first || document.activeElement === heading.current)) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }}
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
    className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-3xl border-0 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/40 dark:bg-slate-900 dark:text-slate-100">
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
        <div><p className="text-xs font-medium text-slate-500 dark:text-slate-400">Client requests / Review</p><h2 ref={heading} tabIndex={-1} id="request-drawer-heading" className="mt-1 text-lg font-semibold outline-none">Request details</h2></div>
        <button type="button" disabled={busy} onClick={onClose} aria-label="Close request details" className="grid size-11 shrink-0 place-items-center rounded-lg border border-slate-200 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-sky-700 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"><X size={20} aria-hidden="true" /></button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">{children}</div>
    </div>
  </dialog>;
}
