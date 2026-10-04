import React from 'react';
import { Link } from 'react-router';
import { ArrowLeft, MailQuestion } from 'lucide-react';

export const ClientHelpPage: React.FC = () => <div className="mx-auto max-w-3xl space-y-7">
  <section><p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-800 dark:text-sky-300">Support</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Help</h1><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">Guidance for using your secure Client workspace.</p></section>
  <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
    <div><h2 className="font-semibold">I cannot see a matter or document</h2><p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">Only information specifically shared with your account is shown. Contact your legal team if you expected to see an item here.</p></div>
    <div><h2 className="font-semibold">I need to change my sign-in details</h2><p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">Use Account settings to request a password reset. Ask your legal team to help with name or email corrections.</p><Link to="/client/account" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-sky-800 hover:underline dark:text-sky-300">Open account settings <ArrowLeft className="rotate-180" size={15} aria-hidden="true" /></Link></div>
    <div><h2 className="font-semibold">I need to contact someone</h2><p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">Use the contact details your legal team provided. In-workspace messaging and support tickets are not available here.</p><MailQuestion className="mt-3 text-slate-500" size={20} aria-hidden="true" /></div>
  </section>
</div>;
