import React from 'react';
import { Check, ChevronLeft, ChevronRight, ClipboardCheck } from 'lucide-react';
import type { IntakeAnswers } from '../../../shared/clientIntake/submission';
import { IntakeFormFields, type IntakeFormField, type IntakePartyUploadTarget } from './IntakeFormFields';
import { intakeSections, sectionProgress } from './intakePresentation';
import { validatePublicIntake } from './intakeFormPolicy';
import { IntakeActionBar } from './IntakeActionBar';

const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-sky-700 disabled:opacity-50 dark:border-slate-600';
export function ClientIntakeWorkspace({ fields, answers, onChange, phone, onPhone, request, disabled, showErrors, onReview, onSave, saveDisabled, dirty, jump, renderPartyUpload }: {
  fields: IntakeFormField[]; answers: IntakeAnswers; onChange: (v: IntakeAnswers) => void;
  phone: string; onPhone: (v: string) => void; request: boolean; disabled: boolean; showErrors: boolean;
  onReview: () => void; onSave: () => void; saveDisabled: boolean; dirty: boolean;
  jump?: { id: string };
  renderPartyUpload?: (target: IntakePartyUploadTarget) => React.ReactNode;
}) {
  const sections = intakeSections(fields, answers);
  const steps = [...sections.map(s => ({ id: s.id, title: s.title })), ...(!request ? [{ id: '__contact', title: 'Contact details' }] : [])];
  const [selected, setSelected] = React.useState(jump?.id ?? '');
  const active = steps.find(s => s.id === selected) ?? steps[0];
  const index = steps.findIndex(s => s.id === active?.id);
  const section = sections.find(s => s.id === active?.id);
  const heading = React.useRef<HTMLHeadingElement>(null);
  const [navigated, setNavigated] = React.useState(false);
  React.useEffect(() => { if (jump) { setSelected(jump.id); setNavigated(true); } }, [jump]);
  React.useEffect(() => { if (navigated) { heading.current?.focus({ preventScroll: true }); heading.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' }); } }, [active?.id, navigated]);
  const go = (id: string) => { setSelected(id); setNavigated(true); };
  const errors = showErrors ? validatePublicIntake(fields, answers) : [];
  const contactInvalid = showErrors && !/^\+?[0-9]{7,15}$/.test(phone.replace(/[\s()-]/g, ''));
  const unfinished = steps.filter(step => {
    const group = sections.find(s => s.id === step.id);
    return group ? validatePublicIntake(group.fields, answers).length > 0 : !/^\+?[0-9]{7,15}$/.test(phone.replace(/[\s()-]/g, ''));
  });
  const ready = steps.length - unfinished.length;
  return <div className="min-w-0 space-y-4">
    <div className="space-y-3 rounded-lg bg-slate-50 px-4 py-3 text-sm dark:bg-slate-800/60"><div className="flex flex-wrap items-center justify-between gap-2"><span>Section {Math.max(1, index + 1)} of {Math.max(1, steps.length)} · {ready} ready for review</span><span className="text-xs text-slate-500 dark:text-slate-400">{unfinished.length} sections still need information</span></div><div role="progressbar" aria-label="Sections ready for review" aria-valuemin={0} aria-valuemax={Math.max(1, steps.length)} aria-valuenow={ready} aria-valuetext={`${ready} of ${steps.length} sections ready for review`} className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"><div className="h-full bg-sky-700" style={{ width: `${steps.length ? ready / steps.length * 100 : 0}%` }} /></div><p className="text-xs text-slate-500">{request ? 'Move between sections, then review and send your correction.' : 'Save draft keeps your answers private. Review and Send request when you want your legal team to receive them.'}</p>{unfinished.length > 0 && <button type="button" disabled={disabled} className="min-h-11 text-left font-semibold text-sky-800 underline dark:text-sky-200" onClick={() => go(unfinished.find(step => steps.indexOf(step) > index)?.id ?? unfinished[0].id)}>Find next unfinished section</button>}</div>
    <div className="grid min-w-0 gap-5 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <nav aria-label="Agreement sections" className="min-w-0">
        <label className="block text-sm font-medium lg:hidden">Jump to section<select aria-label="Jump to section" value={active?.id ?? ''} disabled={disabled} onChange={e => go(e.target.value)} className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-transparent px-3 dark:border-slate-600">{steps.map((step, i) => <option key={step.id} value={step.id}>{i + 1}. {step.title}</option>)}</select></label>
        <ol className="hidden space-y-1 lg:block">{steps.map((step, i) => {
          const group = sections.find(s => s.id === step.id);
          const progress = group ? sectionProgress(group.fields, answers) : { answered: phone.trim() ? 1 : 0, total: 1 };
          const missing = group ? validatePublicIntake(group.fields, answers).length : /^\+?[0-9]{7,15}$/.test(phone.replace(/[\s()-]/g, '')) ? 0 : 1;
          const invalid = showErrors && missing > 0;
          return <li key={step.id}><button type="button" disabled={disabled} aria-current={active?.id === step.id ? 'step' : undefined} onClick={() => go(step.id)} className={`intake-section-link flex min-h-14 w-full items-start gap-3 rounded-lg border-l-2 p-3 text-left focus-visible:outline-2 focus-visible:outline-sky-700 ${active?.id === step.id ? 'border-sky-700 bg-sky-50 text-sky-900 dark:bg-sky-950 dark:text-sky-100' : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800'}`}><span className="mt-0.5 text-xs font-semibold">{i + 1}</span><span className="min-w-0"><span className="block text-sm font-semibold">{step.title}</span><span className={`mt-1 block text-xs ${invalid ? 'text-rose-700 dark:text-rose-300' : 'text-slate-500 dark:text-slate-400'}`}>{missing ? `${missing} details to check` : 'Ready for review'} · {progress.answered}/{progress.total} answered</span></span></button></li>;
        })}</ol>
      </nav>
      <div className="min-w-0 rounded-xl border border-slate-200 p-4 sm:p-5 dark:border-slate-700">
        {index < steps.length - 1 && <p className="mb-3 text-xs text-slate-500">Next section: {steps[index + 1].title}</p>}
        <h3 ref={heading} tabIndex={-1} className="mb-5 text-lg font-semibold outline-none">{active?.title ?? 'Agreement details'}</h3>
        <fieldset disabled={disabled} className="min-w-0"><legend className="sr-only">{active?.title ?? 'Agreement details'}</legend>
          {section ? <IntakeFormFields key={section.id} fields={section.fields} answers={answers} root={answers} onChange={onChange} compact errors={errors} renderPartyUpload={renderPartyUpload} /> : !request ? <div><p className="mb-4 text-sm text-slate-500 dark:text-slate-400">Your legal team will use this number to contact you about your request.</p><label className="block text-sm font-medium">Contact phone <span aria-hidden="true">*</span><span className="sr-only"> (required)</span><input aria-required="true" aria-invalid={contactInvalid || undefined} aria-describedby={contactInvalid ? 'intake-phone-error' : 'intake-phone-help'} type="tel" autoComplete="tel" maxLength={30} value={phone} onChange={e => onPhone(e.target.value)} className="mt-2 block min-h-11 w-full rounded-lg border border-slate-300 bg-transparent px-3 focus-visible:outline-2 focus-visible:outline-sky-700 dark:border-slate-600" /></label><p id="intake-phone-help" className="mt-2 text-xs text-slate-500">Include the country code if needed.</p>{contactInvalid && <p id="intake-phone-error" className="mt-2 text-sm text-rose-700 dark:text-rose-300">Enter 7 to 15 digits.</p>}</div> : <p className="text-sm text-slate-500">No active fields in this selection. Continue to review your answers.</p>}
        </fieldset>
      </div>
    </div>
    <IntakeActionBar>
      <div className="flex flex-wrap items-center gap-2">{!request && <button type="button" disabled={saveDisabled} onClick={onSave} className={button}><Check size={15} aria-hidden="true" />Save draft</button>}<span role="status" className="text-xs text-slate-500 dark:text-slate-400">{dirty ? 'Unsaved changes' : 'No unsaved changes'}</span></div>
      <div className="flex flex-wrap gap-2"><button type="button" disabled={disabled || index <= 0} onClick={() => go(steps[index - 1].id)} className={button}><ChevronLeft size={16} aria-hidden="true" />Back</button>{index < steps.length - 1 && <button type="button" disabled={disabled} aria-label={`Continue to ${steps[index + 1]?.title}`} onClick={() => go(steps[index + 1].id)} className={button}>Continue<ChevronRight size={16} aria-hidden="true" /></button>}<button type="button" disabled={disabled} onClick={onReview} className={`${button} client-action-primary`}><ClipboardCheck size={16} aria-hidden="true" />Review answers</button></div>
    </IntakeActionBar>
  </div>;
}
