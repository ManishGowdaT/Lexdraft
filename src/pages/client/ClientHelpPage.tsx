import React from 'react';
import { ArrowRight, FileQuestion, KeyRound, MailQuestion, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router';

const helpTopics = [
  {
    title: 'I cannot see a matter or document',
    description: 'Only information specifically shared with your account is shown. Contact your legal team if you expected to see an item here.',
    icon: FileQuestion,
  },
  {
    title: 'I need to change my sign-in details',
    description: 'Use Account settings to request a password reset. Ask your legal team to help with name or email corrections.',
    icon: KeyRound,
  },
  {
    title: 'I need to contact someone',
    description: 'Use the contact details your legal team provided. In-workspace messaging and support tickets are not available here.',
    icon: MailQuestion,
  },
];

export const ClientHelpPage: React.FC = () => <div className="mx-auto max-w-4xl space-y-8">
  <header className="max-w-2xl border-b border-[var(--color-stone-border)] pb-6">
    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--color-cyan-edge)]">Client support</p>
    <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Help</h1>
    <p className="mt-3 text-base leading-7 text-[var(--color-warm-gray)]">Guidance for using your secure Client workspace.</p>
  </header>

  <section className="overflow-hidden rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-pure-white)]" aria-label="Help topics">
    {helpTopics.map(({ title, description, icon: Icon }, index) => <article key={title} className={`flex gap-4 p-5 sm:p-6 ${index > 0 ? 'border-t border-[var(--color-stone-border)]' : ''}`}>
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--color-paper-mist)] text-[var(--color-cyan-edge)]"><Icon size={18} aria-hidden="true" /></span>
      <div className="min-w-0">
        <h2 className="text-base font-semibold sm:text-lg">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-[var(--color-warm-gray)]">{description}</p>
        {index === 1 && <Link to="/client/account" className="mt-3 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[var(--color-cyan-edge)] hover:underline">Open account settings <ArrowRight size={15} aria-hidden="true" /></Link>}
      </div>
    </article>)}
  </section>

  <aside className="flex items-start gap-3 rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-paper-mist)] p-5">
    <ShieldCheck size={18} className="mt-0.5 shrink-0 text-[var(--color-cyan-edge)]" aria-hidden="true" />
    <p className="text-sm leading-6 text-[var(--color-warm-gray)]">Your workspace only displays matters and document versions your legal team has shared with your account.</p>
  </aside>
</div>;
