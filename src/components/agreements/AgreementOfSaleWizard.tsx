import { agreementBlurValidation } from '../../utils/agreementBlurValidation';
import { agreementInputErrors } from '../../utils/agreementInputErrors';
import { useClientSubmissionPrefill } from '../../hooks/useClientSubmissionPrefill';
import { StaffPartyAutofillProvider, PartyUploadButton } from '../document-autofill/PartnerPartyAutofill';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Eye,
  FileText,
  HelpCircle,
  Plus,
  Save,
  Send,
  TriangleAlert,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AssignedTaskClientMatterSummary } from './AssignedTaskClientMatterSummary';
import { CreateClientModal } from '../common/CreateClientModal';
import { NumericInput } from '../common/NumericInput';
import {
  AGREEMENT_OF_SALE_FAQ_CONTENT,
  AGREEMENT_OF_SALE_TEMPLATE_ID,
  AGREEMENT_OF_SALE_WIZARD_TABS,
} from '../../config/agreements/agreementOfSaleConfig';
import {
  DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE,
  DEFAULT_PAYMENT_INSTALLMENT,
} from '../../types/agreementOfSaleWizardTypes';
import type {
  AgreementOfSaleWitness,
  AgreementOfSaleParty,
  PaymentInstallment,
  PaymentMethod,
  AgreementOfSaleWizardState,
} from '../../types/agreementOfSaleWizardTypes';
import { compileAgreementOfSale, getAgreementOfSaleClauseOrder } from '../../utils/AgreementOfSaleCompiler';
import { reducePreviewClauseLayout } from '../../utils/previewClauseState';
import {
  agreementOfSalePaymentTranslationVariables,
  agreementOfSaleTranslationValues,
} from '../../utils/agreementOfSaleTranslationValues';
import type { WizardQuestion } from '../../types/agreementOfSaleWizardTypes';
import { canInviteClients } from '../../utils/permissions';
import { DocumentLanguage } from '../../../shared/localization/types';
import { hasApprovedAgreementOfSaleKannadaContent } from '../../../shared/localization/agreementOfSale';
import { useTranslatedDocumentValues } from '../../hooks/useTranslatedDocumentValues';
import { updateAmountWords } from '../../../shared/amountToWords';

const inputClass = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100';
const PARTY_IDENTITY_PAIR_BY_SELECT_ID: Record<string, string> = {
  vendorSalutation: 'vendorName',
  vendorRelationPrefix: 'vendorRelativeName',
  purchaserSalutation: 'purchaserName',
  purchaserRelationPrefix: 'purchaserRelativeName',
};
const PARTY_IDENTITY_NAME_FIELD_IDS = new Set(Object.values(PARTY_IDENTITY_PAIR_BY_SELECT_ID));
const createClauseId = (): string => `agreement-clause-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
const createEntryId = (prefix: string): string => `${prefix}-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;

const hasPaymentData = (payment: PaymentInstallment): boolean => Boolean(
  payment.amount || payment.amountInWords.trim() || payment.instrumentNumber.trim() || payment.date || payment.bank.trim(),
);

const hasInvalidPayment = (payment: PaymentInstallment): boolean => {
  if (!hasPaymentData(payment)) return false;
  if (payment.amount <= 0) return true;
  const method = payment.paymentMethod;
  if (method === 'cash') return false; // cash only requires amount
  // For cheque, dd, neft: instrument number, date, and bank are all required
  const hasInstrument = Boolean(payment.instrumentNumber.trim() || payment.date || payment.bank.trim());
  return hasInstrument && (!payment.instrumentNumber.trim() || !payment.date || !payment.bank.trim());
};

/** Per-method field label configuration */
const PAYMENT_METHOD_CONFIG: Record<PaymentMethod, {
  label: string;
  instrumentLabel: string;
  instrumentPlaceholder: string;
  bankLabel: string;
  bankPlaceholder: string;
  showInstrument: boolean;
  showBank: boolean;
}> = {
  cheque: {
    label: 'Account Payee Cheque',
    instrumentLabel: 'Cheque Number',
    instrumentPlaceholder: 'e.g. 000226',
    bankLabel: 'Bank & Branch',
    bankPlaceholder: 'e.g. HDFC Bank, Nelamangala Branch',
    showInstrument: true,
    showBank: true,
  },
  dd: {
    label: 'Demand Draft (DD)',
    instrumentLabel: 'DD / Banker’s Cheque Number',
    instrumentPlaceholder: 'e.g. 123456',
    bankLabel: 'Issuing Bank & Branch',
    bankPlaceholder: 'e.g. State Bank of India, Bengaluru Branch',
    showInstrument: true,
    showBank: true,
  },
  neft: {
    label: 'RTGS / NEFT / Online Transfer',
    instrumentLabel: 'UTR / Transaction Reference No.',
    instrumentPlaceholder: 'e.g. HDFCR52026091400001',
    bankLabel: 'Remitting Bank',
    bankPlaceholder: 'e.g. HDFC Bank',
    showInstrument: true,
    showBank: true,
  },
  cash: {
    label: 'Cash',
    instrumentLabel: '',
    instrumentPlaceholder: '',
    bankLabel: '',
    bankPlaceholder: '',
    showInstrument: false,
    showBank: false,
  },
};

const useAutoGrow = (value: string) => {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${Math.max(element.scrollHeight, 96)}px`;
  }, [value]);
  return ref;
};

const partyFromScalarState = (state: AgreementOfSaleWizardState, role: 'vendor' | 'purchaser', id: string): AgreementOfSaleParty => {
  const prefix = role;
  return {
    id,
    salutation: state[`${prefix}Salutation`],
    name: state[`${prefix}Name`],
    relationPrefix: state[`${prefix}RelationPrefix`],
    relativeName: state[`${prefix}RelativeName`],
    age: state[`${prefix}Age`],
    pronoun: state[`${prefix}Pronoun`],
    address: state[`${prefix}Address`],
  };
};

const AgreementPartyRepeater: React.FC<{
  role: 'vendor' | 'purchaser';
  values: AgreementOfSaleParty[];
  errors: Record<string, string>;
  onChange: (values: AgreementOfSaleParty[]) => void;
  onFocusField: (field: string) => void;
}> = ({ role, values, errors, onChange, onFocusField }) => {
  const label = role === 'vendor' ? 'Vendor' : 'Purchaser';
  const title = 'Salutation';
  const update = (index: number, field: keyof AgreementOfSaleParty, value: string | number) => onChange(values.map((party, rowIndex) => rowIndex === index ? { ...party, [field]: value } : party));
  const add = () => onChange([...values, { id: createEntryId(role), salutation: '', name: '', relationPrefix: '', relativeName: '', age: 0, pronoun: '', address: '' }]);
  const remove = (index: number) => {
    const party = values[index];
    if (values.length <= 1) return;
    if ([party.name, party.salutation, party.relativeName, party.address].some(value => String(value).trim()) && !window.confirm(`Remove ${label.toLowerCase()} ${index + 1} and their details?`)) return;
    onChange(values.filter((_, rowIndex) => rowIndex !== index));
  };
  const rolePath = role === 'vendor' ? 'vendors' : 'purchasers';
  const fields: Array<{ key: keyof AgreementOfSaleParty; label: string; kind: 'text' | 'select' | 'number' | 'textarea'; options?: string[]; required: boolean }> = [
    { key: 'salutation', label: title, kind: 'select', options: ['Sri.', 'Smt.', 'Mr.', 'Mrs.', 'Ms.'], required: true },
    { key: 'name', label: 'Full name', kind: 'text', required: true },
    { key: 'relationPrefix', label: 'Relation type', kind: 'select', options: ['S/o', 'W/o', 'D/o', 'C/o'], required: true },
    { key: 'relativeName', label: "Relative's name", kind: 'text', required: true },
    { key: 'age', label: `${label} age (years)`, kind: 'number', required: true },
    { key: 'pronoun', label: role === 'vendor' ? 'Vendor pronoun (used in clauses)' : 'Purchaser possessive pronoun (used in clauses)', kind: 'text', required: true },
    { key: 'address', label: `${label} full residential address`, kind: 'textarea', required: true },
  ];
  const renderField = (party: AgreementOfSaleParty, index: number, field: typeof fields[number]) => {
    const path = `${rolePath}.${index}.${field.key}`;
    const error = errors[path] || (index === 0 ? errors[`${role}${field.key.charAt(0).toUpperCase()}${field.key.slice(1)}`] : undefined);
    const className = `${inputClass} mt-1 ${error ? 'border-rose-500' : ''}`;
    const control = field.kind === 'select'
      ? <select data-input-path={path} value={String(party[field.key])} onFocus={() => onFocusField(path)} onChange={event => update(index, field.key, event.target.value)} aria-invalid={Boolean(error)} className={className}><option value="">Select...</option>{field.options?.map(option => <option key={option} value={option}>{option}</option>)}</select>
      : field.kind === 'textarea'
        ? <textarea data-input-path={path} value={String(party[field.key])} onFocus={() => onFocusField(path)} rows={3} onChange={event => update(index, field.key, event.target.value)} aria-invalid={Boolean(error)} className={`${className} resize-y`} />
        : <input data-input-path={path} type={field.kind === 'number' ? 'number' : 'text'} min={field.kind === 'number' ? 1 : undefined} value={String(party[field.key])} onFocus={() => onFocusField(path)} onChange={event => update(index, field.key, field.kind === 'number' ? Number(event.target.value) : event.target.value)} aria-invalid={Boolean(error)} className={className} />;
    return <label key={field.key} className={`block min-w-0 text-xs font-semibold ${field.key === 'age' ? 'max-w-36' : ''}`}>{field.label}{field.required && <span className="ml-1 text-rose-500">*</span>}{control}{error && <span className="mt-1 block text-xs font-normal text-rose-600">{error}</span>}</label>;
  };
  return <div className="space-y-4 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
    {values.map((party, index) => <fieldset key={party.id} className="space-y-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-900/70">
      <legend className="flex w-full items-center justify-between gap-2 px-1 text-xs font-bold uppercase tracking-wide text-slate-500"><span>{label} {index + 1}</span><PartyUploadButton scopeId={rolePath} instanceId={party.id} label={`${label} ${index + 1}`} /></legend>
      {values.length > 1 && <div className="flex justify-end"><button type="button" onClick={() => remove(index)} aria-label={`Remove ${label.toLowerCase()} ${index + 1}`} className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:underline"><Trash2 size={13} /> Remove</button></div>}
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(8rem,0.8fr)_minmax(0,2fr)]">{renderField(party, index, fields[0])}{renderField(party, index, fields[1])}</div>
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(8rem,0.8fr)_minmax(0,2fr)]">{renderField(party, index, fields[2])}{renderField(party, index, fields[3])}</div>
      {renderField(party, index, fields[4])}
      {renderField(party, index, fields[5])}
      {renderField(party, index, fields[6])}
    </fieldset>)}
    <button type="button" onClick={add} className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400"><Plus size={15} /> Add {label.toLowerCase()}</button>
  </div>;
};

const PaymentInstallmentRepeater: React.FC<{
  values: PaymentInstallment[];
  language: DocumentLanguage;
  onChange: (values: PaymentInstallment[]) => void;
  onFocusField: (field: string) => void;
}> = ({ values, language, onChange, onFocusField }) => {
  const update = (index: number, updates: Partial<PaymentInstallment>) => {
    onChange(values.map((row, rowIndex) => {
      if (rowIndex !== index) return row;
      if (Object.prototype.hasOwnProperty.call(updates, 'amount')) {
        return { ...row, ...updates, amountInWords: updateAmountWords(row.amount, row.amountInWords, updates.amount), amountInWordsByLanguage: { en: updateAmountWords(row.amount, row.amountInWordsByLanguage?.en ?? row.amountInWords, updates.amount, 'en'), kn: updateAmountWords(row.amount, row.amountInWordsByLanguage?.kn, updates.amount, 'kn') } };
      }
      return { ...row, ...updates };
    }));
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
      {values.map((row, index) => {
        const cfg = PAYMENT_METHOD_CONFIG[row.paymentMethod];
        const isCash = row.paymentMethod === 'cash';
        const showCashWarning = isCash && row.amount >= 20000;

        return (
          <div key={row.id} className="space-y-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-900/70">
            {/* Header row */}
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                <CreditCard size={13} />
                Payment {index + 1}
              </span>
              {values.length > 1 && (
                <button type="button" aria-label={`Remove payment ${index + 1}`} onClick={() => onChange(values.filter((_, rowIndex) => rowIndex !== index))} className="text-slate-400 transition hover:text-rose-500">
                  <X size={16} />
                </button>
              )}
            </div>

            {/* Payment method selector */}
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Payment Mode
              <select
                value={row.paymentMethod}
                onFocus={() => onFocusField(`paymentInstallments.${index}.paymentMethod`)}
                onClick={() => onFocusField(`paymentInstallments.${index}.paymentMethod`)}
                onChange={e => update(index, {
                  paymentMethod: e.target.value as PaymentMethod,
                  instrumentNumber: '',
                  bank: '',
                  date: '',
                })}
                className={`${inputClass} mt-1`}
              >
                {(Object.entries(PAYMENT_METHOD_CONFIG) as [PaymentMethod, typeof PAYMENT_METHOD_CONFIG[PaymentMethod]][]).map(
                  ([key, methodCfg]) => (
                    <option key={key} value={key}>{methodCfg.label}</option>
                  )
                )}
              </select>
            </label>

            {/* Amount row */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Amount (₹)
                <NumericInput value={row.amount} min={0} onFocus={() => onFocusField(`paymentInstallments.${index}.amount`)} onClick={() => onFocusField(`paymentInstallments.${index}.amount`)} onChange={value => update(index, { amount: value === '' ? 0 : value })} className={`${inputClass} mt-1`} />
              </label>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Amount in Words <span className="font-normal text-slate-400">(optional)</span>
                <input value={row.amountInWordsByLanguage?.[language] ?? row.amountInWords} onFocus={() => onFocusField(`paymentInstallments.${index}.amountInWords`)} onClick={() => onFocusField(`paymentInstallments.${index}.amountInWords`)} onChange={event => update(index, { amountInWords: language === DocumentLanguage.EN ? event.target.value : row.amountInWords, amountInWordsByLanguage: { ...row.amountInWordsByLanguage, [language]: event.target.value } })} className={`${inputClass} mt-1`} placeholder="Rupees Three Lakhs only" />
              </label>
            </div>

            {/* Cash warning */}
            {showCashWarning && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300">
                <TriangleAlert size={13} className="mt-0.5 shrink-0" />
                <span><strong>Section 269SS (IT Act):</strong> Cash payments of ₹20,000 or more for immovable property are prohibited and attract a <strong>100% penalty</strong>. Please use Cheque, DD, or RTGS/NEFT instead.</span>
              </div>
            )}

            {/* Instrument fields (not shown for cash) */}
            {!isCash && (
              <>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">{cfg.instrumentLabel}
                    <input value={row.instrumentNumber} onFocus={() => onFocusField(`paymentInstallments.${index}.instrumentNumber`)} onClick={() => onFocusField(`paymentInstallments.${index}.instrumentNumber`)} onChange={event => update(index, { instrumentNumber: event.target.value })} className={`${inputClass} mt-1`} placeholder={cfg.instrumentPlaceholder} />
                  </label>
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Date
                    <input type="date" value={row.date} onFocus={() => onFocusField(`paymentInstallments.${index}.date`)} onClick={() => onFocusField(`paymentInstallments.${index}.date`)} onChange={event => update(index, { date: event.target.value })} className={`${inputClass} mt-1`} />
                  </label>
                </div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">{cfg.bankLabel}
                  <input value={row.bank} onFocus={() => onFocusField(`paymentInstallments.${index}.bank`)} onClick={() => onFocusField(`paymentInstallments.${index}.bank`)} onChange={event => update(index, { bank: event.target.value })} className={`${inputClass} mt-1`} placeholder={cfg.bankPlaceholder} />
                </label>
              </>
            )}

            {/* Cash: only show date */}
            {isCash && (
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Date of Cash Payment
                <input type="date" value={row.date} onFocus={() => onFocusField(`paymentInstallments.${index}.date`)} onClick={() => onFocusField(`paymentInstallments.${index}.date`)} onChange={event => update(index, { date: event.target.value })} className={`${inputClass} mt-1`} />
              </label>
            )}
          </div>
        );
      })}
      <button type="button" onClick={() => onChange([...values, { ...DEFAULT_PAYMENT_INSTALLMENT, id: `payment-${Date.now()}` }])} className="flex items-center gap-1.5 text-sm font-semibold text-blue-600 transition hover:text-blue-700 dark:text-blue-400">
        <Plus size={15} /> Add payment installment
      </button>
    </div>
  );
};

const Field: React.FC<{
  question: WizardQuestion<AgreementOfSaleWizardState>;
  state: AgreementOfSaleWizardState;
  error?: string;
  onUpdate: (updates: Partial<AgreementOfSaleWizardState>) => void;
  onFocusField: (field: string) => void;
  language: DocumentLanguage;
}> = ({ question, state, error, onUpdate, onFocusField, language }) => {
  const key = question.id as keyof AgreementOfSaleWizardState;
  const controlId = `agreement-of-sale-${String(question.id)}`;
  const rawValue = state[key];
  const localizedRaw = key === 'totalSaleConsiderationInWords'
    ? state.totalSaleConsiderationInWordsByLanguage?.[language] ?? rawValue
    : key === 'advanceReceivedInWords'
      ? state.advanceReceivedInWordsByLanguage?.[language] ?? rawValue
      : rawValue;
  const value = typeof localizedRaw === 'string' || typeof localizedRaw === 'number' ? localizedRaw : '';
  const textValue = String(value);
  const textareaRef = useAutoGrow(textValue);

  if (question.id === 'paymentInstallments') {
    return <PaymentInstallmentRepeater values={state.paymentInstallments} language={language} onChange={paymentInstallments => onUpdate({ paymentInstallments })} onFocusField={onFocusField} />;
  }

  if (question.type === 'checkbox') {
    const checked = rawValue === true;
    return (
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onFocus={() => onFocusField(String(question.id))}
        onClick={() => { onFocusField(String(question.id)); onUpdate({ [key]: !checked } as Partial<AgreementOfSaleWizardState>); }}
        className={`inline-flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
          checked
            ? 'border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-700 dark:bg-blue-950/50 dark:text-blue-200'
            : 'border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400'
        }`}
      >
        <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
          checked ? 'border-blue-500 bg-blue-500 text-white' : 'border-slate-300 dark:border-slate-600'
        }`}>
          {checked && (
            <svg viewBox="0 0 10 10" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth={2}>
              <polyline points="1.5,5 4,7.5 8.5,2.5" />
            </svg>
          )}
        </span>
        {checked ? 'Included in document' : 'Excluded from document'}
      </button>
    );
  }

  if (question.type === 'yesno') {
    const selected = textValue === 'yes' || textValue === 'no' ? textValue : '';
    return <div id={controlId} role="group" aria-label={question.label} className="flex flex-wrap gap-2" onFocus={() => onFocusField(String(question.id))}>
      {(['yes', 'no'] as const).map(option => <button
        key={option}
        type="button"
        aria-pressed={selected === option}
        onClick={() => { onFocusField(String(question.id)); onUpdate({ [key]: option } as Partial<AgreementOfSaleWizardState>); }}
        className={`min-w-16 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ${selected === option ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'}`}
      >{option === 'yes' ? 'Yes' : 'No'}</button>)}
    </div>;
  }

  if (question.type === 'textarea') {
    return <textarea id={controlId} ref={textareaRef} value={textValue} onFocus={() => onFocusField(String(question.id))} onClick={() => onFocusField(String(question.id))} onChange={event => onUpdate({ [key]: event.target.value } as Partial<AgreementOfSaleWizardState>)} placeholder={question.placeholder} rows={4} className={`${inputClass} resize-none overflow-hidden ${error ? 'border-rose-500' : ''}`} aria-invalid={Boolean(error)} />;
  }

  if (question.type === 'date') {
    return <input id={controlId} type="date" value={textValue} onFocus={() => onFocusField(String(question.id))} onClick={() => onFocusField(String(question.id))} onChange={event => onUpdate({ [key]: event.target.value } as Partial<AgreementOfSaleWizardState>)} className={`${inputClass} ${error ? 'border-rose-500' : ''}`} aria-invalid={Boolean(error)} />;
  }

  if (question.type === 'select') {
    const options = question.options || [];
    const hasCurrentOption = options.some(option => option.value === textValue);
    return <select id={controlId} value={textValue} onFocus={() => onFocusField(String(question.id))} onClick={() => onFocusField(String(question.id))} onChange={event => onUpdate({ [key]: event.target.value } as Partial<AgreementOfSaleWizardState>)} className={`${inputClass} ${error ? 'border-rose-500' : ''}`} aria-invalid={Boolean(error)}>
      <option value="">Select…</option>
      {textValue && !hasCurrentOption && <option value={textValue}>Existing value: {textValue}</option>}
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>;
  }

  if (question.type === 'number') {
    return <NumericInput id={controlId} value={typeof rawValue === 'number' ? rawValue : ''} min={0} onFocus={() => onFocusField(String(question.id))} onClick={() => onFocusField(String(question.id))} onChange={next => onUpdate({ [key]: next === '' ? 0 : next } as Partial<AgreementOfSaleWizardState>)} className={`${inputClass} ${error ? 'border-rose-500' : ''}`} placeholder={question.placeholder} />;
  }

  return <input id={controlId} type="text" value={textValue} onFocus={() => onFocusField(String(question.id))} onClick={() => onFocusField(String(question.id))} onChange={event => onUpdate({ [key]: event.target.value } as Partial<AgreementOfSaleWizardState>)} placeholder={question.placeholder} className={`${inputClass} ${error ? 'border-rose-500' : ''}`} aria-invalid={Boolean(error)} />;
};

export const AgreementOfSaleWizard: React.FC = () => {
  const {
    clients,
    matters,
    tasks,
    selectedTaskId,
    currentUser,
    theme,
    setActiveTab,
    setSelectedDocumentId,
    setSelectedTaskId,
    generateDocument: generateBaseDocument,
    submitDocumentForReview,
    showToast,
    templates,
  } = useApp();
  const isDark = theme === 'dark';
  const selectedTemplate = templates.find(template => template.id === AGREEMENT_OF_SALE_TEMPLATE_ID);
  // Agreement of Sale Kannada content is versioned locally.  Some local/demo
  // template records use `latest` (or omit the record entirely), while the
  // approved content registry is explicitly versioned as 1.0.  Resolve those
  // aliases to the approved version so the wizard does not fail closed merely
  // because the runtime template catalogue is unavailable or uses an alias.
  const runtimeTemplateVersion = selectedTemplate?.version?.trim();
  const templateVersion = runtimeTemplateVersion && hasApprovedAgreementOfSaleKannadaContent(runtimeTemplateVersion)
    ? runtimeTemplateVersion
    : '1.0';
  const [language, setLanguage] = useState<DocumentLanguage>(DocumentLanguage.EN);
  const [state, setState] = useState<AgreementOfSaleWizardState>({ ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE, paymentInstallments: [{ ...DEFAULT_PAYMENT_INSTALLMENT }] });
  const [currentTabIndex, setCurrentTabIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [activeFaqKey, setActiveFaqKey] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const lastGoodCompiledHtmlRef = useRef<{ language: DocumentLanguage; html: string; exportHtml: string } | null>(null);
  const [selectedClientId, setSelectedClientId] = useState(clients[0]?.id || '');
  const [selectedMatterId, setSelectedMatterId] = useState('');
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const lastFocusedFieldRef = useRef<string | null>(null);
  const pendingClauseFocusRef = useRef<string | null>(null);
  const formScrollRef = useRef<HTMLDivElement>(null);

  const kannadaStaticTextReady = hasApprovedAgreementOfSaleKannadaContent(templateVersion);
  const translationFieldValues = useMemo(() => agreementOfSaleTranslationValues(state), [state]);
  const {
    translatedValues,
    translationStatus,
    isBlockingGeneration,
    statusMessage: translationStatusMessage,
    retranslate,
    snapshot,
  } = useTranslatedDocumentValues({
    templateId: AGREEMENT_OF_SALE_TEMPLATE_ID,
    templateVersion,
    language,
    fieldValues: translationFieldValues,
    enabled: language === DocumentLanguage.KN && kannadaStaticTextReady,
  });

  const currentTab = AGREEMENT_OF_SALE_WIZARD_TABS[currentTabIndex];
  const assignedTask = selectedTaskId ? tasks.find(task => task.id === selectedTaskId) : undefined;
  const availableMatters = useMemo(() => matters.filter(matter => matter.clientId === selectedClientId && matter.status === 'active'), [matters, selectedClientId]);
  const compilation = useMemo(() => {
    try {
      const html = compileAgreementOfSale(state, language, translatedValues, templateVersion, { interactive: true });
      const exportHtml = compileAgreementOfSale(state, language, translatedValues, templateVersion);
      lastGoodCompiledHtmlRef.current = { language, html, exportHtml };
      return {
        html,
        exportHtml,
        error: null as string | null,
      };
    } catch (error) {
      if (language !== DocumentLanguage.KN) throw error;
      return {
        html: lastGoodCompiledHtmlRef.current?.language === language
          ? lastGoodCompiledHtmlRef.current.html
          : '<!doctype html><html><head><meta charset="UTF-8"><style>body{font-family:Arial,sans-serif;background:#f8fafc;color:#334155;padding:32px;line-height:1.6}main{max-width:640px;margin:10vh auto;background:white;border:1px solid #cbd5e1;border-radius:12px;padding:24px}h1{font-size:20px;margin:0 0 12px}</style></head><body><main><h1>Kannada preview is temporarily unavailable</h1><p>Complete the required Kannada content setup before generating this Agreement of Sale.</p></main></body></html>',
        exportHtml: lastGoodCompiledHtmlRef.current?.language === language ? lastGoodCompiledHtmlRef.current.exportHtml : '',
        error: error instanceof Error ? error.message : 'Kannada compilation is unavailable.',
      };
    }
  }, [state, language, translatedValues, templateVersion]);
  const compiledHtml = compilation.html;
  const isKannadaGenerationBlocked = language === DocumentLanguage.KN && (
    !kannadaStaticTextReady || Boolean(compilation.error) || isBlockingGeneration || translationStatus !== 'ready' || !snapshot || snapshot.status !== 'complete'
  );

  useEffect(() => {
    if (assignedTask) {
      setSelectedClientId(assignedTask.clientId);
      setSelectedMatterId(assignedTask.matterId);
      return;
    }
    if (selectedTaskId) return;
    if (!selectedClientId && clients[0]?.id) setSelectedClientId(clients[0].id);
  }, [assignedTask?.id, assignedTask?.clientId, assignedTask?.matterId, selectedTaskId, clients, selectedClientId]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const action = event.data?.type === 'preview-clause-action' ? event.data.action : event.data?.type === 'preview-clause-edit' ? 'edit' : null;
      const clauseId = event.data?.clauseId;
      if (!['insert', 'delete', 'edit'].includes(action) || typeof clauseId !== 'string') return;
      const current = stateRef.current;
      const known = getAgreementOfSaleClauseOrder(current.clauseLayout);
      if (!known.includes(clauseId)) return;
      const baseLayout = { ...(current.clauseLayout || { inserted: [], deleted: [] }), order: known };
      let clauseLayout = baseLayout;
      if (action === 'insert') {
        const newId = createClauseId();
        pendingClauseFocusRef.current = newId;
        clauseLayout = reducePreviewClauseLayout(baseLayout, { type: 'insert-after', clauseId, newId });
      }
      else if (action === 'delete') clauseLayout = reducePreviewClauseLayout(baseLayout, { type: 'delete', clauseId });
      else if (baseLayout.inserted.some(clause => clause.id === clauseId) && typeof event.data?.text === 'string') {
        clauseLayout = reducePreviewClauseLayout(baseLayout, { type: 'edit', clauseId, text: event.data.text });
      } else return;
      const next = { ...current, clauseLayout };
      stateRef.current = next;
      if (action !== 'edit') setState(next);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const updateState = useCallback((updates: Partial<AgreementOfSaleWizardState>) => {
    let normalized = { ...updates };
    const mirrorParty = (role: 'vendor' | 'purchaser', rows: AgreementOfSaleParty[]) => {
      const first = rows[0] || { salutation: '', name: '', relationPrefix: '', relativeName: '', age: 0, pronoun: '', address: '' };
      return {
        [`${role}Salutation`]: first.salutation,
        [`${role}Name`]: first.name,
        [`${role}RelationPrefix`]: first.relationPrefix,
        [`${role}RelativeName`]: first.relativeName,
        [`${role}Age`]: first.age,
        [`${role}Pronoun`]: first.pronoun,
        [`${role}Address`]: first.address,
      };
    };
    if (updates.vendors) normalized = { ...normalized, ...mirrorParty('vendor', updates.vendors) } as Partial<AgreementOfSaleWizardState>;
    if (updates.purchasers) normalized = { ...normalized, ...mirrorParty('purchaser', updates.purchasers) } as Partial<AgreementOfSaleWizardState>;
    const pairs = [
      ['totalSaleConsideration', 'totalSaleConsiderationInWords', 'totalSaleConsiderationInWordsByLanguage'],
      ['advanceReceivedToDate', 'advanceReceivedInWords', 'advanceReceivedInWordsByLanguage'],
    ] as const;
    for (const [amountKey, wordsKey, languageKey] of pairs) {
      if (Object.prototype.hasOwnProperty.call(updates, amountKey)) {
        const amount = updates[amountKey] as number;
        normalized = { ...normalized, [wordsKey]: updateAmountWords(stateRef.current[amountKey], stateRef.current[wordsKey], amount), [languageKey]: { en: updateAmountWords(stateRef.current[amountKey], stateRef.current[languageKey]?.en ?? stateRef.current[wordsKey], amount, 'en'), kn: updateAmountWords(stateRef.current[amountKey], stateRef.current[languageKey]?.kn, amount, 'kn') } };
      } else if (Object.prototype.hasOwnProperty.call(updates, wordsKey)) {
        const value = updates[wordsKey] as string;
        const current = stateRef.current[languageKey] || {};
        normalized = { ...normalized, [languageKey]: { ...current, [language]: value }, [wordsKey]: language === DocumentLanguage.EN ? value : stateRef.current[wordsKey] };
      }
    }
    const next = { ...stateRef.current, ...normalized };
    stateRef.current = next;
    setState(next);
    setErrors(previous => {
      const next = { ...previous };
      Object.keys(updates).forEach(key => delete next[key]);
      return next;
    });
  }, [language]);

  const witnessRows = (): AgreementOfSaleWitness[] => stateRef.current.witnesses ?? [
    { id: 'legacy-witness-1', name: stateRef.current.witness1Name, address: stateRef.current.witness1Address },
    { id: 'legacy-witness-2', name: stateRef.current.witness2Name, address: stateRef.current.witness2Address },
  ];
  const updateWitnesses = (rows: AgreementOfSaleWitness[]) => updateState({
    witnesses: rows,
    witness1Name: rows[0]?.name || '',
    witness1Address: rows[0]?.address || '',
    witness2Name: rows[1]?.name || '',
    witness2Address: rows[1]?.address || '',
  });
  const addWitness = () => {
    const rows = witnessRows();
    updateWitnesses([...rows, { id: createEntryId('witness'), name: '', address: '' }]);
  };
  const changeWitness = (id: string, field: 'name' | 'address', value: string) => {
    const rows = witnessRows().map(witness => witness.id === id ? { ...witness, [field]: value } : witness);
    updateWitnesses(rows);
  };
  const removeWitness = (id: string) => {
    const rows = witnessRows();
    const witness = rows.find(entry => entry.id === id);
    if ((witness?.name.trim() || witness?.address.trim()) && !window.confirm('Remove this witness and its details from the agreement?')) return;
    updateWitnesses(rows.filter(entry => entry.id !== id));
  };

  const agreementParties = (role: 'vendor' | 'purchaser'): AgreementOfSaleParty[] => {
    const rows = role === 'vendor' ? stateRef.current.vendors : stateRef.current.purchasers;
    return rows?.length ? rows : [partyFromScalarState(stateRef.current, role, `legacy-${role}`)];
  };
  const changeAgreementParties = (role: 'vendor' | 'purchaser', rows: AgreementOfSaleParty[]) => {
    const key = role === 'vendor' ? 'vendors' : 'purchasers';
    updateState({ [key]: rows } as Pick<AgreementOfSaleWizardState, typeof key>);
    setErrors(previous => Object.fromEntries(Object.entries(previous).filter(([field]) => !field.startsWith(`${key}.`))));
  };

  const scrollToFieldInPreview = useCallback((field: string, smooth = true, flash = true) => {
    lastFocusedFieldRef.current = field;
    iframeRef.current?.contentWindow?.postMessage({ type: 'lexdraft-scroll-to', fieldKey: field, smooth, flash }, '*');
  }, []);

  const stateRef = useRef(state);
  const clientPrefill = useClientSubmissionPrefill({ state, getState: () => stateRef.current, onApply: next => { stateRef.current = next; setState(next); setErrors({}); }, templateId: "tpl_agreement_of_sale", taskId: selectedTaskId, generateBaseDocument });
  const generateDocument = clientPrefill.generateDocument;

  stateRef.current = state.clauseLayout === stateRef.current.clauseLayout
    ? state
    : { ...state, clauseLayout: stateRef.current.clauseLayout ?? state.clauseLayout };
  const flushClauseEdits = () => {
    if (stateRef.current !== state) setState(stateRef.current);
  };
  const firstPreviewFieldForTab = useCallback((tabIndex: number): string => {
    const currentState = stateRef.current;
    const tab = AGREEMENT_OF_SALE_WIZARD_TABS[tabIndex];
    if (!tab) return 'executionDate';
    if (tab.id === 'titleHistory') {
      const candidates: Array<[keyof AgreementOfSaleWizardState, boolean]> = [
        ['includePropertyOwnershipNarrative', currentState.includePropertyOwnershipNarrative],
        ['includeTitleAcquisitionNarrative', currentState.includeTitleAcquisitionNarrative],
        ['includePriorAgreementNarrative', currentState.includePriorAgreementNarrative],
        ['includeExtendedAgreementNarrative', currentState.includeExtendedAgreementNarrative],
        ['includeFamilyAgreementNarrative', currentState.includeFamilyAgreementNarrative],
        ['includeSuccessionNarrative', currentState.includeSuccessionNarrative],
        ['includeFreshAgreementNarrative', currentState.includeFreshAgreementNarrative],
        ['includeAdditionalPaymentNarrative', currentState.includeAdditionalPaymentNarrative],
      ];
      const firstEnabled = candidates.find(([, enabled]) => enabled)?.[0];
      if (firstEnabled === 'includePropertyOwnershipNarrative') return 'propertyOwnershipNarrative';
      if (firstEnabled) return firstEnabled.replace(/^include/, '').replace(/Narrative$/, 'Narrative').replace(/^./, char => char.toLowerCase());
      return 'titleAcquisitionNarrative';
    }
    if (tab.id === 'considerationPayment') return 'totalSaleConsiderationText';
    if (tab.id === 'scheduleProperty') return 'scheduleDescription';
    if (tab.id === 'witnessesSigning') return 'witness1Name';
    return 'executionDate';
  }, []);

  const hasMountedTabRef = useRef(false);
  const previousTabIndexRef = useRef(currentTabIndex);
  useEffect(() => {
    if (!hasMountedTabRef.current) {
      hasMountedTabRef.current = true;
      previousTabIndexRef.current = currentTabIndex;
      return;
    }
    if (previousTabIndexRef.current === currentTabIndex) return;
    previousTabIndexRef.current = currentTabIndex;
    const invalidQuestion = currentTab.groups.flatMap(group => group.questions).find(question => errors[question.id]);
    const invalidScrollTimer = window.setTimeout(() => {
      const container = formScrollRef.current;
      const target = invalidQuestion
        ? Array.from(container?.querySelectorAll<HTMLElement>('[data-question-id]') || [])
            .find(element => element.dataset.questionId === invalidQuestion.id) || null
        : null;
      if (container && target) {
        const containerRect = container.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        container.scrollTo({ top: container.scrollTop + targetRect.top - containerRect.top - 24, behavior: 'smooth' });
      } else {
        container?.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 0);
    const timer = window.setTimeout(() => {
      scrollToFieldInPreview(firstPreviewFieldForTab(currentTabIndex));
    }, 50);
    return () => { window.clearTimeout(timer); window.clearTimeout(invalidScrollTimer); };
  }, [currentTabIndex, currentTab, errors, firstPreviewFieldForTab, scrollToFieldInPreview]);

  const collectValidationErrors = (tabs: typeof AGREEMENT_OF_SALE_WIZARD_TABS): Record<string, string> => {
    const validationErrors: Record<string, string> = {};
    tabs.forEach(tab => tab.groups.flatMap(group => group.questions).forEach(question => {
      const value = state[question.id as keyof AgreementOfSaleWizardState];
      if (question.required) {
        const empty = typeof value === 'number' ? value <= 0 : value === undefined || value === null || String(value).trim() === '';
        if (empty) validationErrors[question.id] = `${question.label} is required.`;
      }
      if (question.id === 'paymentInstallments') {
        const invalidPayment = state.paymentInstallments.some(hasInvalidPayment);
        if (invalidPayment) validationErrors[question.id] = 'Each payment must include an amount. Cheque payments must also include cheque number, date, and bank.';
      }
    }));
    for (const role of ['vendor', 'purchaser'] as const) {
      const collectionKey = role === 'vendor' ? 'vendors' : 'purchasers';
      agreementParties(role).forEach((party, index) => {
        const label = role === 'vendor' ? 'Vendor' : 'Purchaser';
        const checks: Array<[keyof AgreementOfSaleParty, string, boolean]> = [
          ['salutation', 'Salutation', !party.salutation.trim()], ['name', 'Full name', !party.name.trim()],
          ['relationPrefix', 'Relation type', !party.relationPrefix.trim()], ['relativeName', "Relative's name", !party.relativeName.trim()],
          ['age', 'Age', party.age <= 0], ['pronoun', 'Pronoun', !party.pronoun.trim()], ['address', 'Address', !party.address.trim()],
        ];
        checks.forEach(([field, fieldLabel, missing]) => {
          if (missing) validationErrors[`${collectionKey}.${index}.${field}`] = `${label} ${index + 1}: ${fieldLabel} is required.`;
        });
      });
    }
    Object.assign(validationErrors, agreementInputErrors('sale', state, tabs.map(tab => tab.label)));
    return validationErrors;
  };

  const validateCurrentTab = () => {
    const nextErrors = collectValidationErrors([currentTab]);
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const validateAllTabs = () => {
    const allErrors = collectValidationErrors(AGREEMENT_OF_SALE_WIZARD_TABS);
    setErrors(allErrors);
    return allErrors;
  };

  const scrollFormToQuestion = (questionId: string) => {
    window.setTimeout(() => {
      const container = formScrollRef.current;
      const target = Array.from(container?.querySelectorAll<HTMLElement>('[data-question-id]') || [])
        .find(element => element.dataset.questionId === questionId);
      if (!container || !target) return;
      const containerRect = container.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      container.scrollTo({ top: container.scrollTop + targetRect.top - containerRect.top - 24, behavior: 'smooth' });
    }, 0);
  };

  const navigateToTab = (targetIndex: number) => {
    flushClauseEdits();
    if (targetIndex <= currentTabIndex) {
      setCurrentTabIndex(targetIndex);
      return;
    }
    const errorsBeforeTarget = collectValidationErrors(AGREEMENT_OF_SALE_WIZARD_TABS.slice(0, targetIndex));
    if (Object.keys(errorsBeforeTarget).length > 0) {
      setErrors(errorsBeforeTarget);
      const firstInvalidTab = AGREEMENT_OF_SALE_WIZARD_TABS.findIndex(tab => tab.groups.some(group => group.questions.some(question => errorsBeforeTarget[question.id])));
      if (firstInvalidTab >= 0) {
        setCurrentTabIndex(firstInvalidTab);
        if (firstInvalidTab === currentTabIndex) {
          const firstInvalidQuestion = AGREEMENT_OF_SALE_WIZARD_TABS[firstInvalidTab].groups
            .flatMap(group => group.questions)
            .find(question => errorsBeforeTarget[question.id]);
          if (firstInvalidQuestion) scrollFormToQuestion(firstInvalidQuestion.id);
        }
      }
      showToast('Please complete the earlier required fields before opening this step.', 'error');
      return;
    }
    setCurrentTabIndex(targetIndex);
  };

  const goNext = () => {
    flushClauseEdits();
    if (!validateCurrentTab()) {
      const currentErrors = collectValidationErrors([currentTab]);
      const firstInvalid = currentTab.groups.flatMap(group => group.questions).find(question => currentErrors[question.id]);
      if (firstInvalid) scrollFormToQuestion(firstInvalid.id);
      showToast('Please fill all required fields before proceeding.', 'error');
      return;
    }
    if (currentTabIndex < AGREEMENT_OF_SALE_WIZARD_TABS.length - 1) setCurrentTabIndex(index => index + 1);
  };

  const handleSaveToVault = async (submit = false) => {
    if (language === DocumentLanguage.KN && (!kannadaStaticTextReady || compilation.error)) {
      showToast('Kannada generation is blocked until the approved fixed legal wording and all compiler phrases are available.', 'error');
      return;
    }
    if (language === DocumentLanguage.KN && (
      isBlockingGeneration || translationStatus !== 'ready' || !snapshot || snapshot.status !== 'complete'
    )) {
      showToast(translationStatus === 'loading'
        ? 'Please wait for Agreement of Sale fields to finish translating.'
        : 'Complete Kannada field translations are required before this document can be saved.', 'error');
      return;
    }
    const validationErrors = validateAllTabs();
    if (Object.keys(validationErrors).length > 0) {
      const firstTabIndex = AGREEMENT_OF_SALE_WIZARD_TABS.findIndex(tab => tab.groups.some(group => group.questions.some(question => validationErrors[question.id])));
      if (firstTabIndex >= 0) setCurrentTabIndex(firstTabIndex);
      showToast('Please complete all required fields before saving.', 'error');
      return;
    }
    if (selectedTaskId && !assignedTask) return showToast('The assigned task is still loading. Refresh the task list before saving.', 'error');
    if (!selectedClientId) return showToast('Please select a client before saving.', 'error');
    const matterId = selectedMatterId || availableMatters[0]?.id;
    if (!matterId) return showToast('Please select a matter for this document.', 'error');
    if (assignedTask && (selectedClientId !== assignedTask.clientId || matterId !== assignedTask.matterId)) return showToast('This agreement must use the client and matter assigned to its task.', 'error');
    setIsSubmitting(true);
    try {
      const saveState = stateRef.current;
      const exportHtml = compileAgreementOfSale(saveState, language, translatedValues, templateVersion);
      const variables = Object.fromEntries(Object.entries({ ...saveState, __content__: exportHtml }).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]));
      Object.assign(variables, agreementOfSalePaymentTranslationVariables(saveState));
      const task = selectedTaskId ? tasks.find(candidate => candidate.id === selectedTaskId) : undefined;
      const document = await generateDocument(
        AGREEMENT_OF_SALE_TEMPLATE_ID,
        selectedClientId,
        matterId,
        variables,
        task?.priority || 'high',
        task?.dueDate,
        selectedTaskId || undefined,
        templateVersion,
        language,
        language === DocumentLanguage.KN ? snapshot : undefined,
      );
      if (document) {
        if (submit) await submitDocumentForReview(document.id);
        setSelectedDocumentId(document.id);
        setSelectedTaskId(null);
        setActiveTab('document_editor');
        showToast(submit ? 'Agreement saved and submitted for Partner review!' : 'Agreement saved to Document Vault!', 'success');
      }
    } catch (error: any) {
      showToast(error?.message || 'Failed to save agreement. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div onBlurCapture={agreementBlurValidation('sale', state, setErrors)} className={`flex h-full max-h-full flex-col overflow-hidden ${isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      {clientPrefill.control}
      <StaffPartyAutofillProvider agreement="sale" templateId="tpl_agreement_of_sale" state={{ ...state, vendors: agreementParties('vendor'), purchasers: agreementParties('purchaser'), witnesses: witnessRows() }} getState={() => ({ ...stateRef.current, vendors: agreementParties('vendor'), purchasers: agreementParties('purchaser'), witnesses: witnessRows() })}
        onApply={next => { stateRef.current = next; setState(next); setErrors({}); }} >
      <div className="shrink-0 border-b border-slate-200 bg-[#F7F5F2] dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2"><FileText size={16} className="text-blue-600" /><span className="text-xs font-bold uppercase tracking-widest text-blue-700">Agreement of Sale</span></div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <span>Language</span>
              <select
                value={language}
                onChange={event => { flushClauseEdits(); setLanguage(event.target.value as DocumentLanguage); }}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value={DocumentLanguage.EN}>English</option>
                <option value={DocumentLanguage.KN}>ಕನ್ನಡ (Kannada)</option>
              </select>
            </label>
            <button type="button" onClick={() => { flushClauseEdits(); setShowPreview(value => !value); }} className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"><Eye size={13} /> {showPreview ? 'Hide Preview' : 'Show Preview'}</button><button type="button" onClick={() => { flushClauseEdits(); setActiveTab('document_generator'); }} className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"><X size={13} /> Exit Wizard</button>
          </div>
        </div>
        {language === DocumentLanguage.KN && <div role="status" className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-6 py-2.5 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <TriangleAlert size={14} className="shrink-0" />
          {compilation.error || !kannadaStaticTextReady
            ? (compilation.error || 'Approved Kannada Agreement of Sale content is unavailable for this template version.')
            : translationStatus === 'failed'
              ? <><span>{translationStatusMessage}</span><button type="button" onClick={retranslate} className="ml-auto font-semibold underline">Retry</button></>
              : translationStatus === 'loading'
                ? 'Translating eligible Agreement of Sale fields…'
                : translationStatus === 'ready'
                  ? 'Field translations are ready. Review the Kannada document before saving.'
                  : 'Waiting for eligible fields to be translated.'}
        </div>}
        <div className="flex items-stretch overflow-x-auto px-6">
          {AGREEMENT_OF_SALE_WIZARD_TABS.map((tab, index) => <button type="button" key={tab.id} onClick={() => navigateToTab(index)} className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 px-5 py-3 text-sm font-semibold ${index === currentTabIndex ? 'border-blue-600 text-blue-700 dark:border-blue-400 dark:text-blue-400' : index < currentTabIndex ? 'border-transparent text-blue-600' : 'border-transparent text-slate-500'}`}>{index < currentTabIndex && <CheckCircle2 size={14} />}{tab.label}</button>)}
        </div>
        <div className="flex border-b border-slate-200 px-4 py-2 lg:hidden dark:border-slate-800">
          <button type="button" onClick={() => setShowPreview(false)} aria-pressed={!showPreview} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${!showPreview ? 'bg-blue-700 text-white' : 'text-slate-600 dark:text-slate-300'}`}>Form</button>
          <button type="button" onClick={() => setShowPreview(true)} aria-pressed={showPreview} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${showPreview ? 'bg-blue-700 text-white' : 'text-slate-600 dark:text-slate-300'}`}>Preview</button>
        </div>
        <div className="h-1 bg-slate-200 dark:bg-slate-900"><div className="h-full bg-blue-600 transition-all" style={{ width: `${((currentTabIndex + 1) / AGREEMENT_OF_SALE_WIZARD_TABS.length) * 100}%` }} /></div>
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div ref={formScrollRef} className={`${showPreview ? 'w-[480px] lg:w-[540px] xl:w-[580px]' : 'mx-auto w-full max-w-3xl'} ${showPreview ? 'hidden lg:block' : 'block'} shrink-0 overflow-y-auto`}>
          <div className="px-8 py-8">
            <div className="mb-6">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">Step {currentTabIndex + 1} of {AGREEMENT_OF_SALE_WIZARD_TABS.length}</span>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{Math.round(((currentTabIndex + 1) / AGREEMENT_OF_SALE_WIZARD_TABS.length) * 100)}% Complete</span>
              </div>
              <div className="mb-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${AGREEMENT_OF_SALE_WIZARD_TABS.length}, minmax(0, 1fr))` }} aria-hidden="true">
                {AGREEMENT_OF_SALE_WIZARD_TABS.map((tab, index) => <div key={tab.id} className={`h-1.5 rounded-full transition-all duration-300 ${index < currentTabIndex ? 'bg-emerald-500 dark:bg-emerald-400' : index === currentTabIndex ? 'bg-blue-600 shadow-sm dark:bg-blue-400' : 'bg-slate-200 dark:bg-slate-800'}`} title={`${index + 1}. ${tab.label}`} />)}
              </div>
              <h2 className="text-xl font-bold">{currentTab.label}</h2>
            </div>
            {currentTab.groups.map(group => <div key={group.id} className="mb-8">
              <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-2 dark:border-slate-800"><h3 className="text-base font-bold text-slate-700 dark:text-slate-200">{group.title}</h3><button type="button" onClick={() => setActiveFaqKey(activeFaqKey === group.id ? null : group.id)} className="flex items-center gap-1 text-xs font-medium text-blue-600"><HelpCircle size={14} /> FAQ</button></div>
              {activeFaqKey === group.id && <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm leading-relaxed text-blue-900 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200" dangerouslySetInnerHTML={{ __html: AGREEMENT_OF_SALE_FAQ_CONTENT[currentTab.id === 'considerationPayment' ? 'consideration' : currentTab.id === 'scheduleProperty' ? 'property' : currentTab.id] || AGREEMENT_OF_SALE_FAQ_CONTENT.parties }} />}
              {group.questions.map(question => {
                // Respect showIf — skip rendering if the condition is false
                if (group.id === 'vendor' || group.id === 'purchaser') return null;
                if (question.showIf && !question.showIf(state)) return null;
                const questionId = String(question.id);

                if (PARTY_IDENTITY_NAME_FIELD_IDS.has(questionId)) return null;

                const pairedNameId = PARTY_IDENTITY_PAIR_BY_SELECT_ID[questionId];
                if (pairedNameId) {
                  const pairedNameQuestion = group.questions.find(candidate => String(candidate.id) === pairedNameId);
                  if (pairedNameQuestion && (!pairedNameQuestion.showIf || pairedNameQuestion.showIf(state))) {
                    const pairQuestions = [question, pairedNameQuestion];
                    return (
                      <div key={`identity-pair-${questionId}`} className="mb-5 grid grid-cols-1 gap-3 min-[420px]:grid-cols-[minmax(9rem,0.8fr)_minmax(0,2fr)]">
                        {pairQuestions.map(pairedQuestion => {
                          const pairedId = String(pairedQuestion.id);
                          const pairedError = errors[pairedId];
                          return <div key={pairedId} data-question-id={pairedId} className="min-w-0">
                            <label htmlFor={`agreement-of-sale-${pairedId}`} className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-300">{pairedQuestion.label}{pairedQuestion.required && <span className="ml-1 text-rose-500">*</span>}</label>
                            {pairedQuestion.helpText && <p className="mb-2 text-xs leading-relaxed text-slate-500">{pairedQuestion.helpText}</p>}
                            <Field question={pairedQuestion} state={state} language={language} error={pairedError} onUpdate={updateState} onFocusField={scrollToFieldInPreview} />
                            {pairedError && <p className="mt-1 text-xs text-rose-500">{pairedError}</p>}
                          </div>;
                        })}
                      </div>
                    );
                  }
                }

                // Button-based controls render as a labeled row without a wrapping <label>.
                if (question.type === 'checkbox' || question.type === 'yesno') {
                  return (
                    <div key={String(question.id)} data-question-id={String(question.id)} className="mb-5">
                      <p className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-300">{question.label}</p>
                      {question.helpText && <p className="mb-2 text-xs leading-relaxed text-slate-500">{question.helpText}</p>}
                      <Field question={question} state={state} language={language} error={errors[String(question.id)]} onUpdate={updateState} onFocusField={scrollToFieldInPreview} />
                    </div>
                  );
                }

                return (
                  <div key={String(question.id)} data-question-id={String(question.id)} className="mb-5">
                    <label htmlFor={`agreement-of-sale-${questionId}`} className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-300">{question.label}{question.required && <span className="ml-1 text-rose-500">*</span>}</label>
                    {question.helpText && <p className="mb-2 text-xs leading-relaxed text-slate-500">{question.helpText}</p>}
                    <Field question={question} state={state} language={language} error={errors[String(question.id)]} onUpdate={updateState} onFocusField={scrollToFieldInPreview} />
                    {errors[String(question.id)] && <p className="mt-1 text-xs text-rose-500">{errors[String(question.id)]}</p>}
                  </div>
                );
              })}
              {(group.id === 'vendor' || group.id === 'purchaser') && <AgreementPartyRepeater role={group.id === 'vendor' ? 'vendor' : 'purchaser'} values={agreementParties(group.id === 'vendor' ? 'vendor' : 'purchaser')} errors={errors} onChange={rows => changeAgreementParties(group.id === 'vendor' ? 'vendor' : 'purchaser', rows)} onFocusField={scrollToFieldInPreview} />}
              {group.id === 'witnesses' && <div className="mb-5" data-question-id="witness1Name">
                <p className="mb-2 text-sm text-slate-600 dark:text-slate-300">Witnesses are optional. Add as many witnesses as required for this agreement.</p>
                {witnessRows().map((witness, index) => <fieldset key={witness.id} className="mb-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <legend className="flex w-full items-center justify-between gap-2 px-1 text-sm font-bold"><span>Witness {index + 1}</span><PartyUploadButton scopeId="witnesses" instanceId={witness.id} label={`Witness ${index + 1}`} /></legend>
                  <label className="mb-3 block text-sm font-semibold" htmlFor={`agreement-of-sale-witness-${witness.id}-name`}>Full name<input id={`agreement-of-sale-witness-${witness.id}-name`} value={witness.name} onFocus={() => scrollToFieldInPreview(`witness${index + 1}Name`)} onChange={event => changeWitness(witness.id, 'name', event.target.value)} className={`${inputClass} mt-1`} /></label>
                  <label className="block text-sm font-semibold" htmlFor={`agreement-of-sale-witness-${witness.id}-address`}>Full residential address<textarea id={`agreement-of-sale-witness-${witness.id}-address`} value={witness.address} onFocus={() => scrollToFieldInPreview(`witness${index + 1}Address`)} onChange={event => changeWitness(witness.id, 'address', event.target.value)} rows={2} className={`${inputClass} mt-1 resize-y`} /></label>
                  <button type="button" onClick={() => removeWitness(witness.id)} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 hover:underline dark:text-rose-300"><Trash2 size={13} /> Remove witness {index + 1}</button>
                </fieldset>)}
                <button type="button" onClick={addWitness} className="mt-1 inline-flex items-center gap-2 rounded-lg border border-blue-300 px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-300"><Plus size={15} /> Add witness</button>
              </div>}
            </div>)}

            {currentTabIndex === AGREEMENT_OF_SALE_WIZARD_TABS.length - 1 && <div className="rounded-2xl border-2 border-blue-200 bg-blue-50/70 p-6 dark:border-blue-900/50 dark:bg-slate-900/80"><h3 className="mb-4 flex items-center gap-2 text-base font-bold"><FileText size={16} className="text-blue-600" /> Save to Document Vault</h3>{selectedTaskId ? <AssignedTaskClientMatterSummary taskId={selectedTaskId} task={assignedTask} clients={clients} matters={matters} className="mb-4" /> : <><label className="mb-4 block text-sm font-semibold">Client<select value={selectedClientId} onChange={event => { setSelectedClientId(event.target.value); setSelectedMatterId(''); }} className={`${inputClass} mt-1`}><option value="">Select client...</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label><div className="mb-4 flex justify-end"><button type="button" onClick={() => setIsCreateModalOpen(true)} disabled={!canInviteClients(currentUser)} className="text-xs font-bold text-blue-600 disabled:opacity-40">+ Create New Client</button></div><label className="block text-sm font-semibold">Matter<select value={selectedMatterId || availableMatters[0]?.id || ''} onChange={event => setSelectedMatterId(event.target.value)} className={`${inputClass} mt-1`}><option value="">Select matter...</option>{availableMatters.map(matter => <option key={matter.id} value={matter.id}>{matter.title} ({matter.matterCode})</option>)}</select></label></>}<div className="mt-5 flex flex-wrap gap-3"><button type="button" onClick={() => handleSaveToVault(false)} disabled={isSubmitting || isKannadaGenerationBlocked || Boolean(selectedTaskId && !assignedTask)} title={isKannadaGenerationBlocked ? 'Approved Kannada legal text and a complete translation snapshot are required.' : undefined} className="flex items-center gap-2 rounded-xl bg-slate-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><Save size={14} /> Save Draft to Vault</button><button type="button" onClick={() => handleSaveToVault(true)} disabled={isSubmitting || isKannadaGenerationBlocked || Boolean(selectedTaskId && !assignedTask)} title={isKannadaGenerationBlocked ? 'Approved Kannada legal text and a complete translation snapshot are required.' : undefined} className="flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><Send size={14} /> {isSubmitting ? 'Saving...' : 'Save & Submit for Partner Review'}</button></div></div>}

            <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-6 dark:border-slate-800"><button type="button" onClick={() => { flushClauseEdits(); setCurrentTabIndex(index => Math.max(0, index - 1)); }} disabled={currentTabIndex === 0} className="flex items-center gap-2 rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold disabled:opacity-40 dark:border-slate-800"><ChevronLeft size={16} /> Back</button>{currentTabIndex < AGREEMENT_OF_SALE_WIZARD_TABS.length - 1 && <button type="button" onClick={goNext} className="flex items-center gap-2 rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white"><span>Save and Continue</span><ChevronRight size={16} /></button>}</div>
          </div>
        </div>
        {showPreview && <div className="flex min-w-[500px] flex-1 flex-col overflow-hidden border-l border-slate-200 dark:border-slate-800">
          <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-[#F7F5F2] px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Live Agreement Preview</span>
              <span className="rounded-full bg-[#dbeaff] px-2.5 py-0.5 text-[11px] font-medium text-[#1e40af] dark:bg-blue-950 dark:text-blue-300">Auto-scroll Sync</span>
              {language === DocumentLanguage.KN && <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${compilation.error || translationStatus === 'failed' ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' : translationStatus === 'ready' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'}`}>
                {compilation.error ? 'Kannada unavailable' : translationStatus === 'failed' ? 'Translation error' : translationStatus === 'ready' ? 'Translated' : translationStatus === 'loading' ? 'Translating…' : 'Pending'}
              </span>}
            </div>
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-600 dark:bg-emerald-400" />Real-time</span>
              <button type="button" onClick={() => { flushClauseEdits(); setShowPreview(false); }} className="flex items-center gap-1 text-xs text-slate-500"><Eye size={14} /> Hide</button>
            </div>
          </div>
          <div className="flex flex-1 justify-center overflow-y-auto bg-[#e8e6e3] p-6 dark:bg-[#121316]">
            <div className="flex min-h-full w-full max-w-[850px] flex-col overflow-hidden rounded-sm border border-slate-200/80 bg-white shadow-[0_10px_15px_-3px_rgba(0,0,0,0.1),0_4px_6px_-4px_rgba(0,0,0,0.1)] dark:border-slate-800 dark:bg-slate-900">
              <iframe ref={iframeRef} srcDoc={compiledHtml} title="Live Agreement Preview" className="h-full min-h-0 w-full flex-1 border-0 bg-white dark:bg-slate-900" style={{ height: '100%' }} onLoad={() => { const clauseId = pendingClauseFocusRef.current; if (clauseId) { pendingClauseFocusRef.current = null; iframeRef.current?.contentWindow?.postMessage({ type: 'preview-clause-focus', clauseId }, '*'); return; } const focusedField = lastFocusedFieldRef.current; if (focusedField) window.setTimeout(() => scrollToFieldInPreview(focusedField, false, false), 40); }} />
            </div>
          </div>
        </div>}
      </div>
      <CreateClientModal isOpen={isCreateModalOpen && !selectedTaskId} onClose={() => setIsCreateModalOpen(false)} onCreated={(client, matter) => { setSelectedClientId(client.id); setSelectedMatterId(matter.id); }} />
    </StaffPartyAutofillProvider>
    </div>
  );
};

export default AgreementOfSaleWizard;
