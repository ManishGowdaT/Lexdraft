import { StaffPartyAutofillProvider, PartyUploadButton, useScalarPartyRows } from '../document-autofill/PartnerPartyAutofill';
import { agreementBlurValidation } from '../../utils/agreementBlurValidation';
import { useClientSubmissionPrefill } from '../../hooks/useClientSubmissionPrefill';
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  Send,
  Save,
  HelpCircle,
  CheckCircle2,
  Home,
  Plus,
  X
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AssignedTaskClientMatterSummary } from './AssignedTaskClientMatterSummary';
import {
  HouseWizardState,
  WizardQuestion,
  WizardGroup,
  DEFAULT_HOUSE_WIZARD_STATE,
  UtilityResponsibility,
  YesNo,
  YesNoDns
} from '../../types/houseWizardTypes';
import { FurnishingItemKey } from '../../types/houseWizardTypes';
import { DocumentLanguage } from '../../../shared/localization/types';
import {
  HOUSE_WIZARD_TABS,
  INDIAN_STATES,
  FAQ_CONTENT
} from '../../config/agreements/houseRentalConfig';
import { TemplateVariable } from '../../types';
import { validateTabFields } from '../../utils/wizardValidation';
import { CreateClientModal } from '../common/CreateClientModal';
import { canInviteClients } from '../../utils/permissions';
import { NumericInput } from '../common/NumericInput';
import {
  compileHouseAgreementWithCustomVariables,
  getHouseClauseIds,
  getHouseSubclauseIds,
  wizardStateToVariables
} from '../../utils/HouseAgreementCompiler';
import { reducePreviewClauseLayout } from '../../utils/previewClauseState';
import {
  useTranslatedDocumentValues,
} from '../../hooks/useTranslatedDocumentValues';

// ─── Sub-components ───────────────────────────────────────────────────────────

// ─── Sub-components ───────────────────────────────────────────────────────────

const YesNoToggle: React.FC<{
  value: YesNo;
  onChange: (v: YesNo) => void;
}> = ({ value, onChange }) => (
  <div className="flex gap-2 mt-1">
    {(['yes', 'no'] as YesNo[]).map(opt => (
      <button
        key={opt}
        type="button"
        onClick={() => onChange(opt)}
        className={`px-5 py-2 rounded-lg text-sm font-semibold border-2 transition-all cursor-pointer ${
          value === opt
            ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-500'
        }`}
      >
        {opt === 'yes' ? 'Yes' : 'No'}
      </button>
    ))}
  </div>
);

const FURNISHING_ITEMS: { key: FurnishingItemKey; label: string }[] = [
  { key: 'beds', label: 'Beds' }, { key: 'fans', label: 'Fans' }, { key: 'tubes', label: 'Tubes' },
  { key: 'sofas', label: 'Sofas' }, { key: 'acs', label: 'ACs' }, { key: 'electricGeysers', label: 'Electric Geysers' },
  { key: 'gasGeysers', label: 'Gas Geysers' }, { key: 'chairs', label: 'Chairs' }, { key: 'tables', label: 'Tables' },
  { key: 'washingMachines', label: 'Washing Machines' }, { key: 'curtains', label: 'Curtains' }, { key: 'bulbs', label: 'Bulbs' },
];

const FurnishingGrid: React.FC<{
  value: HouseWizardState['furnishingDetails'];
  onChange: (value: HouseWizardState['furnishingDetails']) => void;
}> = ({ value, onChange }) => (
  <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 p-3">
    <p className="text-xs text-slate-500 dark:text-slate-400">Select included items and set their quantities.</p>
    {FURNISHING_ITEMS.map(item => {
      const quantity = Number(value?.[item.key] || 0);
      return (
        <div key={item.key} className="flex items-center justify-between gap-3 py-1">
          <span className="text-sm text-slate-700 dark:text-slate-300">{item.label}</span>
          <div className="flex items-center gap-2">
            <button type="button" aria-label={`Decrease ${item.label}`} disabled={quantity === 0}
              onClick={() => onChange({ ...value, [item.key]: Math.max(0, quantity - 1) })}
              className="h-7 w-7 rounded-md border border-slate-300 dark:border-slate-700 disabled:opacity-40">−</button>
            <span className="w-5 text-center text-sm font-semibold">{quantity}</span>
            <button type="button" aria-label={`Increase ${item.label}`}
              onClick={() => onChange({ ...value, [item.key]: quantity + 1 })}
              className="h-7 w-7 rounded-md border border-blue-300 text-blue-600">+</button>
          </div>
        </div>
      );
    })}
  </div>
);

const YesNoDnsToggle: React.FC<{
  value: YesNoDns;
  onChange: (v: YesNoDns) => void;
}> = ({ value, onChange }) => (
  <div className="flex gap-2 mt-1">
    {([
      { v: 'yes', l: 'Yes' },
      { v: 'no', l: 'No' },
      { v: 'dns', l: 'Do Not Specify' }
    ] as { v: YesNoDns; l: string }[]).map(opt => (
      <button
        key={opt.v}
        type="button"
        onClick={() => onChange(opt.v)}
        className={`px-4 py-2 rounded-lg text-sm font-semibold border-2 transition-all cursor-pointer ${
          value === opt.v
            ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-500'
        }`}
      >
        {opt.l}
      </button>
    ))}
  </div>
);

const UtilityGrid: React.FC<{
  state: HouseWizardState;
  onUpdate: (updates: Partial<HouseWizardState>) => void;
}> = ({ state, onUpdate }) => {
  const utilities: { key: keyof HouseWizardState; label: string }[] = [
    { key: 'utilElectricity', label: 'Electricity' },
    { key: 'utilWater', label: 'Water' },
    { key: 'utilSanitation', label: 'Sanitation' },
    { key: 'utilDrainage', label: 'Drainage' },
    { key: 'utilAC', label: 'Air Conditioning' },
    { key: 'utilPropertyTax', label: 'Property Tax' },
    { key: 'utilStorage', label: 'Storage' },
    { key: 'utilOther', label: 'Other' },
  ];

  return (
    <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      <table className="w-full">
        <thead>
          <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
            <th className="text-left py-3 px-4 text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">Utility</th>
            <th className="text-center py-3 px-4 text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">Landlord</th>
            <th className="text-center py-3 px-4 text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">Tenant</th>
            <th className="text-center py-3 px-4 text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">Do Not Specify</th>
          </tr>
        </thead>
        <tbody>
          {utilities.map((u, i) => {
            const currentVal = state[u.key] as UtilityResponsibility;
            return (
              <tr key={u.key} className={`border-b border-slate-100 dark:border-slate-800/80 ${i % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/50 dark:bg-slate-900/50'}`}>
                <td className="py-3 px-4 text-sm font-medium text-slate-700 dark:text-slate-200">{u.label}</td>
                {(['landlord', 'tenant', 'dns'] as UtilityResponsibility[]).map(opt => (
                  <td key={opt} className="py-3 px-4 text-center">
                    <input
                      type="radio"
                      name={u.key}
                      checked={currentVal === opt}
                      onChange={() => onUpdate({ [u.key]: opt })}
                      className="w-4 h-4 accent-blue-600 cursor-pointer"
                    />
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {state.utilOther !== 'dns' && (
        <div className="p-4 bg-blue-50/50 dark:bg-blue-950/20 border-t border-slate-200 dark:border-slate-800">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">Describe other utilities</label>
          <input
            type="text"
            value={state.listUtilOther}
            onChange={e => onUpdate({ listUtilOther: e.target.value })}
            placeholder="e.g. Generator, Cable TV, Internet"
            className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      )}
    </div>
  );
};

const RepeaterField: React.FC<{
  values: string[];
  scopeId?: string;
  label: string;
  addLabel: string;
  placeholder: string;
  onChange: (vals: string[]) => void;
}> = ({ values, label: _label, addLabel, placeholder, onChange, scopeId }) => {
  const partyUploads = useScalarPartyRows();
  return (
  <div className="space-y-2">
    {values.map((val, i) => (
      <div key={i} className="flex gap-2">
        <input
          type="text"
          value={val}
          onChange={e => {
            const next = [...values];
            next[i] = e.target.value;
            onChange(next);
          }}
          placeholder={placeholder}
          className="flex-1 px-3 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        {scopeId && <PartyUploadButton scopeId={scopeId} rowIndex={i} label={`${scopeId === 'landlords' ? 'Landlord' : 'Tenant'} ${i + 1}`} />}
        {values.length > 1 && (
          <button
            type="button"
            onClick={() => { if (scopeId) partyUploads?.removeScalar(scopeId, i); onChange(values.filter((_, j) => j !== i)); }}
            aria-label={`Remove ${scopeId === 'landlords' ? 'landlord' : scopeId === 'tenants' ? 'tenant' : 'entry'} ${i + 1}`}
            className="p-2 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        )}
      </div>
    ))}
    <button
      type="button"
      onClick={() => onChange([...values, ''])}
      className="flex items-center gap-1.5 text-sm text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-medium mt-1 cursor-pointer"
    >
      <Plus size={14} /> {addLabel}
    </button>
  </div>
);
};

// ─── Question Renderer ────────────────────────────────────────────────────────

const QuestionRenderer: React.FC<{
  question: WizardQuestion;
  state: HouseWizardState;
  onUpdate: (updates: Partial<HouseWizardState>) => void;
  onFocusField?: (fieldKey: string) => void;
  error?: string;
}> = ({ question, state, onUpdate, onFocusField, error }) => {
  const key = question.id as keyof HouseWizardState;
  const value = state[key];

  const handleFocus = () => {
    if (onFocusField) onFocusField(key);
  };

  switch (question.type) {
    case 'readonly': {
      const stateInfo = INDIAN_STATES.find(s => s.value === state.governingLaw);
      return (
        <div className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-600 dark:text-slate-300 min-h-[38px]">
          {stateInfo ? `${stateInfo.courts} (${stateInfo.label})` : <span className="text-slate-400 dark:text-slate-500 italic">Auto-populated from state selection</span>}
        </div>
      );
    }

    case 'radio': {
      if (key === 'governingLaw') {
        return (
          <select
            value={state.governingLaw}
            onFocus={handleFocus}
            onChange={e => {
              const selected = INDIAN_STATES.find(s => s.value === e.target.value);
              onUpdate({ governingLaw: e.target.value, governingLawLabel: selected?.label || '' });
            }}
            className={`w-full px-3 py-2 border bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 ${
              error
                ? 'border-rose-500 focus:ring-rose-500'
                : 'border-slate-200 dark:border-slate-800 focus:ring-blue-500'
            }`}
          >
            <option value="">Select state or union territory...</option>
            {INDIAN_STATES.map(s => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        );
      }
      return (
        <div className="space-y-2 mt-1">
          {question.options?.map(opt => (
            <label key={opt.value} className="flex items-center gap-3 cursor-pointer group">
              <input
                type="radio"
                name={question.id}
                value={opt.value}
                checked={String(value) === opt.value}
                onFocus={handleFocus}
                onChange={() => {
                  onUpdate({ [key]: opt.value } as Partial<HouseWizardState>);
                }}
                className="w-4 h-4 accent-blue-600"
              />
              <span className="text-sm text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white">{opt.label}</span>
            </label>
          ))}
          {error && <p className="text-[10px] text-rose-500 mt-1">{error}</p>}
        </div>
      );
    }

    case 'yesno':
      return (
        <div onFocus={handleFocus} onClick={handleFocus}>
          <YesNoToggle
            value={value as YesNo}
            onChange={v => {
              onUpdate({ [key]: v } as Partial<HouseWizardState>);
            }}
          />
          {error && <p className="text-[10px] text-rose-500 mt-1">{error}</p>}
        </div>
      );

    case 'yesnodns':
      return (
        <div onFocus={handleFocus} onClick={handleFocus}>
          <YesNoDnsToggle
            value={value as YesNoDns}
            onChange={v => {
              onUpdate({ [key]: v } as Partial<HouseWizardState>);
            }}
          />
          {error && <p className="text-[10px] text-rose-500 mt-1">{error}</p>}
        </div>
      );

    case 'checkbox':
      return (
        <div>
          <label className="flex items-center gap-3 cursor-pointer" onFocus={handleFocus}>
            <input
              type="checkbox"
              checked={Boolean(value)}
              onFocus={handleFocus}
              onChange={e => {
                onUpdate({ [key]: e.target.checked } as Partial<HouseWizardState>);
              }}
              className="w-4 h-4 accent-blue-600"
            />
            <span className="text-sm text-slate-700 dark:text-slate-300">{question.label}</span>
          </label>
          {error && <p className="text-[10px] text-rose-500 mt-1">{error}</p>}
        </div>
      );

    case 'text':
      return (
        <div>
          <input
            type="text"
            value={String(value ?? '')}
            onFocus={handleFocus}
            onClick={handleFocus}
            onChange={e => {
              onUpdate({ [key]: e.target.value } as Partial<HouseWizardState>);
            }}
            placeholder={question.placeholder}
            className={`w-full px-3 py-2 border bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 ${
              error
                ? 'border-rose-500 focus:ring-rose-500'
                : 'border-slate-200 dark:border-slate-800 focus:ring-blue-500'
            }`}
          />
          {error && <p className="text-[10px] text-rose-500 mt-1">{error}</p>}
        </div>
      );

    case 'number':
      return (
        <div>
          <NumericInput
            value={value === undefined || value === null ? '' : Number(value)}
            onFocus={handleFocus}
            onClick={handleFocus}
            onChange={val => {
              onUpdate({ [key]: val } as Partial<HouseWizardState>);
            }}
            placeholder={question.placeholder || '0'}
            min={0}
            className={`w-full px-3 py-2 border bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 ${
              error
                ? 'border-rose-500 focus:ring-rose-500'
                : 'border-slate-200 dark:border-slate-800 focus:ring-blue-500'
            }`}
          />
          {error && <p className="text-[10px] text-rose-500 mt-1">{error}</p>}
        </div>
      );

    case 'date':
      return (
        <div>
          <input
            type="date"
            value={String(value ?? '')}
            onFocus={handleFocus}
            onClick={handleFocus}
            onChange={e => {
              onUpdate({ [key]: e.target.value } as Partial<HouseWizardState>);
            }}
            className={`w-full px-3 py-2 border bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 ${
              error
                ? 'border-rose-500 focus:ring-rose-500'
                : 'border-slate-200 dark:border-slate-800 focus:ring-blue-500'
            }`}
          />
          {error && <p className="text-[10px] text-rose-500 mt-1">{error}</p>}
        </div>
      );

    case 'select':
      return (
        <div>
          <select
            value={String(value ?? '')}
            onFocus={handleFocus}
            onClick={handleFocus}
            onChange={e => {
              onUpdate({ [key]: e.target.value } as Partial<HouseWizardState>);
            }}
            className={`w-full px-3 py-2 border bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 ${
              error
                ? 'border-rose-500 focus:ring-rose-500'
                : 'border-slate-200 dark:border-slate-800 focus:ring-blue-500'
            }`}
          >
            <option value="">Select option...</option>
            {question.options?.map((opt: any) => (
              <option key={opt.value || opt} value={opt.value || opt}>{opt.label || opt}</option>
            ))}
          </select>
          {error && <p className="text-[10px] text-rose-500 mt-1">{error}</p>}
        </div>
      );

    case 'textarea':
      return (
        <div>
          <textarea
            value={String(value ?? '')}
            onFocus={handleFocus}
            onClick={handleFocus}
            onChange={e => {
              onUpdate({ [key]: e.target.value } as Partial<HouseWizardState>);
            }}
            placeholder={question.placeholder}
            rows={3}
            className={`w-full px-3 py-2 border bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-lg text-sm focus:outline-none focus:ring-2 resize-none ${
              error
                ? 'border-rose-500 focus:ring-rose-500'
                : 'border-slate-200 dark:border-slate-800 focus:ring-blue-500'
            }`}
          />
          {error && <p className="text-[10px] text-rose-500 mt-1">{error}</p>}
        </div>
      );

    case 'repeater': {
      const arrKey = key as 'landlords' | 'tenants' | 'additionalClausesList';
      const arrVal = state[arrKey] as string[];
      const addLabels: Record<string, string> = {
        landlords: '+ Add another landlord',
        tenants: '+ Add another tenant',
        additionalClausesList: '+ Add another clause',
      };
      return (
        <div onFocus={handleFocus}>
          <RepeaterField
            values={arrVal}
            scopeId={arrKey === 'landlords' || arrKey === 'tenants' ? arrKey : undefined}
            label={question.label}
            addLabel={addLabels[arrKey] || '+ Add another'}
            placeholder={question.placeholder || ''}
            onChange={vals => {
              onUpdate({ [arrKey]: vals } as Partial<HouseWizardState>);
            }}
          />
          {error && <p className="text-[10px] text-rose-500 mt-1">{error}</p>}
        </div>
      );
    }

    case 'utility_grid':
      return null;

    case 'furnishing_grid':
      return <FurnishingGrid value={state.furnishingDetails} onChange={value => onUpdate({ furnishingDetails: value })} />;

    default:
      return null;
  }
};



// ─── Main Wizard Component ────────────────────────────────────────────────────

export const HouseRentalWizard: React.FC = () => {
  const {
    generateDocument: generateBaseDocument,
    clients,
    matters,
    tasks,
    selectedTaskId,
    setSelectedTaskId,
    setActiveTab,
    setSelectedDocumentId,
    setSelectedTemplateId,
    theme,
    showToast,
    templates,
    currentUser
  } = useApp();

  const isDark = theme === 'dark';
  const assignedTask = selectedTaskId ? tasks.find(task => task.id === selectedTaskId) : undefined;

  const selectedTemplate = templates.find(t => t.id === 'tpl_house_rental') || templates.find(t => t.id === 'tpl_rental') || templates[0];

  const [selectedVersion, setSelectedVersion] = useState<string>('latest');
  const [language, setLanguage] = useState<DocumentLanguage>(DocumentLanguage.EN);

  const [state, setState] = useState<HouseWizardState>(DEFAULT_HOUSE_WIZARD_STATE);
  const stateRef = useRef(state);
  const clientPrefill = useClientSubmissionPrefill({ state, getState: () => stateRef.current, onApply: next => { const updates = Object.fromEntries(Object.entries(next).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify((stateRef.current as unknown as Record<string, unknown>)[key]))); updateState(updates); }, templateId: "tpl_house_rental", taskId: selectedTaskId, generateBaseDocument });
  const generateDocument = clientPrefill.generateDocument;

  const pendingClauseFocusRef = useRef<string | null>(null);

  // ── Translation pipeline ──────────────────────────────────────────────────
  // Fetches translated values for non-English languages.
  // Input fields remain in English; translated values are used in document compilation only.
  const {
    translatedValues,
    translationStatus,
    isBlockingGeneration,
    statusMessage: translationStatusMessage,
    retranslate,
    snapshot,
  } = useTranslatedDocumentValues({
    templateId: 'tpl_house_rental',
    templateVersion: selectedVersion === 'latest'
      ? (selectedTemplate?.version ?? 'latest')
      : selectedVersion,
    language,
    fieldValues: state as unknown as Record<string, string | number | boolean | undefined | null>,
    enabled: true,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [currentTabIndex, setCurrentTabIndex] = useState(0);
  const [activeFaqKey, setActiveFaqKey] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const STANDARD_KEYS = useMemo(() => new Set([
    'governingLaw', 'leaseTermType', 'leaseStartDate', 'fixedEndDateEnd', 'possessionDate', 
    'renewalTermType', 'propertyAddress', 'propertyType', 'bhkType', 'furnishingDetails', 'furnished', 'landlordName', 'landlordType',
    'landlordAddress', 'tenantName', 'tenantCurrentAddress', 'rent', 'rentPaymentPeriod', 
    'securityDeposit', 'securityDepositAmount', 'pets', 'smoking', 'subletting', 
    'terminationNotice', 'guarantorRequired', 'inspectionReport', 'signingCity', 'longformDate'
  ]), []);

  const versionsList = useMemo(() => {
    if (!selectedTemplate) return [];
    const history = selectedTemplate.versionHistory ? [...selectedTemplate.versionHistory] : [];
    
    // Check if the base version is in the history
    const baseVersion = selectedTemplate.id === 'tpl_rental' ? '1.2' : (selectedTemplate.id === 'tpl_nda' ? '2.0' : '1.0');
    const hasBase = history.some(h => h.version === baseVersion);
    if (!hasBase) {
      history.push({
        version: baseVersion,
        editedBy: 'System Seed',
        editedAt: selectedTemplate.createdAt || new Date().toISOString(),
        changeSummary: 'Original master template',
        variablesSnapshot: selectedTemplate.extractedVariables.filter(v => STANDARD_KEYS.has(v.key)),
        versionText: selectedTemplate.id === 'tpl_house_rental' ? '{{__content__}}' : selectedTemplate.contentTemplate
      });
    }
    
    return history.sort((a, b) => b.version.localeCompare(a.version));
  }, [selectedTemplate, STANDARD_KEYS]);

  const variablesToRender = useMemo(() => {
    if (!selectedTemplate) return [];
    if (selectedVersion === 'latest') {
      return selectedTemplate.extractedVariables;
    }
    const snap = versionsList.find(v => v.version === selectedVersion);
    return (snap?.variablesSnapshot as TemplateVariable[]) || selectedTemplate.extractedVariables;
  }, [selectedTemplate, selectedVersion, versionsList]);

  const customVariables = useMemo(() => {
    return variablesToRender.filter((v: TemplateVariable) => !STANDARD_KEYS.has(v.key));
  }, [variablesToRender, STANDARD_KEYS]);

  // Track which custom variable keys have been initialized to prevent infinite loops
  const initializedCustomKeysRef = useRef<Set<string>>(new Set());

  // Reset version selection and initialized-keys tracker when template changes
  useEffect(() => {
    setSelectedVersion('latest');
    initializedCustomKeysRef.current = new Set();
  }, [selectedTemplate]);

  // Initialize custom variables directly inside state (only once per key)
  useEffect(() => {
    if (customVariables.length > 0) {
      const updates: Record<string, string> = {};
      let needsUpdate = false;
      customVariables.forEach((v: TemplateVariable) => {
        if (!initializedCustomKeysRef.current.has(v.key)) {
          updates[v.key] = v.defaultValue || '';
          initializedCustomKeysRef.current.add(v.key);
          needsUpdate = true;
        }
      });
      if (needsUpdate) {
        setState(prev => ({ ...prev, ...updates }));
      }
    }
  }, [customVariables]);

  // Client / matter selection for vault submission
  const [selectedClientId, setSelectedClientId] = useState(clients[0]?.id || '');
  const [selectedMatterId, setSelectedMatterId] = useState('');

  const hasInitializedRef = useRef<string | null>(null);

  useEffect(() => {
    if (selectedTaskId) {
      const activeTask = tasks.find(t => t.id === selectedTaskId);
      if (activeTask) {
        if (activeTask.clientId) {
          setSelectedClientId(activeTask.clientId);
        }
        if (activeTask.matterId) {
          setSelectedMatterId(activeTask.matterId);
        }
        
        // Auto-initialize once per task load to prevent overwriting user edits
        if (hasInitializedRef.current !== activeTask.id) {
          const client = clients.find(c => c.id === activeTask.clientId);
          if (client) {
            setState(prev => {
              const isEmpty = !prev.tenants || prev.tenants.length === 0 || prev.tenants.every(t => !t.trim());
              if (isEmpty) {
                return {
                  ...prev,
                  tenants: [client.name]
                };
              }
              return prev;
            });
          }
          hasInitializedRef.current = activeTask.id;
        }
      }
    } else {
      hasInitializedRef.current = null;
    }
  }, [selectedTaskId, tasks, clients]);

  const previewIframeRef = useRef<HTMLIFrameElement>(null);
  const lastFocusedFieldRef = useRef<string | null>(null);

  const tabs = useMemo(() => {
    return HOUSE_WIZARD_TABS.map(tab => {
      if (tab.label === 'Terms') {
        const hasCustomGroup = tab.groups.some(g => g.id === 'custom_version_variables');
        if (!hasCustomGroup && customVariables.length > 0) {
          const customGroup: WizardGroup = {
            id: 'custom_version_variables',
            title: `Custom Version Variables (v${selectedVersion === 'latest' ? (selectedTemplate?.version ?? '1.0') : selectedVersion})`,
            questions: customVariables.map((v: TemplateVariable) => ({
              id: v.key,
              label: v.label,
              type: (v.type === 'multiline' ? 'textarea' : v.type === 'select' ? 'select' : v.type === 'date' ? 'date' : (v.type === 'number' || v.type === 'currency' || (v.type as string) === 'integer') ? 'number' : 'text') as WizardQuestion['type'],
              required: v.required ?? false,
              options: v.options ? v.options.map((opt: string) => ({ value: opt, label: opt })) : undefined,
              placeholder: v.label,
              helpText: v.clause ? `This clause will be inserted dynamically using strategy: ${v.insertionStrategy}` : undefined
            }))
          };
          return {
            ...tab,
            groups: [...tab.groups, customGroup]
          };
        }
      }
      return tab;
    });
  }, [customVariables, selectedVersion, selectedTemplate]);

  const currentTab = tabs[currentTabIndex];
  const progress = ((currentTabIndex + 1) / tabs.length) * 100;

  // Live preview — recompiles on every state change and updates custom variables
  const compiledHtml = useMemo(() => {
    return compileHouseAgreementWithCustomVariables(
      state,
      customVariables,
      language,
      selectedVersion === 'latest' ? undefined : selectedVersion,
      translatedValues,
      { interactive: true, clauseLayout: stateRef.current.clauseLayout ?? state.clauseLayout }
    );
  }, [state, customVariables, language, selectedVersion, translatedValues]);

  stateRef.current = state.clauseLayout === stateRef.current.clauseLayout
    ? state
    : { ...state, clauseLayout: stateRef.current.clauseLayout ?? state.clauseLayout };

  useEffect(() => {
    const listener = (event: MessageEvent) => {
      if (event.source !== previewIframeRef.current?.contentWindow) return;
      if (event.data?.type === 'preview-subclause-action' || event.data?.type === 'preview-subclause-edit') {
        const action = event.data.type === 'preview-subclause-edit' ? 'edit' : event.data.action;
        const subclauseId = event.data?.subclauseId;
        const parentClauseId = event.data?.parentClauseId;
        if (!['insert', 'delete', 'edit'].includes(action) || typeof subclauseId !== 'string' || typeof parentClauseId !== 'string') return;
        const current = stateRef.current;
        const existingInserted = current.clauseLayout?.subclauses?.inserted.find(item => item.id === subclauseId);
        const isActiveSource = getHouseSubclauseIds(compiledHtml).includes(subclauseId) && subclauseId.startsWith(`${parentClauseId}-sub-`);
        if (!isActiveSource && existingInserted?.parentId !== parentClauseId) return;

        const activeSubclauseIds = getHouseSubclauseIds(compiledHtml);
        const currentSubclauses = current.clauseLayout?.subclauses || { order: activeSubclauseIds, inserted: [], deleted: [] };
        const baseSubclauses = { ...currentSubclauses, order: activeSubclauseIds };
        let subclauses = baseSubclauses;
        if (action === 'insert') {
          const newId = `house-rental-subclause-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
          pendingClauseFocusRef.current = newId;
          const nextLayout = reducePreviewClauseLayout(baseSubclauses, { type: 'insert-after', clauseId: subclauseId, newId });
          subclauses = {
            ...nextLayout,
            inserted: nextLayout.inserted.map(item => item.id === newId ? { ...item, parentId: parentClauseId } : item)
          };
        } else if (action === 'delete') {
          subclauses = reducePreviewClauseLayout(baseSubclauses, { type: 'delete', clauseId: subclauseId });
        } else if (existingInserted && typeof event.data?.text === 'string') {
          subclauses = reducePreviewClauseLayout(baseSubclauses, { type: 'edit', clauseId: subclauseId, text: event.data.text });
        } else return;

        const next = { ...current, clauseLayout: { ...(current.clauseLayout || { order: [], inserted: [], deleted: [] }), subclauses } };
        stateRef.current = next;
        if (action !== 'edit' || event.data?.commit === true) setState(next);
        return;
      }
      const action = event.data?.type === 'preview-clause-action' ? event.data.action : event.data?.type === 'preview-clause-edit' ? 'edit' : null;
      const clauseId = event.data?.clauseId;
      if (!['insert', 'delete', 'edit'].includes(action) || typeof clauseId !== 'string') return;
      const activeIds = getHouseClauseIds(compiledHtml);
      if (!activeIds.includes(clauseId) && !stateRef.current.clauseLayout?.inserted.some(item => item.id === clauseId)) return;
      const current = stateRef.current;
      const baseLayout = { ...(current.clauseLayout || { inserted: [], deleted: [] }), order: activeIds };
      let clauseLayout = baseLayout;
      if (action === 'insert') {
        const newId = `house-rental-clause-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
        pendingClauseFocusRef.current = newId;
        clauseLayout = reducePreviewClauseLayout(baseLayout, { type: 'insert-after', clauseId, newId });
      } else if (action === 'delete') {
        clauseLayout = reducePreviewClauseLayout(baseLayout, { type: 'delete', clauseId });
      } else if (baseLayout.inserted.some(item => item.id === clauseId) && typeof event.data?.text === 'string') {
        clauseLayout = reducePreviewClauseLayout(baseLayout, { type: 'edit', clauseId, text: event.data.text });
      } else return;
      const next = { ...current, clauseLayout };
      stateRef.current = next;
      if (action !== 'edit' || event.data?.commit === true) setState(next);
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, [compiledHtml]);

  const updateState = useCallback((updates: Partial<HouseWizardState>) => {
    const next = { ...stateRef.current, ...updates };
    stateRef.current = next;
    setState(next);
    setErrors(prev => {
      const copy = { ...prev };
      Object.keys(updates).forEach(k => {
        delete copy[k];
      });
      return copy;
    });
  }, []);

  // Map field key to agreement section for auto-scroll
  const scrollToFieldInPreview = useCallback((fieldKey: string, smooth = true, flash = true) => {
    lastFocusedFieldRef.current = fieldKey;
    if (!previewIframeRef.current?.contentWindow) return;

    const fieldMap: Record<string, { targetId?: string; targetText?: string }> = {
      // General / Dates
      governingLaw: { targetId: 'sec-governing-law', targetText: 'Governing Law' },
      leaseTermType: { targetId: 'sec-term', targetText: 'Term' },
      leaseStartDate: { targetId: 'sec-term', targetText: 'commences' },
      fixedEndDateEnd: { targetId: 'sec-term', targetText: 'ends' },
      possessionDate: { targetId: 'sec-term', targetText: 'commences' },
      renewalTermType: { targetId: 'sec-term', targetText: 'renewing automatically' },
      renewalTermOther: { targetId: 'sec-term', targetText: 'renewing automatically' },

      // Property
      propertyAddress: { targetId: 'sec-leased-property', targetText: 'municipally described as' },
      furnished: { targetId: 'sec-leased-property', targetText: 'furnishings' },
      furnishedList: { targetId: 'sec-leased-property', targetText: 'furnishings' },
      showFurnishedList: { targetId: 'sec-leased-property', targetText: 'furnishings' },
      pets: { targetId: 'sec-leased-property', targetText: 'pets' },
      smoking: { targetId: 'sec-leased-property', targetText: 'smoke' },
      otherOccupants: { targetId: 'sec-leased-property', targetText: 'occupy' },
      otherOccupantsList: { targetId: 'sec-leased-property', targetText: 'occupy' },

      // Parties
      landlords: { targetId: 'preamble-between', targetText: 'Landlord' },
      tenants: { targetId: 'preamble-between', targetText: 'Tenant' },
      landlordAddress: { targetId: 'sec-address-for-notice', targetText: 'Landlord' },
      landlordPhone: { targetId: 'sec-address-for-notice', targetText: 'Phone' },
      landlordEmail: { targetId: 'sec-address-for-notice', targetText: 'Email' },
      tenantPhone: { targetId: 'sec-address-for-notice', targetText: 'Tenant' },
      tenantEmail: { targetId: 'sec-address-for-notice', targetText: 'Email' },
      propertyManager: { targetId: 'sec-property-manager', targetText: 'Property Manager' },
      propertyManagerName: { targetId: 'sec-property-manager', targetText: 'Property Manager' },
      guarantorRequired: { targetId: 'sec-guarantor', targetText: 'Guarantor' },
      guarantorName: { targetId: 'sec-guarantor', targetText: 'Guarantor' },

      // Terms
      rent: { targetId: 'sec-rent', targetText: 'Rent' },
      rentPaymentPeriod: { targetId: 'sec-rent', targetText: 'per month' },
      rentPayDay: { targetId: 'sec-rent', targetText: 'on or before' },
      rentPaidByCheque: { targetId: 'sec-rent', targetText: 'Rent' },
      rentPaidByCash: { targetId: 'sec-rent', targetText: 'Rent' },
      rentPaidByBank: { targetId: 'sec-rent', targetText: 'bank transfer' },
      bankAccountName: { targetId: 'sec-rent', targetText: 'Account Name' },
      bankAccountNumber: { targetId: 'sec-rent', targetText: 'Account Number' },
      securityDeposit: { targetId: 'sec-rental-deposit', targetText: 'Security Deposit' },
      securityDepositAmount: { targetId: 'sec-rental-deposit', targetText: 'Security Deposit' },
      specifyDepositDeadline: { targetId: 'sec-rental-deposit', targetText: 'within the lesser' },
      specifySecurityDepositDeadline: { targetId: 'sec-rental-deposit', targetText: 'within the lesser' },
      subletting: { targetId: 'sec-assignment-and-subletting', targetText: 'Assignment and Subletting' },
      terminationNotice: { targetId: 'sec-term', targetText: 'terminate this Lease' },
      noticeToEnter: { targetId: 'sec-term', targetText: 'written notice prior to entering' },

      // Final details
      landlordImprovements: { targetId: 'sec-landlord-improvements', targetText: 'Landlord Improvements' },
      listLandlordImprovements: { targetId: 'sec-landlord-improvements', targetText: 'Landlord Improvements' },
      tenantAddressNotices: { targetId: 'sec-address-for-notice', targetText: 'Address for Notice' },
      tenantNoticeAddress: { targetId: 'sec-address-for-notice', targetText: 'Address for Notice' },
      inspectionReport: { targetId: 'sec-inspection-report', targetText: 'inspection report' },
      stampPaperSpace: { targetText: 'KARNATAKA NON-JUDICIAL STAMP PAPER' },
      additionalClauses: { targetId: 'sec-additional-provisions', targetText: 'Additional Provisions' },
      additionalClausesList: { targetId: 'sec-additional-provisions', targetText: 'Additional Provisions' },

      // Signing
      signingDateType: { targetText: 'IN WITNESS WHEREOF' },
      longformDate: { targetText: 'IN WITNESS WHEREOF' },
      signingCity: { targetText: 'IN WITNESS WHEREOF' },
    };

    let target = fieldMap[fieldKey];
    if (!target) {
      const customVar = customVariables.find((v: any) => v.key === fieldKey);
      if (customVar) {
        target = { targetText: customVar.insertionTarget || undefined };
      }
    }
    if (fieldKey || target) {
      previewIframeRef.current.contentWindow.postMessage({
        type: 'lexdraft-scroll-to',
        targetId: target?.targetId,
        targetText: target?.targetText,
        fieldKey,
        smooth,
        flash,
      }, '*');
    }
  }, [customVariables]);

  const goNext = () => {
    const currentTabQuestions = currentTab.groups.flatMap(g => g.questions);
    const { isValid, errors: tabErrors } = validateTabFields(state, currentTabQuestions);

    if (!isValid) {
      setErrors(prev => ({ ...prev, ...tabErrors }));
      const firstInvalidKey = Object.keys(tabErrors)[0];
      if (firstInvalidKey) {
        showToast('Please fill all required fields before proceeding.', 'error');
        // Scroll only the left questionnaire panel to the first invalid field
        const el = document.getElementById(`q-container-${firstInvalidKey}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
      return;
    }

    if (currentTabIndex < tabs.length - 1) setCurrentTabIndex(i => i + 1);
  };
  const goBack = () => {
    if (currentTabIndex > 0) setCurrentTabIndex(i => i - 1);
  };

  const handleSaveToVault = async (submit = false) => {
    const validation = validateTabFields(stateRef.current, tabs.flatMap(tab => tab.groups.flatMap(group => group.questions)));
    if (!validation.isValid) {
      setErrors(validation.errors);
      const firstKey = Object.keys(validation.errors)[0];
      const firstTab = tabs.findIndex(tab => tab.groups.some(group => group.questions.some(question => question.id === firstKey)));
      setCurrentTabIndex(Math.max(0, firstTab));
      showToast('Please correct the highlighted fields before generating the document.', 'error');
      return;
    }

    if (selectedTaskId && !assignedTask) {
      showToast('The assigned task is still loading. Refresh the task list before saving.', 'error');
      return;
    }
    if (assignedTask && (selectedClientId !== assignedTask.clientId || selectedMatterId !== assignedTask.matterId)) {
      showToast('This agreement must use the client and matter assigned to its task.', 'error');
      return;
    }
    if (!selectedClientId) {
      showToast('Please select a client before saving.', 'error');
      return;
    }
    const availableMatters = matters.filter(m => m.clientId === selectedClientId && m.status === 'active');
    const mId = selectedMatterId || availableMatters[0]?.id;
    if (!mId) {
      showToast('Please select a matter for this document.', 'error');
      return;
    }

    // GENERATION SAFETY (Requirement #5): block if translation is pending or failed.
    if (isBlockingGeneration) {
      if (translationStatus === 'loading') {
        showToast('Please wait — document field values are still being translated.', 'warning');
      } else {
        showToast('Translation failed. Please retry translation before generating the document.', 'error');
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const saveState = stateRef.current;
      const variables = wizardStateToVariables(saveState);
      // Persist control-free HTML generated from the same normalized clause layout as the preview.
      variables['__content__'] = compileHouseAgreementWithCustomVariables(
        saveState,
        customVariables,
        language,
        selectedVersion === 'latest' ? undefined : selectedVersion,
        translatedValues
      );

      const activeTask = assignedTask;

      const doc = await generateDocument(
        selectedTemplate.id,
        selectedClientId,
        mId,
        variables,
        activeTask?.priority || 'high',
        activeTask?.dueDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        selectedTaskId || undefined,
        selectedVersion,
        language,
        snapshot
      );
      if (doc) {
        setSelectedDocumentId(doc.id);
        setSelectedTaskId(null);
        setActiveTab('document_editor');
        showToast(submit ? 'Agreement saved and submitted for Partner review!' : 'Agreement saved to Document Vault!', 'success');
      }
    } catch {
      showToast('Failed to save agreement. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isLastTab = currentTabIndex === tabs.length - 1;
  const availableMatters = matters.filter(m => m.clientId === selectedClientId && m.status === 'active');

  return (
    <div onBlurCapture={agreementBlurValidation('house-rental', state, setErrors)} className={`h-full max-h-full flex flex-col overflow-hidden ${isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      {clientPrefill.control}
      <StaffPartyAutofillProvider agreement="house-rental" templateId="tpl_house_rental" state={state} getState={() => stateRef.current} onApply={next => { stateRef.current = next; setState(next); setErrors({}); }}>

      {/* ── Top Navigation Header ── */}
      <div className="bg-[#F7F5F2] dark:bg-slate-950 text-slate-900 dark:text-slate-100 border-b border-[#e5e5e5] dark:border-slate-800 shrink-0 shadow-2xs">
        {/* Title bar / Utility Bar */}
        <div className="px-6 py-3 flex items-center justify-between border-b border-[#e5e5e5] dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-2 text-[#2563eb] dark:text-blue-400">
              <Home size={16} />
              <span className="text-xs font-semibold uppercase tracking-widest text-[#2563eb] dark:text-blue-400">House</span>
            </div>
            <ChevronRight size={14} className="text-[#a3a3a3] dark:text-slate-600 shrink-0" />
            <span className="text-sm font-semibold text-[#171717] dark:text-slate-100">Residential Rental Agreement</span>
            {selectedTemplate && (
              <>
                <span className="text-[#a3a3a3] dark:text-slate-700 text-xs mx-1">•</span>
                <div className="flex items-center space-x-1.5">
                  <span className="text-[11px] text-[#737373] dark:text-slate-400 font-medium uppercase tracking-wider">Version:</span>
                  <select
                    value={selectedVersion}
                    onChange={(e) => {
                      setSelectedVersion(e.target.value);
                      initializedCustomKeysRef.current = new Set();
                    }}
                    className="bg-white dark:bg-slate-900 border border-[#e5e5e5] dark:border-slate-800 text-[11px] font-medium rounded-md px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#2563eb] cursor-pointer text-[#171717] dark:text-slate-200 shadow-2xs"
                  >
                    <option value="latest">v{selectedTemplate.version} (Latest)</option>
                    {versionsList.filter(h => h.version !== selectedTemplate.version).map(h => (
                      <option key={h.version} value={h.version}>v{h.version}</option>
                    ))}
                  </select>
                </div>
                <span className="text-[#a3a3a3] dark:text-slate-700 text-xs mx-1">•</span>
                <div className="flex items-center space-x-1.5">
                  <span className="text-[11px] text-[#737373] dark:text-slate-400 font-medium uppercase tracking-wider">Language:</span>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as DocumentLanguage)}
                    className="bg-white dark:bg-slate-900 border border-[#e5e5e5] dark:border-slate-800 text-[11px] font-medium rounded-md px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#2563eb] cursor-pointer text-[#171717] dark:text-slate-200 shadow-2xs"
                  >
                    <option value="en">English</option>
                    <option value="kn">ಕನ್ನಡ (Kannada)</option>
                  </select>
                </div>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowPreview(!showPreview)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-white dark:bg-slate-900 text-[#404040] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#e5e5e5] dark:border-slate-800 text-xs font-medium transition-colors shadow-2xs cursor-pointer"
            >
              <Eye size={13} /> {showPreview ? 'Hide' : 'Show'} Preview
            </button>
            <button
              onClick={() => {
                setSelectedTemplateId(null);
                setActiveTab('document_generator');
              }}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-white dark:bg-slate-900 text-[#404040] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 border border-[#e5e5e5] dark:border-slate-800 text-xs font-medium transition-colors shadow-2xs cursor-pointer"
            >
              <X size={13} /> Exit Wizard
            </button>
          </div>
        </div>

        {/* Tab Pills */}
        <div className="px-6 py-0 flex items-stretch overflow-x-auto scrollbar-none">
          {tabs.map((tab, i) => {
            const isDone = i < currentTabIndex;
            const isCurrent = i === currentTabIndex;
            return (
              <button
                key={tab.id}
                onClick={() => setCurrentTabIndex(i)}
                className={`flex items-center gap-1.5 px-5 py-3 text-sm font-semibold border-b-2 whitespace-nowrap transition-all cursor-pointer ${
                  isCurrent
                    ? 'border-[#2563eb] text-[#2563eb] dark:border-blue-400 dark:text-blue-400 bg-white/80 dark:bg-blue-950/20'
                    : isDone
                    ? 'border-transparent text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300'
                    : 'border-transparent text-[#737373] dark:text-slate-400 hover:text-[#171717] dark:hover:text-slate-200'
                }`}
              >
                {isDone && <CheckCircle2 size={14} className="text-emerald-500 dark:text-emerald-400" />}
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Top Slim Progress Indicator */}
        <div className="h-1 bg-[#e5e5e5] dark:bg-slate-900">
          <div
            className="h-full bg-[#2563eb] dark:bg-blue-500 transition-all duration-300 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* ── Main Content Area ── */}
      <div className="flex-1 flex overflow-hidden w-full">

        {/* Questions Panel */}
        <div className={`overflow-y-auto ${showPreview ? 'w-[480px] lg:w-[540px] xl:w-[580px] flex-shrink-0' : 'max-w-3xl mx-auto w-full'}`}>
          <div className="px-8 py-8">

            {/* Step Progress Indicator Header */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#2563eb] dark:text-blue-400">
                  Step {currentTabIndex + 1} of {tabs.length}
                </span>
                <span className="text-xs font-medium text-[#737373] dark:text-slate-400">
                  {Math.round(((currentTabIndex + 1) / tabs.length) * 100)}% Complete
                </span>
              </div>
              {/* Segmented Step Progress Dots */}
              <div className="grid grid-cols-6 gap-1.5 mb-3">
                {tabs.map((tab, idx) => {
                  const isCompleted = idx < currentTabIndex;
                  const isCurrent = idx === currentTabIndex;
                  return (
                    <div
                      key={tab.id}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        isCompleted
                          ? 'bg-emerald-500 dark:bg-emerald-400'
                          : isCurrent
                          ? 'bg-[#2563eb] dark:bg-blue-400 shadow-2xs'
                          : 'bg-[#e5e5e5] dark:bg-slate-800'
                      }`}
                      title={`${idx + 1}. ${tab.label}`}
                    />
                  );
                })}
              </div>
              <h2 className="text-xl font-bold text-[#171717] dark:text-white">
                {currentTab.label}
              </h2>
            </div>

            {/* Groups */}
            {currentTab.groups.map(group => {
              // Check if utility_grid group
              const hasUtilityGrid = group.questions.some(q => q.type === 'utility_grid');

              return (
                <div key={group.id} className="mb-8">
                  {/* Group header */}
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-base font-bold text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-800 pb-2 flex-1">
                      {group.title}
                    </h3>
                    {group.faqKey && (
                      <button
                        onClick={() => setActiveFaqKey(activeFaqKey === group.faqKey ? null : group.faqKey!)}
                        className="ml-3 text-blue-500 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 flex items-center gap-1 text-xs font-medium cursor-pointer"
                      >
                        <HelpCircle size={14} />
                        FAQ
                      </button>
                    )}
                  </div>

                  {/* FAQ panel */}
                  {activeFaqKey === group.faqKey && group.faqKey && FAQ_CONTENT[group.faqKey] && (
                    <div className="mb-4 p-4 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/60 rounded-xl text-sm text-blue-900 dark:text-blue-200 leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: FAQ_CONTENT[group.faqKey] }}
                    />
                  )}

                  {/* Utility Grid (rendered at group level) */}
                  {hasUtilityGrid && (
                    <UtilityGrid state={state} onUpdate={updateState} />
                  )}

                  {/* Individual questions */}
                  {!hasUtilityGrid && group.questions.map(question => {
                    // Evaluate visibility
                    if (question.showIf && !question.showIf(state)) return null;

                    const err = errors[question.id];

                    return (
                      <div key={question.id} className="mb-5">
                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {question.label}
                          {question.required && <span className="text-rose-500 ml-1">*</span>}
                        </label>

                        {question.helpText && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mb-2 leading-relaxed">
                            {question.helpText}
                          </p>
                        )}

                        <QuestionRenderer
                          question={question}
                          state={state}
                          onUpdate={updateState}
                          onFocusField={scrollToFieldInPreview}
                          error={err}
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {/* ── Final Tab: Client/Matter selector + action buttons ── */}
            {isLastTab && (
              <div className="mt-8 p-6 border-2 border-blue-200 dark:border-blue-900/50 bg-blue-50/70 dark:bg-slate-900/80 rounded-2xl">
                <h3 className="text-base font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                  <FileText size={16} className="text-blue-600 dark:text-blue-400" />
                  Save to Document Vault
                </h3>

                {selectedTaskId ? <AssignedTaskClientMatterSummary taskId={selectedTaskId} task={assignedTask} clients={clients} matters={matters} className="mb-4" /> : <>
                {/* Client selector */}
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Client</label>
                    <button
                      type="button"
                      onClick={() => setIsCreateModalOpen(true)}
                      disabled={!canInviteClients(currentUser)}
                      className="text-xs font-bold text-blue-500 hover:text-blue-700 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      + Create New Client
                    </button>
                  </div>
                  <select
                    value={selectedClientId}
                    onChange={e => {
                      setSelectedClientId(e.target.value);
                      setSelectedMatterId('');
                    }}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    <option value="">Select client...</option>
                    {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                {/* Matter selector */}
                <div className="mb-4">
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1">Matter</label>
                  <select
                    value={selectedMatterId || availableMatters[0]?.id || ''}
                    onChange={e => setSelectedMatterId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    <option value="">Select matter...</option>
                    {availableMatters.map(m => <option key={m.id} value={m.id}>{m.title} ({m.matterCode})</option>)}
                  </select>
                </div>
                </>}

                {/* Translation status indicator (non-English only) */}
                {language !== 'en' && (
                  <div className={`mb-4 p-3 rounded-lg text-xs flex items-center gap-2 ${
                    translationStatus === 'ready'   ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300' :
                    translationStatus === 'failed'  ? 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300' :
                    translationStatus === 'loading' ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300' :
                    'bg-slate-50 dark:bg-slate-800 text-slate-500'
                  }`}>
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${
                      translationStatus === 'ready'   ? 'bg-emerald-500' :
                      translationStatus === 'failed'  ? 'bg-red-500' :
                      translationStatus === 'loading' ? 'bg-blue-400 animate-pulse' :
                      'bg-slate-400'
                    }`} />
                    <span className="flex-1">{translationStatusMessage}</span>
                    {translationStatus === 'failed' && (
                      <button
                        type="button"
                        onClick={retranslate}
                        className="ml-auto text-xs font-semibold underline underline-offset-2 cursor-pointer"
                      >
                        Retry
                      </button>
                    )}
                  </div>
                )}

                <div className="flex gap-3 mt-4">
                  <button
                    onClick={() => handleSaveToVault(false)}
                    disabled={isSubmitting}
                    className="flex items-center gap-2 px-5 py-2.5 bg-slate-700 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white rounded-xl text-sm font-semibold transition-all disabled:opacity-60 cursor-pointer"
                  >
                    <Save size={14} />
                    Save Draft to Vault
                  </button>
                  <button
                    onClick={() => handleSaveToVault(true)}
                    disabled={isSubmitting || isBlockingGeneration}
                    title={isBlockingGeneration ? translationStatusMessage : undefined}
                    className="flex items-center gap-2 px-5 py-2.5 bg-[#171717] hover:bg-[#262626] dark:bg-blue-600 dark:hover:bg-blue-500 text-white rounded-xl text-sm font-semibold transition-all disabled:opacity-60 shadow-sm cursor-pointer"
                  >
                    <Send size={14} />
                    {isSubmitting ? 'Saving...' : 'Save & Submit for Partner Review'}
                  </button>
                </div>
              </div>
            )}

            {/* ── Navigation Controls ── */}
            <div className="flex items-center justify-between mt-8 pt-6 border-t border-[#e5e5e5] dark:border-slate-800">
              <button
                onClick={goBack}
                disabled={currentTabIndex === 0}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#e5e5e5] dark:border-slate-800 text-[#404040] dark:text-slate-300 text-sm font-semibold hover:border-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                <ChevronLeft size={16} /> Back
              </button>

              <button
                type="button"
                onClick={goNext}
                disabled={currentTabIndex === 0}
                className="text-xs text-slate-400 hover:text-slate-600 underline-offset-2 hover:underline transition-all cursor-pointer"
              >
                {!isLastTab ? 'Skip this step for now' : ''}
              </button>

              {!isLastTab && (
                <button
                  onClick={goNext}
                  className="flex items-center gap-2 px-6 py-2.5 bg-[#171717] hover:bg-[#262626] dark:bg-blue-600 dark:hover:bg-blue-500 text-white rounded-lg text-sm font-semibold transition-all shadow-sm cursor-pointer"
                >
                  Save and Continue <ChevronRight size={16} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Live Preview Panel — Expands cleanly to fill remaining screen width */}
        {showPreview && (
          <div className={`flex-1 min-w-[500px] border-l ${isDark ? 'border-slate-800 bg-slate-950' : 'border-[#e5e5e5] bg-[#e8e6e3]'} flex flex-col overflow-hidden`}>
            <div className={`px-4 py-3 border-b ${isDark ? 'border-slate-800 bg-slate-900' : 'border-[#e5e5e5] bg-[#F7F5F2]'} flex items-center justify-between flex-shrink-0`}>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Live Agreement Preview</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#dbeaff] text-[#1e40af] dark:bg-blue-950 dark:text-blue-300 font-medium">Auto-scroll Sync</span>
                {/* Translation status pill in preview header */}
                {language !== 'en' && translationStatus === 'loading' && (
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#dbeaff] text-[#1e40af] dark:bg-blue-950 dark:text-blue-300 font-medium animate-pulse">
                    Translating…
                  </span>
                )}
                {language !== 'en' && translationStatus === 'ready' && (
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#dcfce7] text-[#16a34a] dark:bg-emerald-950/60 dark:text-emerald-300 font-medium">
                    ✓ Translated
                  </span>
                )}
                {language !== 'en' && translationStatus === 'failed' && (
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#fee2e2] text-[#dc2626] dark:bg-rose-950/60 dark:text-rose-300 font-medium">
                    ⚠ Translation error
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#dcfce7] dark:bg-emerald-950/60 text-[#16a34a] dark:text-emerald-300 text-xs font-medium">
                <div className="w-2 h-2 rounded-full bg-[#16a34a] dark:bg-emerald-400 animate-pulse" />
                <span>Real-time</span>
              </div>
            </div>
            {/* Agreement Sheet Desk View */}
            <div className="flex-1 overflow-y-auto bg-[#e8e6e3] dark:bg-[#121316] p-6 flex justify-center">
              <div className="w-full max-w-[850px] min-h-full bg-white dark:bg-slate-900 rounded-sm shadow-[0_10px_15px_-3px_rgba(0,0,0,0.1),0_4px_6px_-4px_rgba(0,0,0,0.1)] border border-slate-200/80 dark:border-slate-800 overflow-hidden flex flex-col">
                <iframe
                  ref={previewIframeRef}
                  srcDoc={compiledHtml}
                  title="Live Agreement Preview"
                  className="w-full h-full border-0 bg-transparent flex-1"
                  sandbox="allow-scripts"
                  onLoad={() => {
                    if (pendingClauseFocusRef.current) {
                      previewIframeRef.current?.contentWindow?.postMessage({ type: 'preview-clause-focus', clauseId: pendingClauseFocusRef.current }, '*');
                      pendingClauseFocusRef.current = null;
                      return;
                    }
                    if (lastFocusedFieldRef.current) {
                      scrollToFieldInPreview(lastFocusedFieldRef.current, false, false);
                    }
                  }}
                  style={{
                    display: 'block',
                    border: 'none',
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      <CreateClientModal
        isOpen={isCreateModalOpen && !selectedTaskId}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={(client, matter) => {
          setSelectedClientId(client.id);
          setSelectedMatterId(matter.id);
        }}
      />
    </StaffPartyAutofillProvider>
    </div>
  );
};

export default HouseRentalWizard;
