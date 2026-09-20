import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Wand2,
  FileText,
  Sparkles,
  ArrowRight,
  Edit3,
  Save,
  Home,
  ChevronRight,
  Eye,
  X
} from 'lucide-react';
import { LegalTemplate, TaskPriority } from '../../types';
import { compileHouseAgreement, insertClause, formatAsNumberedClause, renumberClauses } from '../../utils/HouseAgreementCompiler';
import { DEFAULT_HOUSE_WIZARD_STATE } from '../../types/houseWizardTypes';
import { DocumentLanguage } from '../../../shared/localization/types';
import { TEMPLATE_VERSION_TRANSLATIONS } from '../../../shared/localization/templates';
import { sanitizeHtml } from '../../utils/sanitize';
import { CreateClientModal } from '../common/CreateClientModal';
import { NumericInput } from '../common/NumericInput';
import { useTranslatedDocumentValues } from '../../hooks/useTranslatedDocumentValues';
import { PageHeader } from '../common/PageHeader';
import { canInviteClients } from '../../utils/permissions';
import { dataRepository } from '../../services/dataRepository';
import { PdfTemplateGenerator } from './PdfTemplateGenerator';
import { renderDocxHtml } from '../templates/ManualDocxTemplateCreator';
import { RELEASE_DEED_TEMPLATE_ID } from '../../config/agreements/releaseDeedConfig';
import { LEASE_AGREEMENT_TEMPLATE_ID } from '../../config/agreements/leaseAgreementConfig';
import { TRUST_DEED_TEMPLATE_ID } from '../../config/agreements/trustDeedConfig';

export const DocumentGenerator: React.FC = () => {
  const {
    templates,
    selectedTemplateId,
    setSelectedTemplateId,
    generateDocument,
    setActiveTab,
    setSelectedDocumentId,
    theme,
    clients,
    matters,
    tasks,
    selectedTaskId,
    setSelectedTaskId,
    showToast,
    currentUser
  } = useApp();

  const isDark = theme === 'dark';
  const [step, setStep] = useState<1 | 2 | 3>(selectedTemplateId ? 2 : 1);
  const [activeTemplateId, setActiveTemplateId] = useState<string>(selectedTemplateId || '');
  const [selectedVersion, setSelectedVersion] = useState<string>('latest');
  const [language, setLanguage] = useState<DocumentLanguage>(DocumentLanguage.EN);
  const [clientId, setClientId] = useState<string>('');
  const [matterId, setMatterId] = useState<string>('');
  const [priority, setPriority] = useState<TaskPriority>('high');
  const [dueDate, setDueDate] = useState<string>(new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  // Keep track of values changed locally so a delayed template/draft
  // hydration can update untouched fields without overwriting active edits.
  const dirtyFieldKeysRef = useRef<Set<string>>(new Set());
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [loadedTemplate, setLoadedTemplate] = useState<LegalTemplate | null>(null);
  const [manualSectionIndex, setManualSectionIndex] = useState(0);

  useEffect(() => {
    if (selectedTemplateId) {
      setActiveTemplateId(selectedTemplateId);
      setStep(2);
    } else {
      setActiveTemplateId('');
      setStep(1);
    }
  }, [selectedTemplateId]);

  const listedTemplate = templates.find(t => t.id === activeTemplateId);
  // After activation the app-level template list can still contain the
  // pre-activation snapshot. Prefer the freshly fetched record for an
  // explicitly selected template so the generator never renders stale state.
  const selectedTemplate: LegalTemplate | null = selectedTemplateId
    ? (loadedTemplate || listedTemplate || null)
    : (step >= 2 ? (listedTemplate || null) : null);
  const isManualDocxTemplate = selectedTemplate?.documentType === 'manual_docx'
    || Boolean(selectedTemplate?.manualDocxModel?.blocks?.length);
  const isPartner = currentUser.role === 'boss';
  const isGeneratorTemplate = (template: LegalTemplate) =>
    template.status === 'active' || (isPartner && template.documentType === 'manual_docx' && template.status !== 'inactive');
  const guidedWizardTemplateIds = ['tpl_house_rental', 'tpl_agreement_of_sale', RELEASE_DEED_TEMPLATE_ID, 'tpl_gift_deed', TRUST_DEED_TEMPLATE_ID, 'tpl_will', LEASE_AGREEMENT_TEMPLATE_ID];
  const isGuidedWizardTemplate = (template: LegalTemplate) => guidedWizardTemplateIds.includes(template.id) || template.documentType === 'special_power_of_attorney';
  const openLeaseAgreementWizard = () => {
    setSelectedTemplateId(null);
    setActiveTab('lease_agreement_wizard');
  };

  const listedTemplateIsPdf = Boolean(listedTemplate?.masterPdfUrl) && listedTemplate?.documentType !== 'manual_docx';
  const listedTemplateIsReady = !listedTemplate || !listedTemplateIsPdf ||
    (listedTemplate.status === 'active' && listedTemplate.processingStatus === 'active');
  const awaitingFreshSelectedTemplate = Boolean(selectedTemplateId && listedTemplate && !listedTemplateIsReady && !loadedTemplate);
  const selectedTemplateIsPdf = Boolean(selectedTemplate?.masterPdfUrl) && !isManualDocxTemplate;
  const selectedPdfIsReady = !selectedTemplate || !selectedTemplateIsPdf ||
    (selectedTemplate.status === 'active' && selectedTemplate.processingStatus === 'active');

  useEffect(() => {
    if (awaitingFreshSelectedTemplate || !selectedTemplate?.masterPdfUrl || selectedPdfIsReady) return;
    showToast('This PDF template is not active yet. Complete Partner Review and Confirm & Activate before generating.', 'warning');
    setSelectedTemplateId(null);
    setActiveTab('template_studio');
  }, [awaitingFreshSelectedTemplate, selectedTemplate, selectedPdfIsReady, setSelectedTemplateId, setActiveTab, showToast]);

  useEffect(() => {
    let cancelled = false;
    const listed = templates.find((template) => template.id === selectedTemplateId);
    const listedIsManualDocx = listed?.documentType === 'manual_docx';
    const listedIsPdf = Boolean(listed?.masterPdfUrl) && !listedIsManualDocx;
    const listedIsReady = !listed || !listedIsPdf || (listed.status === 'active' && listed.processingStatus === 'active');
    const manualModelMissing = listedIsManualDocx && !listed.manualDocxModel?.blocks?.length;
    if (!selectedTemplateId || (listed && listedIsReady && !manualModelMissing)) {
      setLoadedTemplate(null);
      return;
    }
    void dataRepository.getTemplateById(selectedTemplateId)
      .then((template) => { if (!cancelled) setLoadedTemplate(template); })
      .catch(() => { if (!cancelled) showToast('The activated template could not be loaded. Refresh and try again.', 'error'); });
    return () => { cancelled = true; };
  }, [selectedTemplateId, templates, showToast]);

  // ── Translation pipeline (for tpl_house_rental) ──────────────────────────
  // Input fields always remain in English; translated values used in compilation only.
  const isHouseRentalTemplate = activeTemplateId === 'tpl_house_rental';
  const {
    translatedValues: docGenTranslatedValues,
    translationStatus: docGenTranslationStatus,
    isBlockingGeneration: docGenIsBlocking,
    statusMessage: docGenTranslationMessage,
    retranslate: docGenRetranslate,
    snapshot: docGenSnapshot,
  } = useTranslatedDocumentValues({
    templateId: 'tpl_house_rental',
    templateVersion: selectedVersion === 'latest'
      ? (selectedTemplate?.version ?? 'latest')
      : selectedVersion,
    language,
    fieldValues: formValues,
    enabled: isHouseRentalTemplate,
  });

  useEffect(() => {
    if (selectedTaskId) {
      const activeTask = tasks.find(t => t.id === selectedTaskId);
      if (activeTask) {
        setClientId(activeTask.clientId);
        setMatterId(activeTask.matterId);
        setPriority(activeTask.priority);
        setDueDate(activeTask.dueDate);
      }
    } else {
      if (clients.length > 0) {
        setClientId(clients[0].id);
        const matching = matters.filter(m => m.clientId === clients[0].id && m.status === 'active');
        setMatterId(matching[0]?.id || '');
      }
    }
  }, [selectedTaskId, tasks, clients, matters]);

  const variablesToRender = useMemo(() => {
    if (!selectedTemplate) return [];
    if (selectedVersion === 'latest') {
      return selectedTemplate.extractedVariables;
    }
    const snap = selectedTemplate.versionHistory?.find(v => v.version === selectedVersion);
    return snap?.variablesSnapshot || selectedTemplate.extractedVariables;
  }, [selectedTemplate, selectedVersion]);

  const contentTemplateToRender = useMemo(() => {
    if (!selectedTemplate) return '';
    let baseTemplate = selectedTemplate.contentTemplate;
    if (selectedVersion !== 'latest') {
      const snap = selectedTemplate.versionHistory?.find(v => v.version === selectedVersion);
      baseTemplate = snap?.versionText || selectedTemplate.contentTemplate;
    }

    const dbVersion = selectedVersion === 'latest' ? selectedTemplate.version : selectedVersion;
    const templateTranslations = TEMPLATE_VERSION_TRANSLATIONS[selectedTemplate.id];
    if (templateTranslations) {
      const versionTranslations = templateTranslations[dbVersion];
      if (versionTranslations && versionTranslations[language]) {
        return versionTranslations[language].contentTemplate;
      }
    }
    return baseTemplate;
  }, [selectedTemplate, selectedVersion, language]);

  // Reset version selection when template selection changes
  useEffect(() => {
    setSelectedVersion('latest');
    setManualSectionIndex(0);
  }, [activeTemplateId]);

  useEffect(() => {
    if (selectedTemplate) {
      const initial: Record<string, any> = {};
      variablesToRender.forEach((v: any) => {
        initial[v.key] = (isManualDocxTemplate
          ? selectedTemplate.manualDocxModel?.currentValues?.[v.key]
          : undefined) ?? v.defaultValue ?? '';
      });
      setFormValues((previous) => {
        const next = { ...initial };
        const templatePrefix = `${selectedTemplate.id}:`;
        Object.keys(previous).forEach((key) => {
          if (dirtyFieldKeysRef.current.has(`${templatePrefix}${key}`)) {
            next[key] = previous[key];
          }
        });
        return next;
      });
    }
  }, [selectedTemplate, variablesToRender, isManualDocxTemplate]);

  const handleInputChange = (key: string, value: any) => {
    if (activeTemplateId) dirtyFieldKeysRef.current.add(`${activeTemplateId}:${key}`);
    setFormValues(prev => ({ ...prev, [key]: value }));
  };

  const handleAutofillPreset = () => {
    if (!selectedTemplate) return;
    const presets: Record<string, Record<string, any>> = {
      tpl_rental: {
        Landlord_Name: 'Adv. Suresh Oberoi',
        Tenant_Name: 'Karan Johar Enterprises',
        Property_Address: 'Penthouse 1201, Prestige Lakeside, Indiranagar, Bengaluru',
        Monthly_Rent: '85000',
        Security_Deposit: '510000',
        Lease_Start_Date: '2026-10-01',
        Notice_Period_Months: '3',
        Jurisdiction_City: 'Bengaluru'
      },
      tpl_nda: {
        Party_A_Name: 'Apex Legal Innovations',
        Party_B_Name: 'Quantum AI Systems LLC',
        Purpose: 'Technical diligence for patent licensing and core model deployment',
        Confidentiality_Years: '5',
        Effective_Date: new Date().toISOString().split('T')[0]
      },
      tpl_house_rental: {
        governingLaw: 'KA',
        leaseTermType: 'fixedTerm',
        leaseStartDate: '2026-09-01',
        possessionDate: '2026-09-01',
        propertyAddress: 'Flat 402, Lotus Towers, MG Road, Bengaluru',
        furnished: 'unfurnished',
        landlordName: 'Adv. Suresh Oberoi',
        landlordType: 'individual',
        tenantName: 'Aarav Mehta',
        rent: '45000',
        rentPaymentPeriod: 'monthly',
        securityDeposit: 'yes',
        securityDepositAmount: '270000'
      }
    };

    const preset = presets[selectedTemplate.id];
    if (preset) {
      setFormValues(preset);
    } else {
      const filled: Record<string, any> = {};
      selectedTemplate.extractedVariables.forEach(v => {
        filled[v.key] = v.defaultValue || `Sample ${v.label}`;
      });
      setFormValues(filled);
    }
  };

  const handleNavigateToPreview = () => {
    if (!selectedTemplate) return;
    const missing: string[] = [];
    variablesToRender.forEach((v: any) => {
      if (v.required) {
        const val = formValues[v.key];
        if (val === undefined || val === null || String(val).trim() === '') {
          missing.push(v.label || v.key);
        }
      }
    });

    if (missing.length > 0) {
      showToast(`Please fill all required fields: ${missing.join(', ')}`, 'warning');
      return;
    }

    setStep(3);
  };

  const handleGenerate = async () => {
    if (!selectedTemplate || !clientId || !matterId) {
      showToast('Please select a client and matter.', 'warning');
      return;
    }
    // GENERATION SAFETY (Requirement #5): block if translation is pending or failed.
    if (isHouseRentalTemplate && docGenIsBlocking) {
      if (docGenTranslationStatus === 'loading') {
        showToast('Please wait — field values are still being translated.', 'warning');
      } else {
        showToast('Translation failed. Please retry before generating the document.', 'error');
      }
      return;
    }

    const finalValues = { ...formValues };
    if (selectedTemplate.id === 'tpl_house_rental' && !finalValues.__content__) {
      const state = { ...DEFAULT_HOUSE_WIZARD_STATE };
      const client = clients.find(c => c.id === clientId);
      if (finalValues.Tenant_Name || finalValues.tenantName || client?.name) {
        state.tenants = [finalValues.Tenant_Name || finalValues.tenantName || client?.name || 'Aarav Mehta'];
      }
      if (finalValues.Landlord_Name || finalValues.landlordName) {
        state.landlords = [finalValues.Landlord_Name || finalValues.landlordName];
      }
      if (finalValues.Property_Address || finalValues.propertyAddress) {
        state.propertyAddress = finalValues.Property_Address || finalValues.propertyAddress;
      }
      if (finalValues.propertyType) state.propertyType = finalValues.propertyType;
      if (finalValues.bhkType) state.bhkType = finalValues.bhkType;
      if (finalValues.furnishingDetails) {
        try {
          const parsed = typeof finalValues.furnishingDetails === 'string'
            ? JSON.parse(finalValues.furnishingDetails)
            : finalValues.furnishingDetails;
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) state.furnishingDetails = parsed;
        } catch { /* Legacy documents may contain no furnishing payload. */ }
      }
      if (finalValues.Monthly_Rent || finalValues.monthlyRent || finalValues.rent) {
        state.rent = Number(finalValues.Monthly_Rent || finalValues.monthlyRent || finalValues.rent) || 45000;
      }
      if (finalValues.Security_Deposit || finalValues.securityDeposit || finalValues.securityDepositAmount) {
        state.securityDepositAmount = Number(finalValues.Security_Deposit || finalValues.securityDeposit || finalValues.securityDepositAmount) || 270000;
      }
      // Pass translated values so the final document contains Kannada (or other language) text.
      let html = compileHouseAgreement(state, language, undefined, docGenTranslatedValues);

      // Process custom variable clause insertions
      const STANDARD_KEYS = new Set([
        'governingLaw', 'leaseTermType', 'leaseStartDate', 'fixedEndDateEnd', 'possessionDate', 
        'renewalTermType', 'propertyAddress', 'propertyType', 'bhkType', 'furnishingDetails', 'furnished', 'landlordName', 'landlordType',
        'landlordAddress', 'tenantName', 'tenantCurrentAddress', 'rent', 'rentPaymentPeriod', 
        'securityDeposit', 'securityDepositAmount', 'pets', 'smoking', 'subletting', 
        'terminationNotice', 'guarantorRequired', 'inspectionReport', 'signingCity', 'longformDate'
      ]);

      const customVars = variablesToRender.filter((v: any) => !STANDARD_KEYS.has(v.key));
      customVars.forEach((v: any) => {
        try {
          const userVal = finalValues[v.key] ?? v.defaultValue ?? '';
          const wrappedVal = `<strong>${userVal || `[${v.label}]`}</strong>`;
          let rawClause = v.clause;
          if (!rawClause || rawClause.trim() === '') {
            rawClause = `<p>${v.label}: <strong>{{${v.key}}}</strong></p>`;
          }
          const resolvedClause = rawClause.replace(new RegExp(`{{\\s*${v.key}\\s*}}`, 'g'), wrappedVal);
          const formattedClause = formatAsNumberedClause(resolvedClause);

          const strategy = v.insertionStrategy || 'SECTION_ANCHOR';
          const target = v.insertionTarget || 'Rent';

          try {
            html = insertClause(html, formattedClause, strategy, target);
          } catch (err1) {
            try {
              html = insertClause(html, formattedClause, 'SECTION_ANCHOR', 'Rent');
            } catch (err2) {
              try {
                html = insertClause(html, formattedClause, 'SECTION_ANCHOR', 'Term');
              } catch (err3) {
                html = insertClause(html, formattedClause, 'END_OF_DOCUMENT');
              }
            }
          }
        } catch (e) {
          console.warn('Clause insertion generator warning for variable:', v.key, e);
        }
      });

      finalValues.__content__ = renumberClauses(html);
    }

    const doc = await generateDocument(
      selectedTemplate.id,
      clientId,
      matterId,
      finalValues,
      priority,
      dueDate,
      selectedTaskId || undefined,
      selectedVersion,
      language,
      docGenSnapshot
    );
    if (doc) {
      setSelectedDocumentId(doc.id);
      setSelectedTaskId(null); // Clear selected task
      setActiveTab('document_editor');
    }
  };

  if (selectedTemplateId && !selectedTemplate) {
    return <div className="h-full flex items-center justify-center text-sm text-slate-500">Loading activated template…</div>;
  }

  if (step >= 2 && selectedTemplate && selectedTemplateIsPdf && selectedPdfIsReady) {
    return <PdfTemplateGenerator
      template={selectedTemplate}
      clients={clients}
      matters={matters}
      priority={priority}
      dueDate={dueDate}
      generateDocument={generateDocument}
      setActiveTab={setActiveTab}
      setSelectedDocumentId={setSelectedDocumentId}
      showToast={showToast}
      initialClientId={clientId}
      initialMatterId={matterId}
      lockClientMatter={Boolean(selectedTaskId)}
      taskId={selectedTaskId || undefined}
      onBack={() => {
        setSelectedTemplateId(null);
        setStep(1);
      }}
    />;
  }

  const manualSections = isManualDocxTemplate
    ? Array.from(new Set(variablesToRender.map((variable: any) => variable.section || 'General')))
    : [];
  const manualActiveSection = manualSections[manualSectionIndex] || manualSections[0] || 'General';
  const manualVisibleVariables = variablesToRender.filter((variable: any) => (variable.section || 'General') === manualActiveSection);

  if (step === 2 && isManualDocxTemplate && selectedTemplate?.manualDocxModel?.blocks?.length) {
    const previewConfig = selectedTemplate.manualDocxModel.previewConfig || {};
    return (
      <div className={`h-full max-h-full flex flex-col overflow-hidden ${isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
        <div className="bg-[#F7F5F2] dark:bg-slate-950 text-slate-900 dark:text-slate-100 border-b border-[#e5e5e5] dark:border-slate-800 shrink-0 shadow-2xs">
          <div className="px-6 py-3 flex items-center justify-between border-b border-[#e5e5e5] dark:border-slate-800">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex items-center gap-2 text-[#2563eb] dark:text-blue-400">
                <Home size={16} />
                <span className="text-xs font-semibold uppercase tracking-widest">Document</span>
              </div>
              <ChevronRight size={14} className="text-[#a3a3a3] dark:text-slate-600 shrink-0" />
              <span className="text-sm font-semibold text-[#171717] dark:text-slate-100 truncate">{selectedTemplate.name}</span>
              <span className="text-[#a3a3a3] dark:text-slate-700 text-xs mx-1">•</span>
              <span className="text-[11px] text-[#737373] dark:text-slate-400 font-medium uppercase tracking-wider">Version:</span>
              <select value={selectedVersion} onChange={(event) => setSelectedVersion(event.target.value)} className="bg-white dark:bg-slate-900 border border-[#e5e5e5] dark:border-slate-800 text-[11px] font-medium rounded-md px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#2563eb] cursor-pointer">
                <option value="latest">v{selectedTemplate.version} (Latest)</option>
                {selectedTemplate.versionHistory?.filter((entry) => entry.version !== selectedTemplate.version).map((entry) => <option key={entry.version} value={entry.version}>v{entry.version}</option>)}
              </select>
              <span className="text-[#a3a3a3] dark:text-slate-700 text-xs mx-1">•</span>
              <span className="text-[11px] text-[#737373] dark:text-slate-400 font-medium uppercase tracking-wider">Language:</span>
              <select value={language} onChange={(event) => setLanguage(event.target.value as DocumentLanguage)} className="bg-white dark:bg-slate-900 border border-[#e5e5e5] dark:border-slate-800 text-[11px] font-medium rounded-md px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#2563eb] cursor-pointer">
                <option value="en">English</option>
                <option value="kn">ಕನ್ನಡ (Kannada)</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-white dark:bg-slate-900 text-[#404040] dark:text-slate-300 border border-[#e5e5e5] dark:border-slate-800 text-xs font-medium shadow-2xs cursor-pointer"><Eye size={13} /> Hide Preview</button>
              <button type="button" onClick={() => { setSelectedTemplateId(null); setActiveTab('document_generator'); }} className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-white dark:bg-slate-900 text-[#404040] dark:text-slate-300 border border-[#e5e5e5] dark:border-slate-800 text-xs font-medium shadow-2xs cursor-pointer"><X size={13} /> Exit Wizard</button>
            </div>
          </div>
          <div className="px-6 py-0 flex items-stretch overflow-x-auto scrollbar-none">
            {manualSections.map((section, index) => <button type="button" key={section} onClick={() => setManualSectionIndex(index)} className={`px-5 py-3 text-sm font-semibold border-b-2 whitespace-nowrap transition-all cursor-pointer ${index === manualSectionIndex ? 'border-[#2563eb] text-[#2563eb] bg-white/80 dark:border-blue-400 dark:text-blue-400 dark:bg-blue-950/20' : 'border-transparent text-[#737373] hover:text-[#171717] dark:text-slate-400 dark:hover:text-slate-200'}`}>{section}</button>)}
            <button type="button" onClick={() => setManualSectionIndex(manualSections.length)} className={`px-5 py-3 text-sm font-semibold border-b-2 whitespace-nowrap transition-all cursor-pointer ${manualSectionIndex === manualSections.length ? 'border-[#2563eb] text-[#2563eb] bg-white/80 dark:border-blue-400 dark:text-blue-400 dark:bg-blue-950/20' : 'border-transparent text-[#737373] hover:text-[#171717] dark:text-slate-400 dark:hover:text-slate-200'}`}>Final Details</button>
          </div>
          <div className="h-1 bg-[#e5e5e5] dark:bg-slate-900"><div className="h-full bg-[#2563eb] dark:bg-blue-500 transition-all" style={{ width: `${Math.round(((Math.min(manualSectionIndex, manualSections.length) + 1) / (manualSections.length + 1)) * 100)}%` }} /></div>
        </div>

        <div className="flex-1 flex overflow-hidden w-full">
          <div className="w-[480px] lg:w-[540px] xl:w-[580px] flex-shrink-0 overflow-y-auto">
            <div className="px-8 py-8">
              <div className="mb-6">
                <div className="flex items-center justify-between mb-2"><span className="text-xs font-semibold uppercase tracking-wider text-[#2563eb] dark:text-blue-400">Step {Math.min(manualSectionIndex + 1, manualSections.length + 1)} of {manualSections.length + 1}</span><span className="text-xs font-medium text-[#737373] dark:text-slate-400">{Math.round(((Math.min(manualSectionIndex, manualSections.length) + 1) / (manualSections.length + 1)) * 100)}% Complete</span></div>
                <div className="grid gap-1.5 mb-3" style={{ gridTemplateColumns: `repeat(${Math.max(1, manualSections.length + 1)}, minmax(0, 1fr))` }}>{Array.from({ length: Math.max(1, manualSections.length + 1) }).map((_, index) => <div key={index} className={`h-1.5 rounded-full ${index < manualSectionIndex ? 'bg-emerald-500' : index === manualSectionIndex ? 'bg-[#2563eb]' : 'bg-[#e5e5e5] dark:bg-slate-800'}`} />)}</div>
                <h2 className="text-xl font-bold text-[#171717] dark:text-white">{manualSectionIndex < manualSections.length ? manualActiveSection : 'Final Details'}</h2>
              </div>

              {manualSectionIndex < manualSections.length ? (
                <div className="mb-8">
                  <div className="flex items-center justify-between mb-4"><h3 className="text-base font-bold text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-800 pb-2 flex-1">{manualActiveSection}</h3></div>
                  {manualVisibleVariables.map((variable: any) => <div key={variable.id || variable.key} className="mb-5">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">{variable.label}{variable.required && <span className="text-rose-500 ml-1">*</span>}</label>
                    {variable.type === 'multiline' || variable.type === 'address' ? <textarea rows={4} value={formValues[variable.key] || ''} onChange={(event) => handleInputChange(variable.key, event.target.value)} className="w-full input-composer text-sm resize-y" /> : variable.type === 'select' ? <select value={formValues[variable.key] || ''} onChange={(event) => handleInputChange(variable.key, event.target.value)} className="w-full input-composer text-sm">{variable.options?.map((option: string) => <option key={option} value={option}>{option}</option>)}</select> : variable.type === 'number' || variable.type === 'currency' ? <NumericInput value={formValues[variable.key] ?? ''} onChange={(value) => handleInputChange(variable.key, value)} placeholder={variable.label} className="w-full input-composer text-sm" /> : <input type={variable.type === 'date' ? 'date' : 'text'} value={formValues[variable.key] || ''} onChange={(event) => handleInputChange(variable.key, event.target.value)} placeholder={variable.label} className="w-full input-composer text-sm" />}
                  </div>)}
                </div>
              ) : (
                <div className="mt-8 p-6 border-2 border-blue-200 dark:border-blue-900/50 bg-blue-50/70 dark:bg-slate-900/80 rounded-2xl">
                  <h3 className="text-base font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2"><FileText size={16} className="text-blue-600 dark:text-blue-400" />Save to Document Vault</h3>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">Client</label>
                  <select value={clientId} onChange={(event) => { setClientId(event.target.value); setMatterId(matters.find((matter) => matter.clientId === event.target.value && matter.status === 'active')?.id || ''); }} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-lg text-sm bg-white dark:bg-slate-900 mb-4">{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">Matter</label>
                  <select value={matterId} onChange={(event) => setMatterId(event.target.value)} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-lg text-sm bg-white dark:bg-slate-900">{matters.filter((matter) => matter.clientId === clientId && matter.status === 'active').map((matter) => <option key={matter.id} value={matter.id}>{matter.title} ({matter.matterCode})</option>)}</select>
                </div>
              )}

              <div className="flex items-center justify-between mt-8 pt-6 border-t border-[#e5e5e5] dark:border-slate-800"><button type="button" onClick={() => setManualSectionIndex(Math.max(0, manualSectionIndex - 1))} disabled={manualSectionIndex === 0} className="px-5 py-2.5 rounded-lg border border-[#e5e5e5] text-sm font-semibold disabled:opacity-40 cursor-pointer">Back</button>{manualSectionIndex < manualSections.length ? <button type="button" onClick={() => setManualSectionIndex(manualSectionIndex + 1)} className="px-5 py-2.5 rounded-lg bg-[#2563eb] text-white text-sm font-semibold cursor-pointer">Next <ArrowRight size={16} className="inline ml-1" /></button> : <button type="button" onClick={handleGenerate} disabled={docGenIsBlocking} className="px-5 py-2.5 rounded-lg bg-[#171717] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"><Save size={14} className="inline mr-1" />Save Draft to Vault</button>}</div>
            </div>
          </div>

          <div className="flex-1 min-w-0 flex flex-col bg-[#e7e5e2] dark:bg-slate-800 border-l border-[#e5e5e5] dark:border-slate-700"><div className="px-5 py-4 bg-white dark:bg-slate-950 border-b border-[#e5e5e5] dark:border-slate-800 flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-wider text-slate-500">Live Agreement Preview</span><span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-semibold">● Real-time</span></div><div className="flex-1 overflow-auto p-8"><div className="mx-auto legal-document-paper shadow-2xl text-sm leading-relaxed text-slate-900 dark:text-slate-100 [&_p]:my-3 [&_span]:whitespace-pre-wrap" style={{ width: `${Number(previewConfig.width) || 793.7}px`, minHeight: `${Number(previewConfig.height) || 1122.5}px`, padding: `${Number(previewConfig.top) || 96}px ${Number(previewConfig.right) || 96}px ${Number(previewConfig.bottom) || 96}px ${Number(previewConfig.left) || 96}px`, boxSizing: 'border-box' }} dangerouslySetInnerHTML={{ __html: sanitizeHtml(selectedTemplate.manualDocxModel.blocks.map((block) => renderDocxHtml(block.html, variablesToRender as any, formValues)).join('')) }} /></div></div>
        </div>
        <CreateClientModal isOpen={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} onCreated={(client, matter) => { setClientId(client.id); setMatterId(matter.id); }} />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 w-full animate-page-fade">
      {/* Top Banner */}
      <PageHeader
        eyebrow="DOCUMENT CREATOR · AI COMPILATION ENGINE"
        title="Document Generator"
        subtitle="Select a template, populate client variables, and let LexDraft compile a customized draft agreement."
      />

      {step === 1 && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Select Legal Template
            </h2>
            <span className="text-xs text-slate-400 font-normal">
              {templates.filter(t => isGeneratorTemplate(t) && !isGuidedWizardTemplate(t)).length + guidedWizardTemplateIds.length + templates.filter(t => t.documentType === 'special_power_of_attorney' && isGeneratorTemplate(t)).length} templates available
            </span>
          </div>

          {/* ── House Rental Agreement Wizard Card (Featured Guided Wizard) ── */}
          <div
            onClick={() => setActiveTab('house_rental_wizard')}
            className={`flex items-center gap-6 p-6 rounded-2xl border-2 border-blue-500/40 cursor-pointer transition-all hover:border-blue-500 hover:shadow-lg hover:shadow-blue-500/10 ${
              isDark ? 'bg-blue-500/10' : 'bg-gradient-to-r from-blue-50 via-indigo-50/50 to-blue-50/30'
            }`}
          >
            <div className="text-4xl flex-shrink-0">🏠</div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] tracking-wider text-blue-700 dark:text-blue-400 uppercase font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/80">
                  Guided Wizard · Interactive
                </span>
                <span className="px-2 py-0.5 bg-blue-600 text-white text-[10px] font-bold rounded-full">RECOMMENDED</span>
              </div>
              <h3 className="text-base font-bold text-[#171717] dark:text-paper-white">Residential House Rental Agreement (Guided Wizard)</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Step-by-step interactive wizard for House Rental Agreements in India with live side-by-side preview and auto-scroll alignment.
              </p>
            </div>
            <div className="flex-shrink-0">
              <div className="flex items-center gap-1.5 px-4 py-2.5 bg-[#171717] hover:bg-[#262626] dark:bg-blue-600 dark:hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-md">
                <Wand2 size={13} /> Start Guided Wizard
              </div>
            </div>
          </div>

          {/* ── Agreement of Sale Wizard Card (Featured Guided Wizard) ── */}
          <div
            onClick={() => setActiveTab('agreement_of_sale_wizard')}
            className={`flex items-center gap-6 p-6 rounded-2xl border-2 border-emerald-500/40 cursor-pointer transition-all hover:border-emerald-500 hover:shadow-lg hover:shadow-emerald-500/10 ${
              isDark ? 'bg-emerald-500/10' : 'bg-gradient-to-r from-emerald-50 via-teal-50/50 to-emerald-50/30'
            }`}
          >
            <div className="text-4xl flex-shrink-0">📜</div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] tracking-wider text-emerald-700 dark:text-emerald-400 uppercase font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80">
                  Guided Wizard · Interactive
                </span>
                <span className="px-2 py-0.5 bg-emerald-700 text-white text-[10px] font-bold rounded-full">NEW</span>
              </div>
              <h3 className="text-base font-bold text-[#171717] dark:text-paper-white">Agreement of Sale (Guided Wizard)</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Step-by-step wizard for Indian Agreements of Sale with title history, payment schedule, property schedule, and live preview.
              </p>
            </div>
            <div className="flex-shrink-0">
              <div className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-md">
                <Wand2 size={13} /> Start Guided Wizard
              </div>
            </div>
          </div>

          {/* ── Release Deed Wizard Card (Featured Guided Wizard) ── */}
          <div
            onClick={() => setActiveTab('release_deed_wizard')}
            className={`flex items-center gap-6 p-6 rounded-2xl border-2 border-violet-500/40 cursor-pointer transition-all hover:border-violet-500 hover:shadow-lg hover:shadow-violet-500/10 ${
              isDark ? 'bg-violet-500/10' : 'bg-gradient-to-r from-violet-50 via-purple-50/50 to-violet-50/30'
            }`}
          >
            <div className="text-4xl flex-shrink-0">📄</div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] tracking-wider text-violet-700 dark:text-violet-400 uppercase font-bold px-2 py-0.5 rounded-full bg-violet-100 dark:bg-violet-950/80">
                  Guided Wizard · Interactive
                </span>
                <span className="px-2 py-0.5 bg-violet-700 text-white text-[10px] font-bold rounded-full">NEW</span>
              </div>
              <h3 className="text-base font-bold text-[#171717] dark:text-paper-white">Release Deed (Guided Wizard)</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Step-by-step Release Deed wizard with party details, title history, consideration, schedule property, and live preview.
              </p>
            </div>
            <div className="flex-shrink-0">
              <div className="flex items-center gap-1.5 px-4 py-2.5 bg-violet-700 hover:bg-violet-800 dark:bg-violet-600 dark:hover:bg-violet-500 text-white rounded-xl text-xs font-bold transition-all shadow-md">
                <Wand2 size={13} /> Start Guided Wizard
              </div>
            </div>
          </div>

          <div onClick={() => setActiveTab('gift_deed_wizard')} className={`flex items-center gap-6 rounded-2xl border-2 border-fuchsia-500/40 p-6 cursor-pointer transition-all hover:border-fuchsia-500 hover:shadow-lg ${isDark ? 'bg-fuchsia-500/10' : 'bg-gradient-to-r from-fuchsia-50 via-pink-50/50 to-fuchsia-50/30'}`}>
            <div className="flex-shrink-0 text-4xl">🎁</div><div className="min-w-0 flex-1"><span className="mb-1 inline-block rounded-full bg-fuchsia-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-fuchsia-700 dark:bg-fuchsia-950 dark:text-fuchsia-300">Guided Wizard · Interactive</span><h3 className="text-base font-bold">Gift Deed (Guided Wizard)</h3><p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">Step-by-step parties, title history, gift terms, schedule property, and live deed preview.</p></div><div className="rounded-xl bg-fuchsia-700 px-4 py-2.5 text-xs font-bold text-white"><Wand2 size={13} className="inline"/> Start Guided Wizard</div>
          </div>

          <button type="button" onClick={() => { setSelectedTaskId(null); setSelectedTemplateId(null); setActiveTab('trust_deed_wizard'); }} aria-label="Open Trust Deed guided wizard" className={`flex w-full items-center gap-6 rounded-2xl border-2 border-teal-500/40 p-6 text-left transition-all hover:border-teal-500 hover:shadow-lg hover:shadow-teal-500/10 ${isDark ? 'bg-teal-500/10' : 'bg-gradient-to-r from-teal-50 via-emerald-50/50 to-teal-50/30'}`}>
            <div className="flex-shrink-0 text-4xl" aria-hidden="true">🏛️</div>
            <div className="min-w-0 flex-1">
              <span className="mb-1 inline-block rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-800 dark:bg-teal-950 dark:text-teal-300">Guided Wizard · Interactive</span>
              <h3 className="text-base font-bold text-[#171717] dark:text-paper-white">Trust Deed (Guided Wizard)</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">Step-by-step trust formation details, trustees, governance, and a live deed preview.</p>
            </div>
            <span className="flex-shrink-0 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white"><Wand2 size={13} className="inline" /> Start Guided Wizard</span>
          </button>

          <button type="button" onClick={() => { setSelectedTaskId(null); setActiveTab('will_wizard'); }} aria-label="Open Will guided wizard" className={`flex w-full items-center gap-6 rounded-2xl border-2 border-sky-500/40 p-6 text-left transition-all hover:border-sky-500 hover:shadow-lg hover:shadow-sky-500/10 ${isDark ? 'bg-sky-500/10' : 'bg-gradient-to-r from-sky-50 via-cyan-50/50 to-sky-50/30'}`}>
            <div className="flex-shrink-0 text-4xl" aria-hidden="true">📜</div>
            <div className="min-w-0 flex-1">
              <span className="mb-1 inline-block rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-800 dark:bg-sky-950 dark:text-sky-300">Guided Wizard · Interactive</span>
              <h3 className="text-base font-bold text-[#171717] dark:text-paper-white">Will (Guided Wizard)</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">Step-by-step Will details with a live HTML draft preview.</p>
            </div>
            <span className="flex-shrink-0 rounded-xl bg-sky-700 px-4 py-2.5 text-xs font-bold text-white"><Wand2 size={13} className="inline" /> Start Guided Wizard</span>
          </button>

          <div
            role="button"
            tabIndex={0}
            aria-label="Open Lease Agreement guided wizard"
            onClick={openLeaseAgreementWizard}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                openLeaseAgreementWizard();
              }
            }}
            className={`flex items-center gap-6 rounded-2xl border-2 border-amber-500/40 p-6 cursor-pointer transition-all hover:border-amber-500 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${isDark ? 'bg-amber-500/10' : 'bg-gradient-to-r from-amber-50 via-orange-50/50 to-amber-50/30'}`}
          >
            <div className="flex-shrink-0 text-4xl" aria-hidden="true">🔑</div>
            <div className="min-w-0 flex-1">
              <span className="mb-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:bg-amber-950 dark:text-amber-300">Guided Wizard · Interactive</span>
              <h3 className="text-base font-bold">Lease Agreement (Guided Wizard)</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">Step-by-step lease details, payment installments, schedule property, and a live agreement preview.</p>
            </div>
            <div className="flex-shrink-0 rounded-xl bg-amber-700 px-4 py-2.5 text-xs font-bold text-white"><Wand2 size={13} className="inline" /> Start Guided Wizard</div>
          </div>

          {templates.some(t => t.documentType === 'special_power_of_attorney' && isGeneratorTemplate(t)) && <div onClick={() => { setSelectedTemplateId(templates.find(t => t.documentType === 'special_power_of_attorney' && isGeneratorTemplate(t))!.id); setActiveTab('special_power_of_attorney_wizard'); }} className={`flex items-center gap-6 rounded-2xl border-2 border-indigo-500/40 p-6 cursor-pointer transition-all hover:border-indigo-500 hover:shadow-lg ${isDark ? 'bg-indigo-500/10' : 'bg-gradient-to-r from-indigo-50 via-blue-50/50 to-indigo-50/30'}`}>
            <div className="flex-shrink-0 text-4xl">⚖️</div><div className="min-w-0 flex-1"><span className="mb-1 inline-block rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">Guided Wizard · Live Preview</span><h3 className="text-base font-bold">Special Power of Attorney</h3><p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">Guided execution, party, case, and property details with a live document preview.</p></div><div className="rounded-xl bg-indigo-700 px-4 py-2.5 text-xs font-bold text-white"><Wand2 size={13} className="inline"/> Start Guided Wizard</div>
          </div>}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {templates.filter(t => isGeneratorTemplate(t) && !isGuidedWizardTemplate(t)).map((tpl) => (
              <div
                key={tpl.id}
                onClick={() => {
                  setActiveTemplateId(tpl.id);
                  setSelectedTemplateId(tpl.id);
                  setStep(2);
                }}
                className={`p-6 rounded-2xl border transition-all cursor-pointer space-y-4 hover:border-slate-350 dark:hover:border-slate-700 shadow-xs ${
                  activeTemplateId === tpl.id
                    ? 'bg-mist-gray border-slate-300 dark:bg-slate-900 dark:border-slate-800'
                    : isDark ? 'bg-slate-900/40 border-slate-900' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] tracking-wider text-slate-500 dark:text-slate-400 uppercase font-semibold">
                    {tpl.id === 'tpl_house_rental' ? 'Quick Single-Page Form' : tpl.category}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">v{tpl.version}</span>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-ink-black dark:text-paper-white flex items-center gap-2">
                    {tpl.name}
                    {tpl.id === 'tpl_house_rental' && (
                      <span className="text-[9px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">Advanced Setup</span>
                    )}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed font-light">{tpl.description}</p>
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-400">
                  <span className="font-semibold">{tpl.extractedVariables.length} variable fields</span>
                  <span className="text-blue-600 dark:text-blue-400 font-medium flex items-center gap-1">
                    Quick Form <ArrowRight size={10} />
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}


      {step === 2 && selectedTemplate && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 floating-artifact p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h2 className="text-base font-semibold text-ink-black dark:text-paper-white flex items-center space-x-2">
                  <FileText className="w-4 h-4 text-slate-400" />
                  <span>Configure Variable Values</span>
                </h2>
                <div className="flex items-center space-x-2 mt-1">
                  <p className="text-[11px] text-slate-400 font-light">{selectedTemplate.name}</p>
                  <span className="text-slate-300 dark:text-slate-700 text-[10px]">•</span>
                  <div className="flex items-center space-x-1.5">
                    <span className="text-[10px] text-slate-400 font-medium">Version:</span>
                    <select
                      value={selectedVersion}
                      onChange={(e) => setSelectedVersion(e.target.value)}
                      className="bg-mist-gray dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[10px] font-bold rounded-lg px-2 py-0.5 focus:outline-none cursor-pointer text-slate-700 dark:text-slate-300"
                    >
                      <option value="latest">v{selectedTemplate.version} (Latest)</option>
                      {selectedTemplate.versionHistory?.filter(h => h.version !== selectedTemplate.version).map(h => (
                        <option key={h.version} value={h.version}>v{h.version}</option>
                      ))}
                    </select>
                  </div>
                  <span className="text-slate-300 dark:text-slate-700 text-[10px]">•</span>
                  <div className="flex items-center space-x-1.5">
                    <span className="text-[10px] text-slate-400 font-medium">Language:</span>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as DocumentLanguage)}
                      className="bg-mist-gray dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[10px] font-bold rounded-lg px-2 py-0.5 focus:outline-none cursor-pointer text-slate-700 dark:text-slate-300"
                    >
                      <option value="en">English</option>
                      <option value="kn">ಕನ್ನಡ (Kannada)</option>
                    </select>
                  </div>
                </div>
              </div>

              <button
                onClick={handleAutofillPreset}
                className="btn-ghost rounded-full text-[10px] font-semibold flex items-center space-x-1 cursor-pointer"
              >
                <Sparkles className="w-3 h-3 text-sienna-brown dark:text-blush-peach" />
                <span>Autofill Sample Data</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 p-4 rounded-[20px] bg-mist-gray/40 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Client</label>
                  {!selectedTaskId && (
                    <button
                      type="button"
                      onClick={() => setIsCreateModalOpen(true)}
                      disabled={!canInviteClients(currentUser)}
                      className="text-[10px] font-bold text-blue-500 hover:text-blue-700 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      + Create
                    </button>
                  )}
                </div>
                <select
                  disabled={!!selectedTaskId}
                  value={clientId}
                  onChange={(e) => {
                    const cId = e.target.value;
                    setClientId(cId);
                    const matching = matters.filter(m => m.clientId === cId && m.status === 'active');
                    setMatterId(matching[0]?.id || '');
                  }}
                  className={`w-full input-composer text-xs py-2 ${selectedTaskId ? 'opacity-70 cursor-not-allowed' : ''}`}
                >
                  {clients.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Matter</label>
                <select
                  disabled={!!selectedTaskId}
                  value={matterId}
                  onChange={(e) => setMatterId(e.target.value)}
                  className={`w-full input-composer text-xs py-2 ${selectedTaskId ? 'opacity-70 cursor-not-allowed' : ''}`}
                >
                  {matters.filter(m => m.clientId === clientId && m.status === 'active').map(m => (
                    <option key={m.id} value={m.id}>{m.title} ({m.matterCode})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="w-full input-composer text-xs py-2 capitalize"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Due Date</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full input-composer text-xs py-2 font-mono"
                />
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Variable Input Form</h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {variablesToRender.map((v: any) => (
                  <div key={v.id} className={v.type === 'multiline' || v.type === 'address' ? 'sm:col-span-2' : ''}>
                    <label className="text-xs font-semibold flex items-center justify-between mb-1 text-slate-650 dark:text-slate-350">
                      <span>
                        {v.label}
                        {v.required && <span className="text-rose-500 ml-1">*</span>}
                      </span>
                    </label>

                    {v.type === 'multiline' || (isManualDocxTemplate && v.type === 'address') ? (
                      <textarea
                        rows={3}
                        value={formValues[v.key] || ''}
                        onChange={(e) => handleInputChange(v.key, e.target.value)}
                        className="w-full input-composer text-xs h-16 resize-none"
                      />
                    ) : v.type === 'select' ? (
                      <select
                        value={formValues[v.key] || ''}
                        onChange={(e) => handleInputChange(v.key, e.target.value)}
                        className="w-full input-composer text-xs py-2"
                      >
                        {v.options?.map((opt: string) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    ) : v.type === 'number' || v.type === 'currency' ? (
                      <NumericInput
                        value={formValues[v.key] ?? ''}
                        onChange={val => handleInputChange(v.key, val)}
                        placeholder={v.label}
                        className="w-full input-composer text-xs"
                      />
                    ) : (
                      <input
                        type={v.type === 'date' ? 'date' : 'text'}
                        value={formValues[v.key] || ''}
                        onChange={(e) => handleInputChange(v.key, e.target.value)}
                        placeholder={v.label}
                        className="w-full input-composer text-xs"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => {
                  setSelectedTemplateId(null);
                  setStep(1);
                }}
                className="btn-ghost text-xs rounded-full cursor-pointer"
              >
                Change Template
              </button>

              <button
                onClick={() => handleNavigateToPreview()}
                className="btn-filled text-xs rounded-full flex items-center space-x-1.5 cursor-pointer"
              >
                <span>Preview Draft</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Existing right-side area: Manual DOCX uses the exact persisted
              Template Studio model/renderer; other templates keep the summary. */}
          {isManualDocxTemplate && selectedTemplate.manualDocxModel?.blocks?.length ? (
            <div className="card-neutral h-fit space-y-4 overflow-auto">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Live Document Preview</h3>
              <div className="overflow-auto rounded-xl bg-[var(--color-paper-mist)] dark:bg-slate-950 p-3">
                <div
                  className="legal-document-paper shadow-xl text-sm leading-relaxed text-slate-900 dark:text-slate-100 [&_p]:my-3 [&_span]:whitespace-pre-wrap"
                  style={{
                    width: `${selectedTemplate.manualDocxModel.previewConfig?.width || 793.7}px`,
                    minHeight: `${selectedTemplate.manualDocxModel.previewConfig?.height || 1122.5}px`,
                    padding: `${selectedTemplate.manualDocxModel.previewConfig?.top || 96}px ${selectedTemplate.manualDocxModel.previewConfig?.right || 96}px ${selectedTemplate.manualDocxModel.previewConfig?.bottom || 96}px ${selectedTemplate.manualDocxModel.previewConfig?.left || 96}px`,
                    boxSizing: 'border-box',
                  }}
                  dangerouslySetInnerHTML={{
                    __html: sanitizeHtml(selectedTemplate.manualDocxModel.blocks
                      .map((block) => renderDocxHtml(block.html, variablesToRender as any, formValues))
                      .join(''))
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="card-neutral h-fit space-y-4">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Document Config</h3>

              <div className="space-y-3.5 text-xs">
                <div className="flex justify-between border-b border-slate-150 dark:border-slate-800 pb-2">
                  <span className="text-slate-400 font-light">Template:</span>
                  <span className="font-semibold text-ink-black dark:text-white">{selectedTemplate.name}</span>
                </div>
                <div className="flex justify-between border-b border-slate-150 dark:border-slate-800 pb-2">
                  <span className="text-slate-400 font-light">Target Client:</span>
                  <span className="font-semibold text-ink-black dark:text-white">{clients.find(c => c.id === clientId)?.name || 'Not set'}</span>
                </div>
                <div className="flex justify-between border-b border-slate-150 dark:border-slate-800 pb-2">
                  <span className="text-slate-400 font-light">Case Urgency:</span>
                  <span className="font-semibold text-ink-black dark:text-white capitalize">{priority}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-light">Variables:</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {Object.keys(formValues).length} of {selectedTemplate.extractedVariables.length} set
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {step === 3 && selectedTemplate && (
        <div className="floating-artifact p-6 space-y-6">
          <div className="flex items-end justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-semibold text-ink-black dark:text-paper-white flex items-center space-x-2">
                <Sparkles className="w-4 h-4 text-slate-400" />
                <span>Confirm & Generate Draft</span>
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5 font-light">Compiled preview content below</p>
            </div>

            <div className="flex items-center space-x-2">
              <button
                onClick={() => setStep(2)}
                className="btn-ghost text-[11px] rounded-full cursor-pointer"
              >
                Back to Fields
              </button>
              <button
                onClick={handleGenerate}
                disabled={docGenIsBlocking}
                title={docGenIsBlocking ? docGenTranslationMessage : undefined}
                className="btn-filled text-[11px] rounded-full flex items-center space-x-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isManualDocxTemplate ? <Save className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                <span>{isManualDocxTemplate ? 'Save Draft to Vault' : 'Generate Draft'}</span>
              </button>
            </div>
          </div>

          <div className="legal-document-paper max-w-3xl mx-auto shadow-2xl space-y-4">
            <div
              dangerouslySetInnerHTML={{
                __html: sanitizeHtml(isManualDocxTemplate && selectedTemplate.manualDocxModel?.blocks
                  ? selectedTemplate.manualDocxModel.blocks
                    .map((block) => renderDocxHtml(block.html, variablesToRender as any, formValues))
                    .join('')
                  : Object.entries(formValues).reduce((acc, [k, v]) => {
                    return acc.replace(new RegExp(`{{\\s*${k}\\s*}}`, 'g'), `<strong>${v || `[${k}]`}</strong>`);
                  }, contentTemplateToRender))
              }}
            />
          </div>
        </div>
      )}

      <CreateClientModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={(client, matter) => {
          setClientId(client.id);
          setMatterId(matter.id);
        }}
      />
    </div>
  );
};
