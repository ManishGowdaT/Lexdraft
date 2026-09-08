import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Wand2,
  FileText,
  Sparkles,
  ArrowRight,
  Edit3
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
import { dataRepository } from '../../services/dataRepository';
import { PdfTemplateGenerator } from './PdfTemplateGenerator';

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
    showToast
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
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [loadedTemplate, setLoadedTemplate] = useState<LegalTemplate | null>(null);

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
  const selectedTemplate = selectedTemplateId
    ? (loadedTemplate || listedTemplate)
    : (step >= 2 ? listedTemplate : null);

  const listedTemplateIsReady = !listedTemplate?.masterPdfUrl ||
    (listedTemplate.status === 'active' && listedTemplate.processingStatus === 'active');
  const awaitingFreshSelectedTemplate = Boolean(selectedTemplateId && listedTemplate && !listedTemplateIsReady && !loadedTemplate);
  const selectedPdfIsReady = !selectedTemplate?.masterPdfUrl ||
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
    const listedIsReady = !listed?.masterPdfUrl || (listed.status === 'active' && listed.processingStatus === 'active');
    if (!selectedTemplateId || (listed && listedIsReady)) {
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
  }, [activeTemplateId]);

  useEffect(() => {
    if (selectedTemplate) {
      const initial: Record<string, any> = {};
      variablesToRender.forEach((v: any) => {
        initial[v.key] = v.defaultValue || '';
      });
      setFormValues(initial);
    }
  }, [selectedTemplate, variablesToRender]);

  const handleInputChange = (key: string, value: any) => {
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
        'renewalTermType', 'propertyAddress', 'furnished', 'landlordName', 'landlordType', 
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

  if (step >= 2 && selectedTemplate?.masterPdfUrl && selectedPdfIsReady) {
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
      onBack={() => {
        setSelectedTemplateId(null);
        setStep(1);
      }}
    />;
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
              {templates.filter(t => t.status === 'active' && t.id !== 'tpl_house_rental').length + 1} templates available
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

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {templates.filter(t => t.status === 'active' && t.id !== 'tpl_house_rental').map((tpl) => (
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
                      className="text-[10px] font-bold text-blue-500 hover:text-blue-700 cursor-pointer"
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

                    {v.type === 'multiline' ? (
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

          {/* Right Summary column */}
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
                <Edit3 className="w-3.5 h-3.5" />
                <span>Generate Draft</span>
              </button>
            </div>
          </div>

          <div className="legal-document-paper max-w-3xl mx-auto shadow-2xl space-y-4">
            <div
              dangerouslySetInnerHTML={{
                __html: sanitizeHtml(Object.entries(formValues).reduce((acc, [k, v]) => {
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
