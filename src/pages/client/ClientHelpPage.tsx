import React from 'react';
import { ArrowRight, ChevronDown, FileQuestion, KeyRound, MailQuestion, Search, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router';
import type { LucideIcon } from 'lucide-react';
import { ClientPageHeader } from '../../components/client/ClientPrimitives';

const helpTopics: { title: string; description: string; icon: LucideIcon; to?: string; linkLabel?: string }[] = [
  {
    title: 'I cannot see a matter or document',
    description: 'Only information specifically shared with your account is shown. Contact your legal team if you expected to see an item here.',
    icon: FileQuestion,
    to: '/client/matters',
    linkLabel: 'Open shared matters',
  },
  {
    title: 'I need to change my sign-in details',
    description: 'Use Account settings to request a password reset. Ask your legal team to help with name or email corrections.',
    icon: KeyRound,
    to: '/client/account',
    linkLabel: 'Open account settings',
  },
  {
    title: 'I need to contact someone',
    description: 'Use the contact details your legal team provided. In-workspace messaging and support tickets are not available here.',
    icon: MailQuestion,
  },
  {
    title: 'My request needs more information',
    description: 'Open My requests, read the Partner message, and choose Provide information. Your answers stay in the form if sending fails so you can retry.',
    icon: FileQuestion,
    to: '/client/requests',
    linkLabel: 'Open my requests',
  },
  {
    title: 'How do I review or sign a document?',
    description: 'Open Your next steps to find reviews and signing assigned to you. Read the exact released version before acting. Viewing a document does not mean you have approval or signing authority.',
    icon: ShieldCheck,
    to: '/client',
    linkLabel: 'Open workspace overview',
  },
  {
    title: 'Where are my payments and delivery updates?',
    description: 'Open the related matter for recorded payment and delivery status. Available payment actions appear within the released document. A pending payment is not a confirmed payment; simulated records are labeled.',
    icon: FileQuestion,
    to: '/client/matters',
    linkLabel: 'Open shared matters',
  },
];

export const ClientHelpPage: React.FC = () => {
  const [query, setQuery] = React.useState('');
  const visibleTopics = helpTopics.filter(topic => `${topic.title} ${topic.description}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <div className="client-help-page mx-auto w-full space-y-6">
  <ClientPageHeader eyebrow="Help and guidance" title="A little clarity, whenever you need it." subtitle="Find your next step for requests, shared documents, signing and account access." />

  <label className="client-help-search"><Search size={17} aria-hidden="true" /><span className="sr-only">Search help topics</span><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search help topics…" /></label>

  <section className="overflow-hidden rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-pure-white)]" aria-label="Help topics">
    {visibleTopics.map(({ title, description, icon: Icon, to, linkLabel }, index) => <article key={title} className={`client-help-topic flex gap-4 p-5 sm:p-6 ${index > 0 ? 'border-t border-[var(--color-stone-border)]' : ''}`}>
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--color-paper-mist)] text-[var(--color-cyan-edge)]"><Icon size={18} aria-hidden="true" /></span>
      <div className="min-w-0">
        <details className="client-help-disclosure">
          <summary><span>{title}</span><ChevronDown size={17} aria-hidden="true" /></summary>
          <p className="mt-2 text-sm leading-6 text-[var(--color-warm-gray)]">{description}</p>
          {to && <Link to={to} className="mt-3 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[var(--color-cyan-edge)] hover:underline">{linkLabel} <ArrowRight size={15} aria-hidden="true" /></Link>}
        </details>
      </div>
    </article>)}
    {!visibleTopics.length && <div className="client-help-no-results"><h2>No matching help topics</h2><p>Try a different search term.</p></div>}
  </section>

  <aside className="client-help-privacy-note flex items-start gap-3 rounded-xl border border-[var(--color-stone-border)] bg-[var(--color-paper-mist)] p-5">
    <ShieldCheck size={18} className="mt-0.5 shrink-0 text-[var(--color-cyan-edge)]" aria-hidden="true" />
    <p className="text-sm leading-6 text-[var(--color-warm-gray)]">Your workspace only displays matters and document versions your legal team has shared with your account.</p>
  </aside>
</div>;
};
