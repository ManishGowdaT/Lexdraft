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
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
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
  PaymentInstallment,
  PaymentMethod,
  AgreementOfSaleWizardState,
} from '../../types/agreementOfSaleWizardTypes';
import { compileAgreementOfSale } from '../../utils/AgreementOfSaleCompiler';
import type { WizardQuestion } from '../../types/agreementOfSaleWizardTypes';
import { canInviteClients } from '../../utils/permissions';

const inputClass = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100';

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

const PaymentInstallmentRepeater: React.FC<{
  values: PaymentInstallment[];
  onChange: (values: PaymentInstallment[]) => void;
  onFocusField: (field: string) => void;
}> = ({ values, onChange, onFocusField }) => {
  const update = (index: number, updates: Partial<PaymentInstallment>) => {
    onChange(values.map((row, rowIndex) => rowIndex === index ? { ...row, ...updates } : row));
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
                <NumericInput value={row.amount} min={0} onFocus={() => onFocusField(`paymentInstallments.${index}.amount`)} onChange={value => update(index, { amount: value === '' ? 0 : value })} className={`${inputClass} mt-1`} />
              </label>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Amount in Words <span className="font-normal text-slate-400">(optional)</span>
                <input value={row.amountInWords} onFocus={() => onFocusField(`paymentInstallments.${index}.amountInWords`)} onChange={event => update(index, { amountInWords: event.target.value })} className={`${inputClass} mt-1`} placeholder="Rupees Three Lakhs only" />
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
                    <input value={row.instrumentNumber} onFocus={() => onFocusField(`paymentInstallments.${index}.instrumentNumber`)} onChange={event => update(index, { instrumentNumber: event.target.value })} className={`${inputClass} mt-1`} placeholder={cfg.instrumentPlaceholder} />
                  </label>
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Date
                    <input type="date" value={row.date} onFocus={() => onFocusField(`paymentInstallments.${index}.date`)} onChange={event => update(index, { date: event.target.value })} className={`${inputClass} mt-1`} />
                  </label>
                </div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">{cfg.bankLabel}
                  <input value={row.bank} onFocus={() => onFocusField(`paymentInstallments.${index}.bank`)} onChange={event => update(index, { bank: event.target.value })} className={`${inputClass} mt-1`} placeholder={cfg.bankPlaceholder} />
                </label>
              </>
            )}

            {/* Cash: only show date */}
            {isCash && (
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">Date of Cash Payment
                <input type="date" value={row.date} onFocus={() => onFocusField(`paymentInstallments.${index}.date`)} onChange={event => update(index, { date: event.target.value })} className={`${inputClass} mt-1`} />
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
}> = ({ question, state, error, onUpdate, onFocusField }) => {
  const key = question.id as keyof AgreementOfSaleWizardState;
  const rawValue = state[key];
  const value = typeof rawValue === 'string' || typeof rawValue === 'number' ? rawValue : '';
  const textValue = String(value);
  const textareaRef = useAutoGrow(textValue);

  if (question.id === 'paymentInstallments') {
    return <PaymentInstallmentRepeater values={state.paymentInstallments} onChange={paymentInstallments => onUpdate({ paymentInstallments })} onFocusField={onFocusField} />;
  }

  if (question.type === 'checkbox') {
    const checked = rawValue === true;
    return (
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onUpdate({ [key]: !checked } as Partial<AgreementOfSaleWizardState>)}
        className={`inline-flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
          checked
            ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200'
            : 'border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400'
        }`}
      >
        <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
          checked ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300 dark:border-slate-600'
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

  if (question.type === 'textarea') {
    return <textarea ref={textareaRef} value={textValue} onFocus={() => onFocusField(String(question.id))} onChange={event => onUpdate({ [key]: event.target.value } as Partial<AgreementOfSaleWizardState>)} placeholder={question.placeholder} rows={4} className={`${inputClass} resize-none overflow-hidden ${error ? 'border-rose-500' : ''}`} aria-invalid={Boolean(error)} />;
  }

  if (question.type === 'date') {
    return <input type="date" value={textValue} onFocus={() => onFocusField(String(question.id))} onChange={event => onUpdate({ [key]: event.target.value } as Partial<AgreementOfSaleWizardState>)} className={`${inputClass} ${error ? 'border-rose-500' : ''}`} aria-invalid={Boolean(error)} />;
  }

  if (question.type === 'number') {
    return <NumericInput value={typeof rawValue === 'number' ? rawValue : ''} min={0} onFocus={() => onFocusField(String(question.id))} onChange={next => onUpdate({ [key]: next === '' ? 0 : next } as Partial<AgreementOfSaleWizardState>)} className={`${inputClass} ${error ? 'border-rose-500' : ''}`} placeholder={question.placeholder} />;
  }

  return <input type="text" value={textValue} onFocus={() => onFocusField(String(question.id))} onChange={event => onUpdate({ [key]: event.target.value } as Partial<AgreementOfSaleWizardState>)} placeholder={question.placeholder} className={`${inputClass} ${error ? 'border-rose-500' : ''}`} aria-invalid={Boolean(error)} />;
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
    generateDocument,
    submitDocumentForReview,
    showToast,
  } = useApp();
  const isDark = theme === 'dark';
  const [state, setState] = useState<AgreementOfSaleWizardState>({ ...DEFAULT_AGREEMENT_OF_SALE_WIZARD_STATE, paymentInstallments: [{ ...DEFAULT_PAYMENT_INSTALLMENT }] });
  const [currentTabIndex, setCurrentTabIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [activeFaqKey, setActiveFaqKey] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState(clients[0]?.id || '');
  const [selectedMatterId, setSelectedMatterId] = useState('');
  const [previewHeight, setPreviewHeight] = useState(1100);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const lastFocusedFieldRef = useRef<string | null>(null);

  const currentTab = AGREEMENT_OF_SALE_WIZARD_TABS[currentTabIndex];
  const availableMatters = useMemo(() => matters.filter(matter => matter.clientId === selectedClientId && matter.status === 'active'), [matters, selectedClientId]);
  const compiledHtml = useMemo(() => compileAgreementOfSale(state), [state]);

  useEffect(() => {
    if (!selectedClientId && clients[0]?.id) setSelectedClientId(clients[0].id);
  }, [clients, selectedClientId]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (event.data?.type === 'lexdraft-iframe-height' && Number.isFinite(event.data.height)) setPreviewHeight(Math.max(700, Number(event.data.height)));
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const updateState = useCallback((updates: Partial<AgreementOfSaleWizardState>) => {
    setState(previous => ({ ...previous, ...updates }));
    setErrors(previous => {
      const next = { ...previous };
      Object.keys(updates).forEach(key => delete next[key]);
      return next;
    });
  }, []);

  const scrollToFieldInPreview = useCallback((field: string) => {
    lastFocusedFieldRef.current = field;
    iframeRef.current?.contentWindow?.postMessage({ type: 'lexdraft-scroll-to', fieldKey: field, smooth: true, flash: true }, '*');
  }, []);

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

  const navigateToTab = (targetIndex: number) => {
    if (targetIndex <= currentTabIndex) {
      setCurrentTabIndex(targetIndex);
      return;
    }
    const errorsBeforeTarget = collectValidationErrors(AGREEMENT_OF_SALE_WIZARD_TABS.slice(0, targetIndex));
    if (Object.keys(errorsBeforeTarget).length > 0) {
      setErrors(errorsBeforeTarget);
      const firstInvalidTab = AGREEMENT_OF_SALE_WIZARD_TABS.findIndex(tab => tab.groups.some(group => group.questions.some(question => errorsBeforeTarget[question.id])));
      if (firstInvalidTab >= 0) setCurrentTabIndex(firstInvalidTab);
      showToast('Please complete the earlier required fields before opening this step.', 'error');
      return;
    }
    setCurrentTabIndex(targetIndex);
  };

  const goNext = () => {
    if (!validateCurrentTab()) {
      showToast('Please fill all required fields before proceeding.', 'error');
      return;
    }
    if (currentTabIndex < AGREEMENT_OF_SALE_WIZARD_TABS.length - 1) setCurrentTabIndex(index => index + 1);
  };

  const handleSaveToVault = async (submit = false) => {
    const validationErrors = validateAllTabs();
    if (Object.keys(validationErrors).length > 0) {
      const firstTabIndex = AGREEMENT_OF_SALE_WIZARD_TABS.findIndex(tab => tab.groups.some(group => group.questions.some(question => validationErrors[question.id])));
      if (firstTabIndex >= 0) setCurrentTabIndex(firstTabIndex);
      showToast('Please complete all required fields before saving.', 'error');
      return;
    }
    if (!selectedClientId) return showToast('Please select a client before saving.', 'error');
    const matterId = selectedMatterId || availableMatters[0]?.id;
    if (!matterId) return showToast('Please select a matter for this document.', 'error');
    setIsSubmitting(true);
    try {
      const variables = Object.fromEntries(Object.entries({ ...state, __content__: compiledHtml }).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]));
      const task = selectedTaskId ? tasks.find(candidate => candidate.id === selectedTaskId) : undefined;
      const document = await generateDocument(AGREEMENT_OF_SALE_TEMPLATE_ID, selectedClientId, matterId, variables, task?.priority || 'high', task?.dueDate, selectedTaskId || undefined, 'latest', 'en');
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
    <div className={`flex h-full max-h-full flex-col overflow-hidden ${isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      <div className="shrink-0 border-b border-slate-200 bg-[#F7F5F2] dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2"><FileText size={16} className="text-emerald-600" /><span className="text-xs font-bold uppercase tracking-widest text-emerald-700">Agreement of Sale</span></div>
          <div className="flex items-center gap-2"><button type="button" onClick={() => setShowPreview(value => !value)} className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"><Eye size={13} /> {showPreview ? 'Hide Preview' : 'Show Preview'}</button><button type="button" onClick={() => { setActiveTab('document_generator'); }} className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"><X size={13} /> Exit Wizard</button></div>
        </div>
        <div className="flex items-stretch overflow-x-auto px-6">
          {AGREEMENT_OF_SALE_WIZARD_TABS.map((tab, index) => <button type="button" key={tab.id} onClick={() => navigateToTab(index)} className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 px-5 py-3 text-sm font-semibold ${index === currentTabIndex ? 'border-emerald-600 text-emerald-700 dark:border-emerald-400 dark:text-emerald-400' : index < currentTabIndex ? 'border-transparent text-emerald-600' : 'border-transparent text-slate-500'}`}>{index < currentTabIndex && <CheckCircle2 size={14} />}{tab.label}</button>)}
        </div>
        <div className="h-1 bg-slate-200 dark:bg-slate-900"><div className="h-full bg-emerald-600 transition-all" style={{ width: `${((currentTabIndex + 1) / AGREEMENT_OF_SALE_WIZARD_TABS.length) * 100}%` }} /></div>
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className={`${showPreview ? 'w-[480px] lg:w-[540px] xl:w-[580px]' : 'mx-auto w-full max-w-3xl'} shrink-0 overflow-y-auto`}>
          <div className="px-8 py-8">
            <div className="mb-8"><p className="mb-2 text-xs font-bold uppercase tracking-widest text-emerald-600">Step {currentTabIndex + 1} of {AGREEMENT_OF_SALE_WIZARD_TABS.length}</p><h2 className="text-xl font-bold">{currentTab.label}</h2></div>
            {currentTab.groups.map(group => <div key={group.id} className="mb-8">
              <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-2 dark:border-slate-800"><h3 className="text-base font-bold text-slate-700 dark:text-slate-200">{group.title}</h3><button type="button" onClick={() => setActiveFaqKey(activeFaqKey === group.id ? null : group.id)} className="flex items-center gap-1 text-xs font-medium text-emerald-600"><HelpCircle size={14} /> FAQ</button></div>
              {activeFaqKey === group.id && <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-relaxed text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200" dangerouslySetInnerHTML={{ __html: AGREEMENT_OF_SALE_FAQ_CONTENT[currentTab.id === 'considerationPayment' ? 'consideration' : currentTab.id === 'scheduleProperty' ? 'property' : currentTab.id] || AGREEMENT_OF_SALE_FAQ_CONTENT.parties }} />}
              {group.questions.map(question => {
                // Respect showIf — skip rendering if the condition is false
                if (question.showIf && !question.showIf(state)) return null;

                // Checkbox type: render as a toggle row with no wrapping <label>
                if (question.type === 'checkbox') {
                  return (
                    <div key={String(question.id)} className="mb-3">
                      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{question.label}</p>
                      <Field question={question} state={state} error={errors[String(question.id)]} onUpdate={updateState} onFocusField={scrollToFieldInPreview} />
                    </div>
                  );
                }

                return (
                  <div key={String(question.id)} className="mb-5">
                    <label className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-300">{question.label}{question.required && <span className="ml-1 text-rose-500">*</span>}</label>
                    {question.helpText && <p className="mb-2 text-xs leading-relaxed text-slate-500">{question.helpText}</p>}
                    <Field question={question} state={state} error={errors[String(question.id)]} onUpdate={updateState} onFocusField={scrollToFieldInPreview} />
                    {errors[String(question.id)] && <p className="mt-1 text-xs text-rose-500">{errors[String(question.id)]}</p>}
                  </div>
                );
              })}
            </div>)}

            {currentTabIndex === AGREEMENT_OF_SALE_WIZARD_TABS.length - 1 && <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 p-6 dark:border-emerald-900/50 dark:bg-slate-900/80"><h3 className="mb-4 flex items-center gap-2 text-base font-bold"><FileText size={16} className="text-emerald-600" /> Save to Document Vault</h3><label className="mb-4 block text-sm font-semibold">Client<select value={selectedClientId} onChange={event => { setSelectedClientId(event.target.value); setSelectedMatterId(''); }} className={`${inputClass} mt-1`}><option value="">Select client...</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label><div className="mb-4 flex justify-end"><button type="button" onClick={() => setIsCreateModalOpen(true)} disabled={!canInviteClients(currentUser)} className="text-xs font-bold text-emerald-600 disabled:opacity-40">+ Create New Client</button></div><label className="block text-sm font-semibold">Matter<select value={selectedMatterId || availableMatters[0]?.id || ''} onChange={event => setSelectedMatterId(event.target.value)} className={`${inputClass} mt-1`}><option value="">Select matter...</option>{availableMatters.map(matter => <option key={matter.id} value={matter.id}>{matter.title} ({matter.matterCode})</option>)}</select></label><div className="mt-5 flex flex-wrap gap-3"><button type="button" onClick={() => handleSaveToVault(false)} disabled={isSubmitting} className="flex items-center gap-2 rounded-xl bg-slate-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><Save size={14} /> Save Draft to Vault</button><button type="button" onClick={() => handleSaveToVault(true)} disabled={isSubmitting} className="flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><Send size={14} /> {isSubmitting ? 'Saving...' : 'Save & Submit for Partner Review'}</button></div></div>}

            <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-6 dark:border-slate-800"><button type="button" onClick={() => setCurrentTabIndex(index => Math.max(0, index - 1))} disabled={currentTabIndex === 0} className="flex items-center gap-2 rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold disabled:opacity-40 dark:border-slate-800"><ChevronLeft size={16} /> Back</button>{currentTabIndex < AGREEMENT_OF_SALE_WIZARD_TABS.length - 1 && <button type="button" onClick={goNext} className="flex items-center gap-2 rounded-lg bg-emerald-700 px-6 py-2.5 text-sm font-semibold text-white"><span>Save and Continue</span><ChevronRight size={16} /></button>}</div>
          </div>
        </div>
        {showPreview && <div className="flex min-w-0 flex-1 flex-col overflow-hidden border-l border-slate-200 dark:border-slate-800"><div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-[#F7F5F2] px-4 py-3 dark:border-slate-800 dark:bg-slate-900"><span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Live Agreement Preview</span><button type="button" onClick={() => setShowPreview(false)} className="flex items-center gap-1 text-xs text-slate-500"><Eye size={14} /> Hide</button></div><div className="min-h-0 flex-1 overflow-y-auto bg-[#e8e6e3] p-6 dark:bg-[#121316]"><iframe ref={iframeRef} srcDoc={compiledHtml} title="Live Agreement Preview" className="w-full border-0 bg-white" style={{ height: `${previewHeight}px`, minHeight: '700px' }} onLoad={() => { if (lastFocusedFieldRef.current) scrollToFieldInPreview(lastFocusedFieldRef.current); }} /></div></div>}
      </div>
      <CreateClientModal isOpen={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} onCreated={(client, matter) => { setSelectedClientId(client.id); setSelectedMatterId(matter.id); }} />
    </div>
  );
};

export default AgreementOfSaleWizard;
