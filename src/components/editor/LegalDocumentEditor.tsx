import { api } from '../../services/api';
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Save,
  Send,
  History,
  Printer,
  Loader2,
  Sparkles,
  MessageSquare,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  ListOrdered,
  Highlighter,
  X,
  ShieldCheck,
  Edit3,
  RefreshCw,
  AlertCircle,
  Undo2,
  Redo2,
  Table as TableIcon,
  Minus,
  Calendar,
  RemoveFormatting,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
  Indent as IndentIcon,
  Outdent as OutdentIcon,
  Palette,
  ZoomIn,
  ZoomOut,
  AlertTriangle,
  CheckCircle2,
  Filter,
  Plus,
  Ruler,
  ChevronDown
} from 'lucide-react';
import { canDownloadDocuments } from '../../utils/permissions';
import { VersionHistoryModal } from './VersionHistoryModal';
import { FloatingAiToolbar } from './FloatingAiToolbar';
import { RewritePreviewModal } from './RewritePreviewModal';
import { InsertClauseModal } from './InsertClauseModal';
import { compileHouseAgreement } from '../../utils/HouseAgreementCompiler';
import { DEFAULT_HOUSE_WIZARD_STATE } from '../../types/houseWizardTypes';
import { DocumentLanguage } from '../../../shared/localization/types';
import { dataRepository } from '../../services/dataRepository';
import { aiService, DocumentReviewResult, AIFinding, FindingCategory, FindingLocation, RewriteAction, RewriteResult } from '../../services/ai';
import { getAccessToken } from '../../services/api';
import { sanitizeHtml } from '../../utils/sanitize';
import { normalizePageSetup, pageSetupDimensions, PageSize } from '../../../shared/pageSetup';
import { isCanonicalWizardHtml, LEASE_AGREEMENT_HTML_POLICY, WILL_HTML_POLICY } from '../../../shared/leaseAgreementStyles';
import { TRUST_DEED_HTML_POLICY } from '../../../shared/trustDeedStyles';
import { TRUST_DEED_TEMPLATE_ID } from '../../config/agreements/trustDeedConfig';
import { MORTGAGE_DEED_TEMPLATE_ID } from '../../config/agreements/mortgageDeedConfig';
import { MORTGAGE_DEED_HTML_POLICY } from '../../../shared/mortgageDeedStyles';

const AGREEMENT_OF_SALE_TEMPLATE_ID = 'tpl_agreement_of_sale';
const RELEASE_DEED_TEMPLATE_ID = 'tpl_release_deed';
const GIFT_DEED_TEMPLATE_ID = 'tpl_gift_deed';
const TRUST_DEED_ID = TRUST_DEED_TEMPLATE_ID;
const WILL_TEMPLATE_ID = 'tpl_will';
const LEASE_AGREEMENT_TEMPLATE_ID = 'tpl_lease_agreement';

function isCanonicalAgreementOfSaleHtml(html?: string): boolean {
  return Boolean(
    html &&
    html.includes('data-agreement-template="agreement-of-sale"') &&
    /<style[\s>]/i.test(html)
  );
}

function isCanonicalReleaseDeedHtml(html?: string): boolean {
  return Boolean(
    html &&
    html.includes('data-release-deed-template="release-deed"') &&
    /<style[\s>]/i.test(html)
  );
}

function isCanonicalGiftDeedHtml(html?: string): boolean {
  return Boolean(html && html.includes('data-gift-deed-template="gift-deed"') && /<style[\s>]/i.test(html));
}

function isCanonicalSpecialPowerOfAttorneyHtml(html?: string): boolean {
  return Boolean(html && html.includes('data-special-power-of-attorney="v1"') && /<style[\s>]/i.test(html));
}

function isCanonicalLeaseAgreementHtml(html?: string): boolean {
  return isCanonicalWizardHtml(html, LEASE_AGREEMENT_HTML_POLICY);
}

function isCanonicalTrustDeedHtml(html?: string): boolean {
  return isCanonicalWizardHtml(html, TRUST_DEED_HTML_POLICY);
}

function isCanonicalWillHtml(html?: string): boolean {
  return isCanonicalWizardHtml(html, WILL_HTML_POLICY);
}

function isCanonicalMortgageDeedHtml(html?: string): boolean {
  return isCanonicalWizardHtml(html, MORTGAGE_DEED_HTML_POLICY);
}

// Helper to extract editable body HTML from full HTML documents
function extractEditableHtml(rawHtml?: string): string {
  if (!rawHtml) return '';
  const trimmed = rawHtml.trim();
  if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html') || trimmed.startsWith('<!-- WIZARD_GENERATED')) {
    const pageMatch = trimmed.match(/<div class="page">([\s\S]*?)<\/div>\s*(?:<script[\s\S]*?<\/script>|<\/body>|$)/i);
    if (pageMatch && pageMatch[1]) {
      return pageMatch[1].trim();
    }
    const bodyMatch = trimmed.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    if (bodyMatch && bodyMatch[1]) {
      return bodyMatch[1].replace(/<script[\s\S]*?<\/script>/gi, '').trim();
    }
  }
  return trimmed;
}

export const LegalDocumentEditor: React.FC = () => {
  const {
    currentUser,
    documents,
    selectedDocumentId,
    saveDocumentDraft,
    restoreDocumentVersion,
    submitDocumentForReview,
    approveDocument,
    rejectDocument,
    addInlineComment,
    theme,
    clients,
    tasks,
    markDocumentDelivered,
    renewDocument,
    templates,
    sendAgreementToClient,
    showToast
  } = useApp();

  const isBoss = currentUser?.role === 'boss';
  const canDownload = canDownloadDocuments(currentUser);
  const [isSendingClient, setIsSendingClient] = useState(false);
  const [isEditingUnderReview, setIsEditingUnderReview] = useState(false);
  const [isResubmitting, setIsResubmitting] = useState(false);
  const [sigReq, setSigReq] = useState<any>(null);

  // Never substitute another document when an explicit task/document selection
  // is missing; that can open an unrelated document (for example the default
  // Residential template) for a lawyer's assigned request.
  const doc = selectedDocumentId
    ? documents.find(d => d.id === selectedDocumentId)
    : documents[0];
  const linkedTask = tasks.find(t => t.documentId === doc?.id);
  const isDelivered = linkedTask ? linkedTask.status === 'completed' : false;
  const isApproved = doc?.status === 'approved';
  const isLockedForReview = doc?.status === 'under_review' && !isBoss && !isEditingUnderReview;
  const isReadOnly = isApproved || isLockedForReview;
  const template = templates.find(t => t.id === doc?.templateId);
  // Keep this narrowly scoped to the canonical built-in template, its exact
  // template name, or the canonical marker. This also recognizes older
  // tenant records whose template ID was recreated during setup.
  const isAgreementOfSale = Boolean(
    doc && (
      doc.templateId === AGREEMENT_OF_SALE_TEMPLATE_ID ||
      template?.name?.trim().toLowerCase() === 'agreement of sale' ||
      isCanonicalAgreementOfSaleHtml(doc.content) ||
      isCanonicalAgreementOfSaleHtml(doc.variables?.__content__)
    )
  );
  const isReleaseDeed = Boolean(
    doc && (
      doc.templateId === RELEASE_DEED_TEMPLATE_ID ||
      template?.name?.trim().toLowerCase() === 'release deed' ||
      isCanonicalReleaseDeedHtml(doc.content) ||
      isCanonicalReleaseDeedHtml(doc.variables?.__content__)
    )
  );
  const isGiftDeed = Boolean(
    doc && (
      doc.templateId === GIFT_DEED_TEMPLATE_ID ||
      template?.name?.trim().toLowerCase() === 'gift deed' ||
      isCanonicalGiftDeedHtml(doc.content) ||
      isCanonicalGiftDeedHtml(doc.variables?.__content__)
    )
  );
  const isSpecialPowerOfAttorney = Boolean(
    doc && (
      template?.documentType === 'special_power_of_attorney' ||
      isCanonicalSpecialPowerOfAttorneyHtml(doc.content) ||
      isCanonicalSpecialPowerOfAttorneyHtml(doc.variables?.__content__)
    )
  );
  const isLeaseAgreement = Boolean(
    doc && (
      doc.templateId === LEASE_AGREEMENT_TEMPLATE_ID ||
      template?.name?.trim().toLowerCase() === 'lease agreement' ||
      isCanonicalLeaseAgreementHtml(doc.content) ||
      isCanonicalLeaseAgreementHtml(doc.variables?.__content__)
    )
  );
  const isTrustDeed = Boolean(
    doc && (
      doc.templateId === TRUST_DEED_ID ||
      template?.name?.trim().toLowerCase() === 'trust deed' ||
      isCanonicalTrustDeedHtml(doc.content) ||
      isCanonicalTrustDeedHtml(doc.variables?.__content__)
    )
  );
  const isWill = Boolean(
    doc && (
      doc.templateId === WILL_TEMPLATE_ID ||
      template?.name?.trim().toLowerCase() === 'will' ||
      isCanonicalWillHtml(doc.content) ||
      isCanonicalWillHtml(doc.variables?.__content__)
    )
  );
  const isMortgageDeed = Boolean(
    doc && (
      doc.templateId === MORTGAGE_DEED_TEMPLATE_ID ||
      template?.name?.trim().toLowerCase() === 'simple mortgage deed' ||
      isCanonicalMortgageDeedHtml(doc.content) ||
      isCanonicalMortgageDeedHtml(doc.variables?.__content__)
    )
  );
  const isCanonicalGuidedDocument = isAgreementOfSale || isReleaseDeed || isGiftDeed || isSpecialPowerOfAttorney || isLeaseAgreement || isTrustDeed || isWill || isMortgageDeed;
  const canonicalAgreementContent = isCanonicalGuidedDocument
    ? (isAgreementOfSale && isCanonicalAgreementOfSaleHtml(doc?.content)
      ? doc?.content
      : isReleaseDeed && isCanonicalReleaseDeedHtml(doc?.content)
        ? doc?.content
        : isGiftDeed && isCanonicalGiftDeedHtml(doc?.content)
          ? doc?.content
          : isTrustDeed && isCanonicalTrustDeedHtml(doc?.content)
            ? doc?.content
          : isLeaseAgreement && isCanonicalLeaseAgreementHtml(doc?.content)
            ? doc?.content
          : isWill && isCanonicalWillHtml(doc?.content)
              ? doc?.content
              : isMortgageDeed && isCanonicalMortgageDeedHtml(doc?.content)
                ? doc?.content
              : isSpecialPowerOfAttorney && isCanonicalSpecialPowerOfAttorneyHtml(doc?.content)
                ? doc?.content
                : (typeof doc?.variables?.__content__ === 'string' && (isCanonicalAgreementOfSaleHtml(doc.variables.__content__) || isCanonicalReleaseDeedHtml(doc.variables.__content__) || isCanonicalGiftDeedHtml(doc.variables.__content__) || isCanonicalSpecialPowerOfAttorneyHtml(doc.variables.__content__) || isCanonicalLeaseAgreementHtml(doc.variables.__content__) || isCanonicalTrustDeedHtml(doc.variables.__content__) || isCanonicalWillHtml(doc.variables.__content__) || isCanonicalMortgageDeedHtml(doc.variables.__content__))
        ? doc.variables.__content__
        : doc?.content || '')) || ''
    : '';
  const isStale = template ? doc?.templateVersionAtGeneration !== template.version : false;
  const [pageSetup, setPageSetup] = useState(() => normalizePageSetup(doc?.pageSetup));
  const agreementOfSaleIframeRef = useRef<HTMLIFrameElement>(null);
  const agreementSourceDimensions = pageSetupDimensions(normalizePageSetup(undefined));
  const agreementTargetDimensions = pageSetupDimensions(pageSetup);
  // Page setup changes are a presentation-scale choice for the canonical A4
  // Agreement. Keep the iframe at source dimensions so its DOCX-derived CSS
  // never reflows into a narrow column (especially on A5).
  const agreementScale = isCanonicalGuidedDocument
    ? Math.min(
      agreementTargetDimensions.widthPx / agreementSourceDimensions.widthPx,
      agreementTargetDimensions.heightPx / agreementSourceDimensions.heightPx,
    )
    : 1;

  useEffect(() => {
    setIsEditingUnderReview(false);
    if (doc?.id) {
      dataRepository.getSignatureRequestForDocument(doc.id).then(setSigReq).catch(() => setSigReq(null));
    } else {
      setSigReq(null);
    }
  }, [selectedDocumentId, doc?.id]);

  const isClientApproved = linkedTask?.latestClientApproval?.status === 'ACCEPTED';
  const isSignatureDone = sigReq?.status === 'COMPLETED' || linkedTask?.status === 'approved' || linkedTask?.status === 'completed';
  const canPartnerSignOff = sigReq ? sigReq.status === 'COMPLETED' : (linkedTask ? (isClientApproved || isSignatureDone) : true);

  const resolveDocContent = useCallback((rawContent?: string, variables?: Record<string, any>, language?: DocumentLanguage) => {
    if (!rawContent) return '';
    const trimmed = rawContent.trim();
    if (trimmed === '{{__content__}}' || trimmed === '{{ __content__ }}' || trimmed === '' || trimmed.startsWith('<!-- WIZARD_GENERATED')) {
      const state = { ...DEFAULT_HOUSE_WIZARD_STATE };
      if (variables?.Tenant_Name || variables?.tenantName) {
        state.tenants = [variables.Tenant_Name || variables.tenantName];
      }
      if (variables?.Landlord_Name || variables?.landlordName) {
        state.landlords = [variables.Landlord_Name || variables.landlordName];
      }
      if (variables?.Property_Address || variables?.propertyAddress) {
        state.propertyAddress = variables.Property_Address || variables.propertyAddress;
      }
      if (variables?.propertyType) state.propertyType = variables.propertyType;
      if (variables?.bhkType) state.bhkType = variables.bhkType;
      if (variables?.furnishingDetails) {
        try {
          const parsed = typeof variables.furnishingDetails === 'string' ? JSON.parse(variables.furnishingDetails) : variables.furnishingDetails;
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) state.furnishingDetails = parsed;
        } catch { /* Legacy documents may contain no furnishing payload. */ }
      }
      if (variables?.Monthly_Rent || variables?.monthlyRent || variables?.rent) {
        state.rent = Number(variables.Monthly_Rent || variables.monthlyRent || variables.rent) || 45000;
      }
      if (variables?.Security_Deposit || variables?.securityDeposit || variables?.securityDepositAmount) {
        state.securityDepositAmount = Number(variables.Security_Deposit || variables.securityDeposit || variables.securityDepositAmount) || 270000;
      }
      return extractEditableHtml(compileHouseAgreement(state, language));
    }
    return extractEditableHtml(rawContent);
  }, []);

  const [contentHtml, setContentHtml] = useState<string>(() => resolveDocContent(doc?.content, doc?.variables, doc?.language as DocumentLanguage));
  const [showVersionModal, setShowVersionModal] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showAIDrawer, setShowAIDrawer] = useState(false);
  const [showCommentsDrawer, setShowCommentsDrawer] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [selectedText, setSelectedText] = useState('');
  const [commentInput, setCommentInput] = useState('');
  const [changeNoteInput, setChangeNoteInput] = useState('Updated legal clauses and terms.');
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyInput, setReplyInput] = useState('');

  // Active format state
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [isUnderline, setIsUnderline] = useState(false);
  const [isStrike, setIsStrike] = useState(false);
  const [currentFont, setCurrentFont] = useState('Times New Roman');
  const [currentFontSize, setCurrentFontSize] = useState('12pt');
  const [currentBlock, setCurrentBlock] = useState('P');
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showHighlightPicker, setShowHighlightPicker] = useState(false);

  // Word count stats
  const [stats, setStats] = useState({ words: 0, characters: 0 });

  // Zoom level: 75 | 100 | 125 | 150 | 175 | 200
  const [zoomLevel, setZoomLevel] = useState(100);

  // ── AI State (Module D: Review Engine + Module E: Rewrite Assistant) ─────────
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiReview, setAiReview] = useState<DocumentReviewResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiCategoryFilter, setAiCategoryFilter] = useState<FindingCategory | 'ALL'>('ALL');
  // Rewrite state
  const [floatingToolbarVisible, setFloatingToolbarVisible] = useState(false);
  const [floatingSelectionRect, setFloatingSelectionRect] = useState<DOMRect | null>(null);
  const [floatingSelectedText, setFloatingSelectedText] = useState('');
  const [savedRange, setSavedRange] = useState<Range | null>(null);
  const savedSelectionDocumentRef = useRef<Document | null>(null);
  const savedSelectionRootRef = useRef<HTMLElement | null>(null);
  const [isRewriteLoading, setIsRewriteLoading] = useState(false);
  const [rewriteResult, setRewriteResult] = useState<RewriteResult | null>(null);
  // Clause insertion state
  const [insertClauseData, setInsertClauseData] = useState<{ clauseHtml: string; findingTitle: string; findingDescription: string; locationMeta?: FindingLocation } | null>(null);

  const editorRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const isDark = theme === 'dark';

  // ── Phase 2: Authenticated Sealed PDF Blob URL ────────────────────────────────
  // Replaces the unauthenticated /exports static iframe src.
  // Fetches the sealed PDF via the authenticated API endpoint and creates a
  // temporary blob URL for the <iframe>. Revokes on cleanup to prevent memory leaks.
  const [sealedPdfBlobUrl, setSealedPdfBlobUrl] = useState<string | null>(null);
  const [sealedPdfLoading, setSealedPdfLoading] = useState(false);
  const [sealedPdfError, setSealedPdfError] = useState<string | null>(null);

  useEffect(() => {
    // PDF-template drafts may use the authenticated database asset endpoint;
    // legacy HTML documents continue to use their existing sealed flow.
    if (!doc?.id || !doc?.pdfExportUrl) {
      setSealedPdfBlobUrl(null);
      setSealedPdfError(null);
      return;
    }

    let objectUrl: string | null = null;
    let cancelled = false;

    const fetchSealedPdf = async () => {
      setSealedPdfLoading(true);
      setSealedPdfError(null);
      setSealedPdfBlobUrl(null);

      try {
        const token = getAccessToken();
        const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';
        const endpoint = doc.status === 'approved' || Boolean(doc.lockedAt)
          ? `/documents/${doc.id}/download-sealed?preview=true`
          : `/documents/${doc.id}/pdf`;
        const response = await fetch(`${apiBase}${endpoint}`, {
          method: 'GET',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          credentials: 'include'
        });

        if (!response.ok) {
          throw new Error(`Failed to load sealed PDF (${response.status})`);
        }

        const blob = await response.blob();
        if (!cancelled) {
          objectUrl = URL.createObjectURL(blob);
          setSealedPdfBlobUrl(objectUrl);
        } else {
          URL.revokeObjectURL(URL.createObjectURL(blob));
        }
      } catch (err: any) {
        if (!cancelled) {
          setSealedPdfError(err?.message || 'Unable to load sealed PDF.');
        }
      } finally {
        if (!cancelled) {
          setSealedPdfLoading(false);
        }
      }
    };

    fetchSealedPdf();

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  // Re-fetch when the persisted page setup changes. The PDF endpoint is the
  // canonical renderer for the Vault preview, so a saved Page Setup change
  // must invalidate the old blob even when pdfExportUrl is unchanged.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc?.id, doc?.pdfExportUrl, doc?.pageSetup]);


  // ── Custom Undo / Redo History Stack (past[], present, future[]) ──────────────
  const pastRef = useRef<string[]>([]);
  const futureRef = useRef<string[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const isHistoryOperation = useRef(false);
  const lastHtmlRef = useRef<string>('');
  const typingTimerRef = useRef<any>(null);

  const syncUndoRedoButtons = () => {
    setCanUndo(pastRef.current.length > 0);
    setCanRedo(futureRef.current.length > 0);
  };

  // Push snapshot to past stack, clearing future stack on user edits
  const pushSnapshot = useCallback((newHtml: string, isTyping = false) => {
    if (isHistoryOperation.current) {
      isHistoryOperation.current = false;
      return;
    }
    if (!newHtml) return;

    const currentPresent = lastHtmlRef.current;
    if (newHtml === currentPresent) return;

    if (isTyping) {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => {
        if (currentPresent && currentPresent !== newHtml) {
          pastRef.current.push(currentPresent);
          if (pastRef.current.length > 100) pastRef.current.shift();
          futureRef.current = [];
          lastHtmlRef.current = newHtml;
          syncUndoRedoButtons();
        }
      }, 700);
    } else {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      if (currentPresent) {
        pastRef.current.push(currentPresent);
        if (pastRef.current.length > 100) pastRef.current.shift();
      }
      futureRef.current = [];
      lastHtmlRef.current = newHtml;
      syncUndoRedoButtons();
    }
  }, []);

  const handleUndo = useCallback(() => {
    if (pastRef.current.length === 0) return;

    const currentPresent = editorRef.current?.innerHTML || contentHtml;
    const previousState = pastRef.current.pop()!;
    futureRef.current.push(currentPresent);

    isHistoryOperation.current = true;
    lastHtmlRef.current = previousState;
    setContentHtml(previousState);
    if (editorRef.current) {
      editorRef.current.innerHTML = previousState;
    }
    updateStats(previousState);
    syncUndoRedoButtons();
  }, [contentHtml]);

  const handleRedo = useCallback(() => {
    if (futureRef.current.length === 0) return;

    const currentPresent = editorRef.current?.innerHTML || contentHtml;
    const nextState = futureRef.current.pop()!;
    pastRef.current.push(currentPresent);

    isHistoryOperation.current = true;
    lastHtmlRef.current = nextState;
    setContentHtml(nextState);
    if (editorRef.current) {
      editorRef.current.innerHTML = nextState;
    }
    updateStats(nextState);
    syncUndoRedoButtons();
  }, [contentHtml]);

  // Keyboard shortcut listener for Ctrl+Z and Ctrl+Y / Ctrl+Shift+Z
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (e.shiftKey) {
          e.preventDefault();
          handleRedo();
        } else {
          e.preventDefault();
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };

    const node = editorRef.current;
    if (node) {
      node.addEventListener('keydown', handleKeyDown);
      return () => node.removeEventListener('keydown', handleKeyDown);
    }
  }, [handleUndo, handleRedo]);

  // ── Clause Renumbering Helper ──────────────────────────────────────────────
  const renumberClauses = useCallback((container: HTMLElement) => {
    const clauses = container.querySelectorAll('.clause');
    clauses.forEach((el, index) => {
      let cnumSpan = el.querySelector('.cnum');
      if (!cnumSpan) {
        cnumSpan = document.createElement('span');
        cnumSpan.className = 'cnum';
        el.insertBefore(cnumSpan, el.firstChild);
      }
      const expected = `${index + 1}.`;
      if (cnumSpan.textContent !== expected) {
        cnumSpan.textContent = expected;
      }
    });
  }, []);

  // Load document content on select / document change
  useEffect(() => {
    if (doc) {
      // Agreement of Sale is already a complete canonical HTML document. Do
      // not extract/sanitize it into the generic fragment editor: that would
      // discard the DOCX-derived <style>, page shell, and layout rules.
      if (isCanonicalGuidedDocument) {
        const canonicalHtml = canonicalAgreementContent;
        setContentHtml(canonicalHtml);
        lastHtmlRef.current = canonicalHtml;
        pastRef.current = [];
        futureRef.current = [];
        syncUndoRedoButtons();
        updateStats(canonicalHtml);
        return;
      }
      const resolved = resolveDocContent(doc.content, doc.variables);
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = sanitizeHtml(resolved);
      renumberClauses(tempDiv);
      const renumberedHtml = tempDiv.innerHTML;

      setContentHtml(renumberedHtml);
      lastHtmlRef.current = renumberedHtml;
      pastRef.current = [];
      futureRef.current = [];
      syncUndoRedoButtons();
      if (editorRef.current) {
        editorRef.current.innerHTML = renumberedHtml;
        updateStats(renumberedHtml);
      }
    }
  }, [doc?.id, doc?.content, doc?.variables, doc?.templateId, isCanonicalGuidedDocument, canonicalAgreementContent, resolveDocContent, renumberClauses]);

  useEffect(() => {
    setPageSetup(normalizePageSetup(doc?.pageSetup));
    if (isCanonicalGuidedDocument) {
      setCurrentFont(isWill ? 'Times New Roman' : isGiftDeed || isLeaseAgreement || isTrustDeed || isMortgageDeed ? 'Bookman Old Style' : 'Cambria');
      setCurrentFontSize(isMortgageDeed ? '11.5pt' : isWill || isGiftDeed || isLeaseAgreement || isTrustDeed ? '12pt' : '14pt');
    }
  }, [doc?.id, doc?.pageSetup, isCanonicalGuidedDocument, isGiftDeed, isLeaseAgreement, isTrustDeed, isWill, isMortgageDeed]);

  // Compute word and character count
  const updateStats = (html: string) => {
    const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const words = text ? text.split(/\s+/).length : 0;
    const characters = text.length;
    setStats({ words, characters });
  };

  // Selection change listener to update active toolbar states
  const handleSelection = () => {
    const targetDocument = isCanonicalGuidedDocument
      ? agreementOfSaleIframeRef.current?.contentDocument
      : document;
    const targetRoot = isCanonicalGuidedDocument ? targetDocument?.body : editorRef.current;
    const selection = targetDocument?.getSelection();
    if (selection && selection.toString().trim()) {
      setSelectedText(selection.toString().trim());
    }

    try {
      setIsBold(Boolean(targetDocument?.queryCommandState('bold')));
      setIsItalic(Boolean(targetDocument?.queryCommandState('italic')));
      setIsUnderline(Boolean(targetDocument?.queryCommandState('underline')));
      setIsStrike(Boolean(targetDocument?.queryCommandState('strikeThrough')));
    } catch (err) {
      console.warn('Failed to query document command states:', err);
    }
  };

  // Execute rich text command on the contentEditable surface
  const exec = (command: string, value: string | undefined = undefined) => {
    const targetDocument = isCanonicalGuidedDocument
      ? agreementOfSaleIframeRef.current?.contentDocument
      : document;
    const targetEditor = isCanonicalGuidedDocument ? targetDocument?.body : editorRef.current;
    if (!targetDocument || !targetEditor) return;
    targetEditor.focus();

    if (command === 'undo') {
      handleUndo();
      return;
    }
    if (command === 'redo') {
      handleRedo();
      return;
    }

    // Record state snapshot before applying formatting action
    pushSnapshot(isCanonicalGuidedDocument ? targetDocument.documentElement.outerHTML : targetEditor.innerHTML, false);
    targetDocument.execCommand(command, false, value);
    handleEditorInput(false);
    handleSelection();
  };

  const handleEditorInput = (isTyping = true) => {
    if (isCanonicalGuidedDocument) {
      const frameDocument = agreementOfSaleIframeRef.current?.contentDocument;
      if (!frameDocument?.body) return;
      const newHtml = frameDocument.documentElement.outerHTML;
      setContentHtml(newHtml);
      updateStats(newHtml);
      pushSnapshot(newHtml, isTyping);
      return;
    }
    if (editorRef.current) {
      renumberClauses(editorRef.current);
      const newHtml = editorRef.current.innerHTML;
      setContentHtml(newHtml);
      updateStats(newHtml);
      pushSnapshot(newHtml, isTyping);
    }
  };

  const handleConfirmSave = async (): Promise<boolean> => {
    if (!doc) return false;
    if (isApproved) {
      showToast('This document is approved and locked. Modifications are not allowed.', 'warning');
      return false;
    }
    const finalHtml = isCanonicalGuidedDocument
      ? agreementOfSaleIframeRef.current?.contentDocument?.documentElement?.outerHTML || doc.content || contentHtml
      : editorRef.current?.innerHTML || contentHtml;
    const saved = await saveDocumentDraft(doc.id, finalHtml, doc.variables || {}, changeNoteInput, pageSetup);
    if (saved) setShowSaveModal(false);
    return saved;
  };

  const handleAddComment = () => {
    if (!commentInput.trim() || !doc) return;
    addInlineComment(doc.id, selectedText || 'Selected clause', commentInput);
    setCommentInput('');
    setSelectedText('');
    setShowCommentsDrawer(true);
  };

  const [downloadFormat, setDownloadFormat] = useState<'PDF' | 'Word' | null>(null);
  const downloadInProgress = useRef(false);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const downloadMenuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!downloadMenuOpen) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!downloadMenuRef.current?.contains(event.target as Node)) setDownloadMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDownloadMenuOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [downloadMenuOpen]);

  const handleWordDownload = async () => {
    if (!canDownload || !doc?.id || downloadInProgress.current) return;
    downloadInProgress.current = true;
    setDownloadFormat('Word');
    try {
      const blob = await api.getBlob(`/documents/${doc.id}/docx`);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a'); anchor.href = url;
      anchor.download = `${doc.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.docx`;
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error: any) { showToast(error?.message || 'Unable to download Word document.', 'error'); }
    finally { downloadInProgress.current = false; setDownloadFormat(null); }
  };

  const handlePrint = async () => {
    if (!canDownload) {
      showToast('Agreement download is disabled for your account.', 'warning');
      return;
    }
    if (!doc?.id || downloadInProgress.current) return;
    downloadInProgress.current = true;
    setDownloadFormat('PDF');

    try {
      const token = getAccessToken();
      const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';
      const endpoint = doc.status === 'approved' || Boolean(doc.lockedAt)
        ? `/documents/${doc.id}/download-sealed?preview=true`
        : `/documents/${doc.id}/pdf?download=true`;
      const response = await fetch(`${apiBase}${endpoint}`, {
        method: 'GET',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (!response.ok) throw new Error(`PDF download failed (${response.status})`);

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = `${doc.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error: any) {
      console.error('PDF download error:', error);
      showToast(error?.message || 'Unable to download the PDF.', 'error');
    } finally {
      downloadInProgress.current = false;
      setDownloadFormat(null);
    }
  };

  // ── Module D: Real AI Review ─────────────────────────────────────────────────
  const handleRunAiAnalysis = async () => {
    if (!doc) return;
    setIsAiLoading(true);
    setAiError(null);
    setAiReview(null);

    try {
      const versionId = doc.versions?.[0]?.id || 'latest';
      const result = await aiService.reviewDocument(doc.id, versionId);
      setAiReview(result);
      setAiCategoryFilter('ALL');
    } catch (err: any) {
      setAiError(err.message || 'AI analysis failed. Please try again.');
    } finally {
      setIsAiLoading(false);
    }
  };

  // ── Module D: Insert Clause ─────────────────────────────────────────────────
  const sanitizeClauseHtml = (rawHtml: string) => {
    return rawHtml
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/on\w+="[^"]*"/gi, '')
      .replace(/on\w+='[^']*'/gi, '');
  };

  // ── Module D: Apply Grammar Correction ─────────────────────────────────────
  const handleApplyGrammarCorrection = (finding: AIFinding) => {
    if (!editorRef.current || !finding.incorrectText || !finding.correctedText) return;
    const editor = editorRef.current;

    // 1. Identify the target clause/location if possible
    let targetEl: HTMLElement | null = null;

    let clauseNum: string | null = null;
    if (finding.locationMeta?.clauseNumber) {
      clauseNum = finding.locationMeta.clauseNumber;
    } else if (finding.location) {
      const match = finding.location.match(/(?:Clause|Sec(?:tion)?)\s*(\d+)/i);
      if (match) {
        clauseNum = match[1];
      } else {
        const numOnly = finding.location.trim().replace(/\.$/, '');
        if (/^\d+$/.test(numOnly)) {
          clauseNum = numOnly;
        }
      }
    }

    if (clauseNum) {
      const clauses = Array.from(editor.querySelectorAll('.clause')) as HTMLElement[];
      for (const cl of clauses) {
        const cnumSpan = cl.querySelector('.cnum');
        if (cnumSpan && cnumSpan.textContent?.trim().replace(/\.$/, '') === clauseNum) {
          targetEl = cl;
          break;
        }
      }
    }

    const currentHtml = editor.innerHTML;

    if (targetEl) {
      const bodyEl = targetEl.querySelector('.cbody') as HTMLElement || targetEl;
      const bodyHtml = bodyEl.innerHTML;

      if (!bodyHtml.includes(finding.incorrectText)) {
        showToast('Document content has changed. This AI review finding is stale. Please re-run the review.', 'error');
        return;
      }

      // Check if it appears multiple times inside the same clause
      const regex = new RegExp(finding.incorrectText.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&'), 'g');
      const matches = bodyHtml.match(regex);
      if (matches && matches.length > 1) {
        showToast('Multiple matching text patterns found in clause. Cannot apply correction safely.', 'error');
        return;
      }

      pushSnapshot(currentHtml, false);
      bodyEl.innerHTML = bodyHtml.replace(finding.incorrectText, finding.correctedText);
    } else {
      // Look at the entire document but restrict if there are multiple occurrences
      const regex = new RegExp(finding.incorrectText.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&'), 'g');
      const matches = currentHtml.match(regex);

      if (!matches || matches.length === 0) {
        showToast('Document content has changed. This AI review finding is stale. Please re-run the review.', 'error');
        return;
      }

      if (matches.length > 1) {
        showToast('Multiple occurrences of the text found. Cannot determine the correct location safely.', 'error');
        return;
      }

      pushSnapshot(currentHtml, false);
      editor.innerHTML = currentHtml.replace(finding.incorrectText, finding.correctedText);
    }

    handleEditorInput(false);

    if (doc) {
      if (isApproved) {
        showToast('This document is approved and locked. Grammar corrections cannot be saved.', 'warning');
        return;
      }
      const updatedHtml = editor.innerHTML;
      saveDocumentDraft(doc.id, updatedHtml, doc.variables || {}, `Grammar correction applied: ${finding.incorrectText} -> ${finding.correctedText}`);
    }
  };

  const handleInsertClause = (clauseHtml: string, locationMeta?: FindingLocation, findingTitle?: string) => {
    if (!editorRef.current) return;
    const cleanHtml = sanitizeClauseHtml(clauseHtml);
    editorRef.current.focus();

    pushSnapshot(editorRef.current.innerHTML, false);

    const titleLower = (findingTitle || '').toLowerCase();
    const anchorKeyword = locationMeta?.insertionAnchor || locationMeta?.section || '';
    const anchorLower = anchorKeyword.toLowerCase();

    const editor = editorRef.current;
    let targetNode: HTMLElement | null = null;

    // Search all block elements (<p>, <div>, <li>, <h2>, <h3>, blockquote) inside editor
    const blockElements = Array.from(editor.querySelectorAll('p, div, li, h2, h3, blockquote')) as HTMLElement[];

    if (anchorLower) {
      for (const el of blockElements) {
        if (el.innerText.toLowerCase().includes(anchorLower)) {
          targetNode = el;
          break;
        }
      }
    }

    // Target Node Fallbacks based on title keywords
    if (!targetNode && (titleLower.includes('execution') || titleLower.includes('signature') || titleLower.includes('witness'))) {
      for (const el of blockElements) {
        if (el.innerText.toLowerCase().includes('in witness whereof') || el.innerText.toLowerCase().includes('signed by')) {
          targetNode = el;
          break;
        }
      }
      if (!targetNode && blockElements.length > 0) {
        targetNode = blockElements[blockElements.length - 1]; // End of document for execution block
      }
    } else if (!targetNode && (titleLower.includes('notice') || titleLower.includes('address'))) {
      for (const el of blockElements) {
        if (el.innerText.toLowerCase().includes('address for notice') || el.innerText.toLowerCase().includes('29.')) {
          targetNode = el;
          break;
        }
      }
    } else if (!targetNode && titleLower.includes('termination')) {
      for (const el of blockElements) {
        if (el.innerText.toLowerCase().includes('termination') || el.innerText.toLowerCase().includes('7.')) {
          targetNode = el;
          break;
        }
      }
    } else if (!targetNode && (titleLower.includes('dispute') || titleLower.includes('governing law') || titleLower.includes('jurisdiction'))) {
      for (const el of blockElements) {
        if (el.innerText.toLowerCase().includes('governing law') || el.innerText.toLowerCase().includes('28.')) {
          targetNode = el;
          break;
        }
      }
    }

    // Perform targeted insertion relative to targetNode
    if (targetNode && targetNode.parentNode) {
      const wrapper = document.createElement('div');
      wrapper.innerHTML = cleanHtml.startsWith('<') ? cleanHtml : `<p class="legal-paragraph">${cleanHtml}</p>`;

      let currentAnchor = targetNode;
      const children = Array.from(wrapper.childNodes);
      children.forEach((childNode) => {
        if (childNode.nodeType === Node.ELEMENT_NODE) {
          const el = childNode as HTMLElement;
          const tagName = el.tagName.toUpperCase();
          if (['H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(tagName) || el.classList.contains('section-heading')) {
            const headingPara = document.createElement('p');
            headingPara.className = 'section-heading';
            headingPara.innerHTML = el.innerHTML;
            if (targetNode!.getAttribute('style')) {
              headingPara.setAttribute('style', targetNode!.getAttribute('style') || '');
            }
            targetNode!.parentNode!.insertBefore(headingPara, currentAnchor.nextSibling);
            currentAnchor = headingPara;
          } else {
            const clauseDiv = document.createElement('div');
            clauseDiv.className = 'clause';
            if (targetNode!.getAttribute('style')) {
              clauseDiv.setAttribute('style', targetNode!.getAttribute('style') || '');
            }
            const cnumSpan = document.createElement('span');
            cnumSpan.className = 'cnum';
            cnumSpan.textContent = '';
            clauseDiv.appendChild(cnumSpan);

            const cbodySpan = document.createElement('span');
            cbodySpan.className = 'cbody';
            cbodySpan.innerHTML = el.innerHTML;
            clauseDiv.appendChild(cbodySpan);

            targetNode!.parentNode!.insertBefore(clauseDiv, currentAnchor.nextSibling);
            currentAnchor = clauseDiv;
          }
        } else if (childNode.nodeType === Node.TEXT_NODE && childNode.textContent?.trim()) {
          const clauseDiv = document.createElement('div');
          clauseDiv.className = 'clause';
          if (targetNode!.getAttribute('style')) {
            clauseDiv.setAttribute('style', targetNode!.getAttribute('style') || '');
          }
          const cnumSpan = document.createElement('span');
          cnumSpan.className = 'cnum';
          cnumSpan.textContent = '';
          clauseDiv.appendChild(cnumSpan);

          const cbodySpan = document.createElement('span');
          cbodySpan.className = 'cbody';
          cbodySpan.textContent = childNode.textContent.trim();
          clauseDiv.appendChild(cbodySpan);

          targetNode!.parentNode!.insertBefore(clauseDiv, currentAnchor.nextSibling);
          currentAnchor = clauseDiv;
        }
      });

      // Scroll target element into view smoothly
      currentAnchor.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      // If target node could not be matched with high confidence, ask user confirmation
      const confirmInsertAtEnd = window.confirm(
        `Suggested insertion location for "${findingTitle || 'clause'}" could not be determined confidently.\n\nWould you like to insert it at the end of the document?`
      );
      if (confirmInsertAtEnd) {
        const wrapper = document.createElement('div');
        wrapper.innerHTML = cleanHtml;
        const children = Array.from(wrapper.childNodes);
        children.forEach((childNode) => {
          if (childNode.nodeType === Node.ELEMENT_NODE) {
            const el = childNode as HTMLElement;
            const tagName = el.tagName.toUpperCase();
            if (['H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(tagName) || el.classList.contains('section-heading')) {
              const headingPara = document.createElement('p');
              headingPara.className = 'section-heading';
              headingPara.innerHTML = el.innerHTML;
              editor.appendChild(headingPara);
            } else {
              const clauseDiv = document.createElement('div');
              clauseDiv.className = 'clause';
              const cnumSpan = document.createElement('span');
              cnumSpan.className = 'cnum';
              cnumSpan.textContent = '';
              clauseDiv.appendChild(cnumSpan);

              const cbodySpan = document.createElement('span');
              cbodySpan.className = 'cbody';
              cbodySpan.innerHTML = el.innerHTML;
              clauseDiv.appendChild(cbodySpan);
              editor.appendChild(clauseDiv);
            }
          } else if (childNode.nodeType === Node.TEXT_NODE && childNode.textContent?.trim()) {
            const clauseDiv = document.createElement('div');
            clauseDiv.className = 'clause';
            const cnumSpan = document.createElement('span');
            cnumSpan.className = 'cnum';
            cnumSpan.textContent = '';
            clauseDiv.appendChild(cnumSpan);

            const cbodySpan = document.createElement('span');
            cbodySpan.className = 'cbody';
            cbodySpan.textContent = childNode.textContent.trim();
            clauseDiv.appendChild(cbodySpan);
            editor.appendChild(clauseDiv);
          }
        });
      } else {
        setInsertClauseData(null);
        return;
      }
    }

    handleEditorInput(false);
    if (doc) {
      if (isApproved) {
        showToast('This document is approved and locked. Clause insertions cannot be saved.', 'warning');
        setInsertClauseData(null);
        return;
      }
      saveDocumentDraft(doc.id, editorRef.current.innerHTML || contentHtml, doc.variables || {}, `AI recommended clause inserted: ${findingTitle || 'clause'}`);
    }
    setInsertClauseData(null);
  };

  // ── Module E: Floating Toolbar & Rewrite ──────────────────────────────────────
  // Canonical guided documents are editable inside an iframe. Selection events
  // and ranges belong to that iframe's document, not the parent window.
  const handleSelectionChange = useCallback((selectionDocument: Document, selectionRoot: HTMLElement, frame?: HTMLIFrameElement) => {
      const sel = selectionDocument.getSelection();
      if (!sel || sel.isCollapsed || !sel.toString().trim()) {
        setFloatingToolbarVisible(false);
        return;
      }

      // Only show if selection is inside the editor and document is not locked
      if (!selectionRoot) return;
      if (isApproved) return; // Suppress rewrite toolbar on approved/locked documents
      const range = sel.getRangeAt(0);
      if (!selectionRoot.contains(range.commonAncestorContainer)) return;

      const text = sel.toString().trim();
      if (text.length < 2) return;

      const selectionBounds = range.getBoundingClientRect();
      const frameBounds = frame?.getBoundingClientRect();
      const rect = frameBounds
        ? new DOMRect(
          frameBounds.left + selectionBounds.left,
          frameBounds.top + selectionBounds.top,
          selectionBounds.width,
          selectionBounds.height,
        )
        : selectionBounds;
      setFloatingSelectedText(text);
      setFloatingSelectionRect(rect);
      setFloatingToolbarVisible(true);

      // Save range so we can restore it before executing rewrite replacement
      setSavedRange(range.cloneRange());
      savedSelectionDocumentRef.current = selectionDocument;
      savedSelectionRootRef.current = selectionRoot;
  }, [isApproved]);

  useEffect(() => {
    const handleParentSelectionChange = () => {
      if (!isCanonicalGuidedDocument && editorRef.current) {
        handleSelectionChange(document, editorRef.current);
      }
    };

    const handleScrollOrResize = () => {
      const selectionDocument = savedSelectionDocumentRef.current || document;
      const sel = selectionDocument.getSelection();
      if (sel && !sel.isCollapsed && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        const selectionRoot = savedSelectionRootRef.current || editorRef.current;
        if (selectionRoot && selectionRoot.contains(range.commonAncestorContainer)) {
          setFloatingSelectionRect(range.getBoundingClientRect());
        }
      }
    };

    document.addEventListener('selectionchange', handleParentSelectionChange);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      document.removeEventListener('selectionchange', handleParentSelectionChange);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [handleSelectionChange, isCanonicalGuidedDocument]);

  const handleRewriteAction = async (action: RewriteAction) => {
    if (!doc || !floatingSelectedText) return;
    setFloatingToolbarVisible(false);
    setIsRewriteLoading(true);

    try {
      const versionId = doc.versions?.[0]?.id || 'latest';

      // Grab ±200 chars of context around the selection from the editor
      const activeRoot = savedSelectionRootRef.current || (isCanonicalGuidedDocument
        ? agreementOfSaleIframeRef.current?.contentDocument?.body
        : editorRef.current);
      const fullText = activeRoot?.innerText || '';
      const idx = fullText.indexOf(floatingSelectedText);
      const context = idx >= 0
        ? fullText.slice(Math.max(0, idx - 200), idx + floatingSelectedText.length + 200)
        : undefined;

      const result = await aiService.rewriteText(doc.id, versionId, floatingSelectedText, action, context);
      setRewriteResult(result);
    } catch (err: any) {
      alert('AI rewrite failed: ' + (err.message || 'Unknown error'));
    } finally {
      setIsRewriteLoading(false);
    }
  };

  const applyRewrite = (text: string, mode: 'replace' | 'insertBelow') => {
    const targetDocument = savedSelectionDocumentRef.current || (isCanonicalGuidedDocument
      ? agreementOfSaleIframeRef.current?.contentDocument
      : document);
    const targetRoot = savedSelectionRootRef.current || (isCanonicalGuidedDocument
      ? targetDocument?.body
      : editorRef.current);
    if (!targetDocument || !targetRoot) return;
    targetRoot.focus();

    // Push snapshot to history stack before applying AI rewrite
    pushSnapshot(isCanonicalGuidedDocument ? targetDocument.documentElement.outerHTML : targetRoot.innerHTML, false);

    // Clean and normalize text to single line spaces (preventing multi-div paragraph destruction)
    const cleanText = text
      .trim()
      .replace(/^["']|["']$/g, '')
      .replace(/\r\n/g, '\n')
      .replace(/\n+/g, ' ')
      .replace(/ +/g, ' ');

    if (savedRange && mode === 'replace') {
      const sel = targetDocument.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(savedRange);
      }

      // Perform direct format-preserving DOM node replacement inside savedRange
      if (targetRoot.contains(savedRange.commonAncestorContainer) || targetRoot === savedRange.commonAncestorContainer) {
        const textNode = targetDocument.createTextNode(cleanText);
        savedRange.deleteContents();
        savedRange.insertNode(textNode);

        // Position cursor after inserted text node
        savedRange.setStartAfter(textNode);
        savedRange.setEndAfter(textNode);

        const parent = textNode.parentNode;
        if (parent) {
          parent.normalize();
        }
      } else {
        // Fallback: search and replace exact selected text in innerHTML
        const currentHtml = targetRoot.innerHTML;
        if (floatingSelectedText && currentHtml.includes(floatingSelectedText)) {
          targetRoot.innerHTML = currentHtml.replace(floatingSelectedText, cleanText);
        }
      }
    } else if (savedRange && mode === 'insertBelow') {
      // Find nearest block parent (P, DIV, LI, H1, H2, H3, BLOCKQUOTE) to inherit exact formatting
      let blockParent: HTMLElement | null = null;
      let curr: Node | null = savedRange.endContainer;
      while (curr && curr !== targetRoot) {
        if (curr.nodeType === Node.ELEMENT_NODE && ['P', 'DIV', 'LI', 'H1', 'H2', 'H3', 'BLOCKQUOTE'].includes((curr as HTMLElement).tagName)) {
          blockParent = curr as HTMLElement;
          break;
        }
        curr = curr.parentNode;
      }

      const newPara = targetDocument.createElement('p');
      if (blockParent && blockParent.getAttribute('style')) {
        newPara.setAttribute('style', blockParent.getAttribute('style') || '');
      }
      if (blockParent && blockParent.className) {
        newPara.className = blockParent.className;
      }
      newPara.textContent = cleanText;

      if (blockParent && blockParent.parentNode) {
        blockParent.parentNode.insertBefore(newPara, blockParent.nextSibling);
      } else {
        savedRange.collapse(false);
        savedRange.insertNode(newPara);
      }
    }

    handleEditorInput(false);
    setRewriteResult(null);
    setSavedRange(null);
    savedSelectionDocumentRef.current = null;
    savedSelectionRootRef.current = null;
    setFloatingSelectedText('');

    // Save version and log acceptance
    if (doc) {
      if (isApproved) {
        showToast('This document is approved and locked. The AI rewrite cannot be saved.', 'warning');
        return;
      }
      const rewrittenHtml = isCanonicalGuidedDocument
        ? targetDocument.documentElement.outerHTML
        : targetRoot.innerHTML;
      saveDocumentDraft(doc.id, rewrittenHtml || contentHtml, doc.variables || {}, `AI rewrite applied: ${rewriteResult?.action}`);
      aiService.logRewriteAccepted(doc.id, rewriteResult!.action, doc.title).catch(() => {});
    }
  };

  // ── Module D: Locate / Highlight Finding in Editor ──────────────────────────
  const handleHighlightFinding = (finding: AIFinding) => {
    if (!editorRef.current) return;
    const targetText = finding.textExcerpt || finding.location || finding.title;
    if (!targetText) return;

    const editor = editorRef.current;
    const textNodes: Node[] = [];
    const walk = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT, null);
    let n: Node | null;
    while ((n = walk.nextNode())) {
      textNodes.push(n);
    }

    const searchStr = targetText.trim().toLowerCase();
    const matchSnippet = searchStr.length > 20 ? searchStr.slice(0, 20) : searchStr;

    for (const node of textNodes) {
      const nodeText = (node.textContent || '').toLowerCase();
      const idx = nodeText.indexOf(matchSnippet);
      if (idx !== -1 && node.parentElement) {
        node.parentElement.scrollIntoView({ behavior: 'smooth', block: 'center' });

        const range = document.createRange();
        const sel = window.getSelection();
        try {
          range.setStart(node, idx);
          range.setEnd(node, Math.min(nodeText.length, idx + matchSnippet.length));
          if (sel) {
            sel.removeAllRanges();
            sel.addRange(range);
          }
        } catch (err) {
          console.warn('Failed to select text node range for highlighting:', err);
        }

        const parentEl = node.parentElement;
        const originalBg = parentEl.style.backgroundColor;
        parentEl.style.transition = 'background-color 0.3s ease';
        parentEl.style.backgroundColor = 'rgba(251, 191, 36, 0.4)';
        setTimeout(() => {
          parentEl.style.backgroundColor = originalBg;
        }, 2000);
        return;
      }
    }
  };

  const insertTable = (rows = 2, cols = 2) => {
    let html = '<table style="width:100%; border-collapse:collapse; margin:12pt 0;"><tbody>';
    for (let r = 0; r < rows; r++) {
      html += '<tr>';
      for (let c = 0; c < cols; c++) {
        html += '<td style="border:1px solid #94a3b8; padding:6pt 10pt; min-width:80px;">&nbsp;</td>';
      }
      html += '</tr>';
    }
    html += '</tbody></table><p>&nbsp;</p>';
    exec('insertHTML', html);
  };

  const insertDate = () => {
    const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    exec('insertHTML', `<strong>${today}</strong>`);
  };

  // Keyboard shortcut listener (Ctrl+S, Ctrl+B, etc.)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setShowSaveModal(true);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        handlePrint();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (!doc) {
    return <div className="p-12 text-center text-slate-500 font-light">No document selected.</div>;
  }

  const textColors = [
    { label: 'Black', value: '#000000', color: '#000000' },
    { label: 'Navy', value: '#1e3a8a', color: '#1e3a8a' },
    { label: 'Dark Slate', value: '#334155', color: '#334155' },
    { label: 'Crimson', value: '#991b1b', color: '#991b1b' },
    { label: 'Forest Green', value: '#166534', color: '#166534' },
    { label: 'Purple', value: '#581c87', color: '#581c87' },
  ];

  const highlightColors = [
    { label: 'Yellow', value: '#fef08a', color: '#fef08a' },
    { label: 'Peach', value: '#fed7aa', color: '#fed7aa' },
    { label: 'Mint', value: '#bbf7d0', color: '#bbf7d0' },
    { label: 'Sky Blue', value: '#bfdbfe', color: '#bfdbfe' },
    { label: 'Soft Rose', value: '#fecdd3', color: '#fecdd3' },
    { label: 'None', value: 'transparent', color: '#ffffff' },
  ];

  return (
    <div className={`flex flex-col flex-1 h-full overflow-hidden transition-colors ${
      isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
    }`}>
      {/* Top Document Action Bar */}
      <div className={`border-b px-6 py-2.5 flex items-center justify-between z-20 shrink-0 ${
        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-xl bg-ink-black text-paper-white dark:bg-paper-white dark:text-ink-black">
            <Edit3 className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center space-x-2 flex-wrap gap-y-1">
              <h1 className="text-xs font-bold text-ink-black dark:text-white leading-none">{doc.title}</h1>
              {doc.status === 'under_review' && doc.currentVersion > 1 ? (
                <span className="px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300 dark:border-amber-800 rounded-full">
                  Updated {doc.currentVersion - 1}
                </span>
              ) : (
                <>
                  <span className="px-1.5 py-0.5 text-[9px] font-mono bg-mist-gray dark:bg-slate-800 text-slate-500 rounded">
                    v{doc.currentVersion}
                  </span>
                  <span className="px-2 py-0.5 text-[9px] font-bold rounded-full uppercase tracking-wider bg-blush-peach text-sienna-brown dark:bg-sienna-brown dark:text-blush-peach">
                    {doc.status ? doc.status.replace('_', ' ') : 'draft'}
                  </span>
                </>
              )}
            </div>
            <p className="text-[10px] text-slate-400 mt-1 font-light">
              Client: <span className="font-normal text-slate-600 dark:text-slate-300">{clients.find(c => c.id === doc.clientId)?.name || 'Unknown'}</span> • Associate: {doc.authorName || 'Associate'} • {stats.words} words
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => setShowVersionModal(true)}
            className="btn-ghost py-1.5 px-3 rounded-full text-[11px] flex items-center space-x-1.5 cursor-pointer"
            title="View revision versions and compare diffs"
          >
            <History className="w-3.5 h-3.5 text-slate-400" />
            <span>Versions ({doc.versions ? doc.versions.length : 0})</span>
          </button>

          <button
            onClick={() => setShowAIDrawer(!showAIDrawer)}
            className={`btn-ghost py-1.5 px-3 rounded-full text-[11px] flex items-center space-x-1.5 cursor-pointer ${
              showAIDrawer ? 'bg-blush-peach dark:bg-sienna-brown border-transparent text-sienna-brown dark:text-blush-peach font-semibold' : ''
            }`}
            title="AI Legal Drafting Assistant"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>AI Copilot</span>
          </button>

          <button
            onClick={() => setShowCommentsDrawer(!showCommentsDrawer)}
            className={`btn-ghost py-1.5 px-3 rounded-full text-[11px] flex items-center space-x-1.5 cursor-pointer ${
              showCommentsDrawer ? 'bg-blush-peach dark:bg-sienna-brown border-transparent text-sienna-brown dark:text-blush-peach font-semibold' : ''
            }`}
            title="View & add clause comments"
          >
            <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
            <span>Comments ({doc.comments ? doc.comments.filter(c => !c.resolved).length : 0})</span>
          </button>

          <div className="relative" ref={downloadMenuRef}>
            <button
              type="button"
              onClick={() => setDownloadMenuOpen(open => !open)}
              disabled={!canDownload || downloadFormat !== null}
              aria-busy={downloadFormat !== null}
              aria-haspopup="menu"
              aria-expanded={downloadMenuOpen}
              aria-label={downloadFormat ? `Preparing ${downloadFormat} download` : 'Download agreement'}
              className="btn-ghost py-1.5 px-3 rounded-full text-[11px] flex items-center space-x-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={canDownload ? 'Download agreement as PDF or Word' : 'Agreement download disabled by Partner'}
            >
              {downloadFormat ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Printer className="w-3.5 h-3.5" />}
              <span>{downloadFormat ? `Preparing ${downloadFormat}…` : 'Download'}</span>
              {!downloadFormat && <ChevronDown className={`w-3 h-3 transition-transform ${downloadMenuOpen ? 'rotate-180' : ''}`} />}
            </button>
            <span role="status" className="sr-only">
              {downloadFormat ? `Preparing your ${downloadFormat} download. Please wait.` : ''}
            </span>
            {downloadMenuOpen && (
              <div role="menu" aria-label="Agreement download formats" className="absolute right-0 top-full z-50 mt-2 min-w-44 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                <button
                  type="button"
                  role="menuitem"
                  disabled={downloadFormat !== null}
                  onClick={() => { setDownloadMenuOpen(false); void handlePrint(); }}
                  className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-100 focus:bg-slate-100 focus:outline-none dark:text-slate-200 dark:hover:bg-slate-800 dark:focus:bg-slate-800"
                >
                  PDF (.pdf)
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={downloadFormat !== null}
                  onClick={() => { setDownloadMenuOpen(false); void handleWordDownload(); }}
                  className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-100 focus:bg-slate-100 focus:outline-none disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus:bg-slate-800"
                  title="Download an editable Word document."
                >
                  Word (.docx)
                </button>
              </div>
            )}
          </div>
          {!isApproved && !isLockedForReview && (
            <button
              onClick={() => setShowSaveModal(true)}
              className="btn-filled py-1.5 px-4 rounded-full text-[11px] flex items-center space-x-1.5 cursor-pointer shadow-xs"
              title="Save Draft (Ctrl+S)"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Draft</span>
            </button>
          )}

          {isApproved ? (
            isBoss ? (
              <div className="flex items-center space-x-2">
                {!isDelivered ? (
                  <button
                    onClick={() => markDocumentDelivered(doc.id)}
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] rounded-full flex items-center space-x-1 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Deliver</span>
                  </button>
                ) : (
                  <div className="px-4 py-1.5 bg-mist-gray dark:bg-slate-900 text-slate-500 dark:text-slate-400 font-semibold text-[11px] rounded-full border border-slate-200 dark:border-slate-800 flex items-center space-x-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Delivered</span>
                  </div>
                )}
                
                <button
                  onClick={() => renewDocument(doc.id)}
                  className="px-4 py-1.5 bg-blush-peach text-sienna-brown dark:bg-sienna-brown dark:text-blush-peach border border-sienna-brown/10 rounded-full text-[11px] font-semibold transition-transform active:scale-95 flex items-center space-x-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Renew</span>
                </button>
              </div>
            ) : (
              <div className="px-4 py-1.5 bg-emerald-600/10 text-emerald-600 dark:text-emerald-400 font-semibold text-[11px] rounded-full border border-emerald-500/20 flex items-center space-x-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Sealed & Final</span>
              </div>
            )
          ) : !isBoss ? (
            doc.status === 'under_review' ? (
              !isEditingUnderReview ? (
                <button
                  onClick={() => {
                    setIsEditingUnderReview(true);
                    showToast(`Edit mode enabled. Changes made will prepare updated version (v${doc.currentVersion + 1}) for resubmission.`, 'info');
                  }}
                  className="btn-filled py-1.5 px-4 rounded-full text-[11px] flex items-center space-x-1.5 cursor-pointer bg-blue-600 hover:bg-blue-700 text-white shadow-xs"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Continue Editing / Edit & Resubmit</span>
                </button>
              ) : (
                <div className="flex items-center space-x-2">
                  <button
                    onClick={async () => {
                      setIsResubmitting(true);
                      try {
                        const saved = await handleConfirmSave();
                        if (!saved) return;
                        const submitted = await submitDocumentForReview(doc.id);
                        if (submitted) setIsEditingUnderReview(false);
                      } catch (err: any) {
                        showToast(err.message || 'Resubmission failed.', 'error');
                      } finally {
                        setIsResubmitting(false);
                      }
                    }}
                    disabled={isResubmitting}
                    className="btn-filled py-1.5 px-4 rounded-full text-[11px] flex items-center space-x-1.5 cursor-pointer bg-purple-600 hover:bg-purple-700 text-white shadow-xs disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isResubmitting ? 'Resubmitting...' : `Resubmit for Review (v${doc.currentVersion + 1})`}</span>
                  </button>
                </div>
              )
            ) : (
              <button
                onClick={() => submitDocumentForReview(doc.id)}
                className="btn-filled py-1.5 px-4 rounded-full text-[11px] flex items-center space-x-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{doc.currentVersion > 1 ? 'Resubmit to Partner' : 'Submit to Partner'}</span>
              </button>
            )
          ) : (
            <>
              {/* Send to Client for Review button */}
              {linkedTask && linkedTask.status !== 'completed' && !isApproved && (
                <button
                  onClick={async () => {
                    if (linkedTask && doc) {
                      setIsSendingClient(true);
                      try {
                        await sendAgreementToClient(linkedTask.id, doc.id);
                      } catch {
                        // Handled in context
                      } finally {
                        setIsSendingClient(false);
                      }
                    }
                  }}
                  disabled={isSendingClient}
                  className="px-3.5 py-1.5 rounded-full text-[11px] font-semibold flex items-center space-x-1.5 cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs disabled:opacity-50 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSendingClient ? 'Sending...' : 'Send to Client for Review'}</span>
                </button>
              )}

              {doc.status === 'under_review' && canPartnerSignOff && (
                <button
                  onClick={() => setShowReviewModal(true)}
                  className="btn-filled py-1.5 px-4 rounded-full text-[11px] flex items-center space-x-1.5 cursor-pointer bg-sienna-brown text-blush-peach dark:bg-blush-peach dark:text-sienna-brown border-0 hover:opacity-95 shadow-xs"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{doc.currentVersion > 1 ? `Sign-off Action (Updated ${doc.currentVersion - 1})` : 'Sign-off Action'}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Informational Banners for Edit Mode & Partner Resubmission Alert */}
      {isEditingUnderReview && !isBoss && (
        <div className="px-6 py-2 bg-blue-50 dark:bg-blue-950/60 border-b border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200 text-xs flex items-center justify-between no-print">
          <div className="flex items-center space-x-2">
            <Edit3 className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              <strong>Edit & Resubmit Mode Active:</strong> You are preparing <strong>Updated {doc.currentVersion}</strong>. Save your changes and click <strong>Resubmit for Review</strong> to dispatch the new draft to the Partner. The previous review version remains preserved in Version History.
            </span>
          </div>
          <button
            onClick={() => setIsEditingUnderReview(false)}
            className="text-blue-700 dark:text-blue-300 hover:underline text-[11px] font-semibold cursor-pointer shrink-0 ml-4"
          >
            Cancel Editing
          </button>
        </div>
      )}



      {/* Microsoft Word-Style Comprehensive Formatting Ribbon */}
      <div className={`border-b px-6 py-1.5 flex items-center space-x-1 z-10 shrink-0 text-xs overflow-x-auto no-print ${
        isReadOnly ? 'opacity-50 pointer-events-none' : ''
      } ${
        isDark ? 'bg-slate-900 border-slate-800 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-700'
      }`}>
        <label className="ml-auto flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-blue-700 shadow-sm dark:border-blue-900/70 dark:bg-blue-950/40 dark:text-blue-300 whitespace-nowrap" title="Choose the document page size">
          <Ruler className="h-3.5 w-3.5" />
          <span>Page Setup</span>
          <select
            value={pageSetup.size}
            onChange={(event) => setPageSetup(normalizePageSetup({ size: event.target.value as PageSize, marginsPx: pageSetup.marginsPx }))}
            className="rounded-md border border-blue-300 bg-white px-2 py-1 text-[11px] font-semibold normal-case tracking-normal text-slate-800 shadow-sm outline-none transition-colors hover:border-blue-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 dark:border-blue-800 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-blue-900"
          >
            {(['A4', 'LEGAL', 'LETTER', 'A3', 'A5'] as PageSize[]).map((size) => <option key={size} value={size}>{size === 'LEGAL' ? 'Legal' : size[0] + size.slice(1).toLowerCase()}</option>)}
          </select>
        </label>
        {/* Undo / Redo */}
        <div className="flex items-center space-x-0.5">
          <button
            onClick={handleUndo}
            disabled={!canUndo}
            className={`p-1.5 rounded transition-colors ${
              canUndo
                ? 'hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer'
                : 'text-slate-300 dark:text-slate-700 cursor-not-allowed opacity-40'
            }`}
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleRedo}
            disabled={!canRedo}
            className={`p-1.5 rounded transition-colors ${
              canRedo
                ? 'hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer'
                : 'text-slate-300 dark:text-slate-700 cursor-not-allowed opacity-40'
            }`}
            title="Redo (Ctrl+Y)"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

        {/* Font Family Selector */}
        <select
          value={currentFont}
          onChange={(e) => {
            setCurrentFont(e.target.value);
            exec('fontName', e.target.value);
          }}
          className="input-composer text-[11px] py-1 px-2 font-serif"
          title="Font Family"
        >
          <option value="Cambria">Cambria (Agreement source font)</option>
          <option value="Times New Roman">Times New Roman (Legal Standard)</option>
          <option value="Arial">Arial</option>
          <option value="Georgia">Georgia</option>
          <option value="Calibri">Calibri</option>
          <option value="Garamond">Garamond</option>
          <option value="Courier New">Courier New</option>
        </select>

        {/* Font Size Selector */}
        <select
          value={currentFontSize}
          onChange={(e) => {
            setCurrentFontSize(e.target.value);
            exec('fontSize', e.target.value === '10pt' ? '2' : e.target.value === '12pt' ? '3' : e.target.value === '14pt' ? '4' : e.target.value === '16pt' ? '5' : '6');
          }}
          className="input-composer text-[11px] py-1 px-2 w-18"
          title="Font Size"
        >
          <option value="10pt">10 pt</option>
          <option value="11pt">11 pt</option>
          <option value="12pt">12 pt</option>
          <option value="13pt">13 pt</option>
          <option value="14pt">14 pt</option>
          <option value="16pt">16 pt</option>
          <option value="18pt">18 pt</option>
          <option value="24pt">24 pt</option>
        </select>

        {/* Paragraph Block Style */}
        <select
          value={currentBlock}
          onChange={(e) => {
            setCurrentBlock(e.target.value);
            exec('formatBlock', e.target.value);
          }}
          className="input-composer text-[11px] py-1 px-2 font-medium"
          title="Paragraph Style"
        >
          <option value="P">Paragraph Text</option>
          <option value="H1">Title Header (H1)</option>
          <option value="H2">Section Header (H2)</option>
          <option value="H3">Subhead (H3)</option>
          <option value="BLOCKQUOTE">Blockquote</option>
          <option value="PRE">Code / Preformatted</option>
        </select>

        <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

        {/* Basic Inline Text Styles */}
        <div className="flex items-center space-x-0.5">
          <button
            onClick={() => exec('bold')}
            className={`p-1.5 rounded cursor-pointer transition-colors ${isBold ? 'bg-slate-300 dark:bg-slate-700 font-bold' : 'hover:bg-slate-200 dark:hover:bg-slate-800'}`}
            title="Bold (Ctrl+B)"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => exec('italic')}
            className={`p-1.5 rounded cursor-pointer transition-colors ${isItalic ? 'bg-slate-300 dark:bg-slate-700' : 'hover:bg-slate-200 dark:hover:bg-slate-800'}`}
            title="Italic (Ctrl+I)"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => exec('underline')}
            className={`p-1.5 rounded cursor-pointer transition-colors ${isUnderline ? 'bg-slate-300 dark:bg-slate-700' : 'hover:bg-slate-200 dark:hover:bg-slate-800'}`}
            title="Underline (Ctrl+U)"
          >
            <Underline className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => exec('strikeThrough')}
            className={`p-1.5 rounded cursor-pointer transition-colors ${isStrike ? 'bg-slate-300 dark:bg-slate-700' : 'hover:bg-slate-200 dark:hover:bg-slate-800'}`}
            title="Strikethrough"
          >
            <Strikethrough className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => exec('subscript')} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer" title="Subscript"><SubscriptIcon className="w-3.5 h-3.5" /></button>
          <button onClick={() => exec('superscript')} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer" title="Superscript"><SuperscriptIcon className="w-3.5 h-3.5" /></button>
        </div>

        <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

        {/* Text & Highlight Colors */}
        <div className="relative flex items-center space-x-1">
          <button
            onClick={() => {
              setShowColorPicker(!showColorPicker);
              setShowHighlightPicker(false);
            }}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer flex items-center space-x-1"
            title="Text Color"
          >
            <Palette className="w-3.5 h-3.5 text-slate-700 dark:text-slate-300" />
          </button>

          {showColorPicker && (
            <div className="absolute top-8 left-0 p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 flex items-center space-x-1.5">
              {textColors.map(c => (
                <button
                  key={c.value}
                  onClick={() => {
                    exec('foreColor', c.value);
                    setShowColorPicker(false);
                  }}
                  className="w-5 h-5 rounded-full border border-slate-300 dark:border-slate-700 cursor-pointer hover:scale-110 transition-transform"
                  style={{ backgroundColor: c.color }}
                  title={c.label}
                />
              ))}
            </div>
          )}

          <button
            onClick={() => {
              setShowHighlightPicker(!showHighlightPicker);
              setShowColorPicker(false);
            }}
            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer flex items-center space-x-1"
            title="Highlight Color"
          >
            <Highlighter className="w-3.5 h-3.5 text-amber-500" />
          </button>

          {showHighlightPicker && (
            <div className="absolute top-8 left-6 p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 flex items-center space-x-1.5">
              {highlightColors.map(c => (
                <button
                  key={c.value}
                  onClick={() => {
                    exec('hiliteColor', c.value);
                    setShowHighlightPicker(false);
                  }}
                  className="w-5 h-5 rounded-full border border-slate-300 dark:border-slate-700 cursor-pointer hover:scale-110 transition-transform flex items-center justify-center text-[8px]"
                  style={{ backgroundColor: c.color }}
                  title={c.label}
                >
                  {c.value === 'transparent' && '×'}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

        {/* Alignment */}
        <div className="flex items-center space-x-0.5">
          <button onClick={() => exec('justifyLeft')} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer" title="Align Left"><AlignLeft className="w-3.5 h-3.5" /></button>
          <button onClick={() => exec('justifyCenter')} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer" title="Align Center"><AlignCenter className="w-3.5 h-3.5" /></button>
          <button onClick={() => exec('justifyRight')} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer" title="Align Right"><AlignRight className="w-3.5 h-3.5" /></button>
          <button onClick={() => exec('justifyFull')} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer" title="Justify (Full)"><AlignJustify className="w-3.5 h-3.5" /></button>
        </div>

        <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

        {/* Lists & Indent */}
        <div className="flex items-center space-x-0.5">
          <button onClick={() => exec('insertUnorderedList')} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer" title="Bullet List"><List className="w-3.5 h-3.5" /></button>
          <button onClick={() => exec('insertOrderedList')} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer" title="Numbered List"><ListOrdered className="w-3.5 h-3.5" /></button>
          <button onClick={() => exec('outdent')} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer" title="Decrease Indent"><OutdentIcon className="w-3.5 h-3.5" /></button>
          <button onClick={() => exec('indent')} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer" title="Increase Indent"><IndentIcon className="w-3.5 h-3.5" /></button>
        </div>

        <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

        {/* Insert Objects */}
        <div className="flex items-center space-x-0.5">
          <button onClick={() => insertTable(2, 2)} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer" title="Insert 2x2 Table"><TableIcon className="w-3.5 h-3.5" /></button>
          <button onClick={() => exec('insertHorizontalRule')} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer" title="Insert Horizontal Rule"><Minus className="w-3.5 h-3.5" /></button>
          <button onClick={insertDate} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer" title="Insert Today's Date"><Calendar className="w-3.5 h-3.5" /></button>
          <button onClick={() => exec('removeFormat')} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer text-slate-400 hover:text-slate-700 dark:hover:text-slate-200" title="Clear Formatting"><RemoveFormatting className="w-3.5 h-3.5" /></button>
        </div>
      </div>



      {/* Main Document Canvas + Side Drawers */}
      <div className="flex-1 flex overflow-hidden relative">

        {/* Scrollable canvas + status bar column */}
        <div className="flex-1 flex flex-col overflow-hidden">

          {/* Scrollable canvas area */}
          <div
            ref={canvasRef}
            className="flex-1 overflow-y-auto overflow-x-auto bg-[#c2c2c2] dark:bg-[#0c0d10] relative"
          >
            {/* ── Module E: Floating AI Rewrite Toolbar ───────────────────────────── */}
            <FloatingAiToolbar
              visible={(floatingToolbarVisible || isRewriteLoading) && !isReadOnly}
              selectedText={floatingSelectedText}
              selectionRect={floatingSelectionRect}
              editorContainer={canvasRef.current}
              isLoading={isRewriteLoading}
              onAction={handleRewriteAction}
              onClose={() => { setFloatingToolbarVisible(false); setSavedRange(null); }}
              isDark={isDark}
            />
          {/* Inner centering wrapper — grows to accommodate scaled paper */}
          <div
            style={{
              padding: '32px 24px',
              display: 'flex',
              justifyContent: 'center',
              // Make container tall enough so scrollbar accounts for scaled height
              minHeight: `${Math.round(pageSetupDimensions(pageSetup).heightPx * (zoomLevel / 100) + 64)}px`,
            }}
          >
            {/* Paper with CSS transform zoom — origin top-center so it anchors correctly */}
            {doc.pdfExportUrl ? (
              <div
                style={{
                  width: `${pageSetupDimensions(pageSetup).widthPx}px`,
                  height: `${pageSetupDimensions(pageSetup).heightPx}px`,
                  margin: '0 auto',
                  background: '#fff',
                  boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                {sealedPdfLoading && (
                  <div style={{ textAlign: 'center', color: '#64748b', padding: '40px' }}>
                    <div style={{ fontSize: '14px', marginBottom: '8px' }}>Loading sealed PDF…</div>
                  </div>
                )}
                {sealedPdfError && !sealedPdfLoading && (
                  <div style={{ textAlign: 'center', color: '#dc2626', padding: '40px' }}>
                    <div style={{ fontSize: '14px', marginBottom: '4px' }}>Unable to load sealed PDF</div>
                    <div style={{ fontSize: '12px', color: '#94a3b8' }}>{sealedPdfError}</div>
                  </div>
                )}
                {sealedPdfBlobUrl && !sealedPdfLoading && (
                  <iframe
                    src={sealedPdfBlobUrl}
                    width="100%"
                    height="100%"
                    style={{ border: 'none' }}
                    title="Canonical Signed PDF Document"
                  />
                )}
              </div>
            ) : isCanonicalGuidedDocument ? (
              <div
                style={{
                  width: `${agreementTargetDimensions.widthPx}px`,
                  height: `${agreementTargetDimensions.heightPx}px`,
                  position: 'relative',
                  overflow: 'hidden',
                  background: '#fff',
                  boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
                }}
              >
                <iframe
                  ref={agreementOfSaleIframeRef}
                  srcDoc={canonicalAgreementContent}
                  title="Canonical guided agreement document"
                  className="bg-white"
                  style={{
                    width: `${agreementSourceDimensions.widthPx}px`,
                    height: `${agreementSourceDimensions.heightPx}px`,
                    border: 'none',
                    transform: `scale(${agreementScale})`,
                    transformOrigin: 'top left',
                  }}
                  onLoad={() => {
                    const frameDocument = agreementOfSaleIframeRef.current?.contentDocument;
                    if (!frameDocument?.body) return;
                    frameDocument.body.contentEditable = isReadOnly ? 'false' : 'true';
                    frameDocument.addEventListener('selectionchange', () => {
                      const frame = agreementOfSaleIframeRef.current;
                      if (frame?.contentDocument?.body) {
                        handleSelectionChange(frame.contentDocument, frame.contentDocument.body, frame);
                      }
                    });
                    frameDocument.body.addEventListener('input', () => {
                      const canonicalHtml = frameDocument.documentElement.outerHTML;
                      setContentHtml(canonicalHtml);
                      updateStats(canonicalHtml);
                    });
                  }}
                />
              </div>
            ) : (
              <div
                style={{
                  transformOrigin: 'top center',
                  transform: `scale(${zoomLevel / 100})`,
                  // Width stays A4 page width; scale handles the rest
                  width: `${pageSetupDimensions(pageSetup).widthPx}px`,
                  flexShrink: 0,
                  alignSelf: 'flex-start',
                }}
              >
                <div
                  ref={editorRef}
                  contentEditable={!isReadOnly}
                  suppressContentEditableWarning
                  onMouseUp={handleSelection}
                  onKeyUp={handleSelection}
                  onInput={() => handleEditorInput(true)}
                  className="legal-document-paper focus:outline-none focus:ring-2 focus:ring-blue-400/30 transition-shadow"
                  style={{
                    cursor: isReadOnly ? 'default' : 'text',
                    width: `${pageSetupDimensions(pageSetup).widthPx}px`,
                    minHeight: `${pageSetupDimensions(pageSetup).heightPx}px`,
                    margin: '0 auto',
                    ['--document-page-width' as string]: `${pageSetupDimensions(pageSetup).widthPx}px`,
                    ['--document-page-height' as string]: `${pageSetupDimensions(pageSetup).heightPx}px`,
                    ['--document-page-padding' as string]: `${pageSetup.marginsPx.top}px ${pageSetup.marginsPx.right}px ${pageSetup.marginsPx.bottom}px ${pageSetup.marginsPx.left}px`,
                  }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Professional Bottom Status Bar with Zoom Controls */}
        <div className={`shrink-0 border-t flex items-center justify-between px-5 py-1.5 text-[10px] select-none ${
          isDark
            ? 'bg-slate-900 border-slate-800 text-slate-400'
            : 'bg-white border-slate-200 text-slate-500'
        }`}>
          {/* Left: doc info */}
          <div className="flex items-center space-x-3">
            <span className="font-mono">{stats.words.toLocaleString()} words</span>
            <span className="w-px h-3 bg-slate-300 dark:bg-slate-700" />
            <span className="font-mono">{stats.characters.toLocaleString()} characters</span>
            <span className="w-px h-3 bg-slate-300 dark:bg-slate-700" />
            <span className={`font-semibold uppercase tracking-wide ${
              doc.status === 'approved' ? 'text-emerald-600' :
              doc.status === 'under_review' ? 'text-amber-600' :
              doc.status === 'rejected' ? 'text-rose-600' : 'text-slate-400'
            }`}>{doc.status.replace('_', ' ')}</span>
          </div>

          {/* Right: Zoom control group */}
          <div className="flex items-center space-x-2">
            <span className="font-medium text-slate-400 dark:text-slate-500">Zoom</span>

            {/* Preset step buttons */}
            {[75, 100, 125, 150, 175].map(pct => (
              <button
                key={pct}
                onClick={() => setZoomLevel(pct)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono cursor-pointer transition-colors ${
                  zoomLevel === pct
                    ? 'bg-ink-black dark:bg-white text-white dark:text-ink-black font-bold'
                    : 'hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
                title={`Zoom to ${pct}%`}
              >
                {pct}%
              </button>
            ))}

            <span className="w-px h-3 bg-slate-300 dark:bg-slate-700" />

            {/* Zoom Out button */}
            <button
              onClick={() => setZoomLevel(z => Math.max(50, z - 25))}
              disabled={zoomLevel <= 50}
              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>

            {/* Zoom slider */}
            <input
              type="range"
              min={50}
              max={200}
              step={25}
              value={zoomLevel}
              onChange={(e) => setZoomLevel(Number(e.target.value))}
              className="w-20 h-1.5 accent-slate-700 dark:accent-slate-300 cursor-pointer"
              title={`Zoom: ${zoomLevel}%`}
            />

            {/* Zoom In button */}
            <button
              onClick={() => setZoomLevel(z => Math.min(200, z + 25))}
              disabled={zoomLevel >= 200}
              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>

            {/* Numeric display */}
            <span className={`w-9 text-center font-mono font-semibold rounded px-1 py-0.5 ${
              isDark ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'
            }`}>
              {zoomLevel}%
            </span>
          </div>
        </div>

        </div>
        {/* end canvas+status column */}

        {/* AI Assistant Drawer */}
        {showAIDrawer && (
          <div className="w-80 sm:w-96 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col overflow-y-auto z-30 shadow-2xl animate-in slide-in-from-right duration-250">
            {/* Drawer Header */}
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center space-x-2">
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                    <Sparkles className="w-3.5 h-3.5 text-white" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-ink-black dark:text-paper-white">AI Review Engine</h3>
                    <p className="text-[9px] text-slate-400 font-mono">Module D — Risk Analysis</p>
                  </div>
                </div>
                <button onClick={() => setShowAIDrawer(false)} className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <button
                onClick={handleRunAiAnalysis}
                disabled={isAiLoading}
                className="btn-filled w-full py-2.5 text-xs flex items-center justify-center space-x-2 cursor-pointer shadow-md disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4 text-blush-peach dark:text-sienna-brown animate-pulse" />
                <span>{isAiLoading ? 'Analyzing Legal Provisions…' : 'Scan Clauses & Risks'}</span>
              </button>
            </div>

            {/* Error State */}
            {aiError && (
              <div className="mx-5 mt-4 p-3 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-xl flex items-start gap-2">
                <AlertCircle className="w-3.5 h-3.5 text-red-500 mt-0.5 shrink-0" />
                <p className="text-[10px] text-red-700 dark:text-red-300">{aiError}</p>
              </div>
            )}

            {/* Risk Score Dashboard */}
            {aiReview && (
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {/* Risk Score Gauge */}
                <div className={`p-4 rounded-2xl border ${
                  aiReview.riskScore.level === 'LOW' ? 'bg-green-50 dark:bg-green-950 border-green-200 dark:border-green-800' :
                  aiReview.riskScore.level === 'MEDIUM' ? 'bg-amber-50 dark:bg-amber-950 border-amber-200 dark:border-amber-800' :
                  aiReview.riskScore.level === 'HIGH' ? 'bg-orange-50 dark:bg-orange-950 border-orange-200 dark:border-orange-800' :
                  'bg-red-50 dark:bg-red-950 border-red-200 dark:border-red-800'
                }`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Risk Score</span>
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                      aiReview.riskScore.level === 'LOW' ? 'bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300' :
                      aiReview.riskScore.level === 'MEDIUM' ? 'bg-amber-100 dark:bg-amber-900 text-amber-700 dark:text-amber-300' :
                      aiReview.riskScore.level === 'HIGH' ? 'bg-orange-100 dark:bg-orange-900 text-orange-700 dark:text-orange-300' :
                      'bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300'
                    }`}>{aiReview.riskScore.level} RISK</span>
                  </div>
                  <div className="flex items-end gap-2">
                    <span className={`text-4xl font-black ${
                      aiReview.riskScore.level === 'LOW' ? 'text-green-600 dark:text-green-400' :
                      aiReview.riskScore.level === 'MEDIUM' ? 'text-amber-600 dark:text-amber-400' :
                      aiReview.riskScore.level === 'HIGH' ? 'text-orange-600 dark:text-orange-400' :
                      'text-red-600 dark:text-red-400'
                    }`}>{aiReview.riskScore.score}</span>
                    <span className="text-xs text-slate-400 mb-1">/100</span>
                  </div>
                  {/* Score bar */}
                  <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mt-2">
                    <div
                      className={`h-1.5 rounded-full transition-all duration-700 ${
                        aiReview.riskScore.level === 'LOW' ? 'bg-green-500' :
                        aiReview.riskScore.level === 'MEDIUM' ? 'bg-amber-500' :
                        aiReview.riskScore.level === 'HIGH' ? 'bg-orange-500' :
                        'bg-red-500'
                      }`}
                      style={{ width: `${aiReview.riskScore.score}%` }}
                    />
                  </div>
                  {/* Breakdown pills */}
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {aiReview.riskScore.breakdown.critical > 0 && (
                      <span className="text-[9px] px-1.5 py-0.5 bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300 rounded font-bold">{aiReview.riskScore.breakdown.critical} Critical</span>
                    )}
                    {aiReview.riskScore.breakdown.high > 0 && (
                      <span className="text-[9px] px-1.5 py-0.5 bg-orange-100 dark:bg-orange-900 text-orange-700 dark:text-orange-300 rounded font-bold">{aiReview.riskScore.breakdown.high} High</span>
                    )}
                    {aiReview.riskScore.breakdown.medium > 0 && (
                      <span className="text-[9px] px-1.5 py-0.5 bg-amber-100 dark:bg-amber-900 text-amber-700 dark:text-amber-300 rounded font-bold">{aiReview.riskScore.breakdown.medium} Medium</span>
                    )}
                    {aiReview.riskScore.breakdown.low > 0 && (
                      <span className="text-[9px] px-1.5 py-0.5 bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 rounded font-bold">{aiReview.riskScore.breakdown.low} Low</span>
                    )}
                  </div>
                </div>

                {/* Summary */}
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">{aiReview.summary}</p>

                {/* Provider label */}
                <p className="text-[9px] text-slate-400 italic">{aiReview.providerLabel}</p>

                {/* Category Filter Tabs */}
                {aiReview.findings.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {(['ALL', 'HIGH_RISK', 'MISSING_CLAUSE', 'COMPLIANCE', 'GRAMMAR', 'STRUCTURAL'] as const).map(cat => {
                      const count = cat === 'ALL'
                        ? aiReview.findings.length
                        : aiReview.findings.filter(f => f.category === cat).length;
                      if (count === 0 && cat !== 'ALL') return null;
                      return (
                        <button
                          key={cat}
                          onClick={() => setAiCategoryFilter(cat === 'ALL' ? 'ALL' : cat as FindingCategory)}
                          className={`text-[9px] px-2 py-0.5 rounded-full font-bold transition-colors cursor-pointer ${
                            aiCategoryFilter === cat
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          {cat === 'ALL' ? 'All' : cat.replace(/_/g, ' ')} ({count})
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Findings */}
                <div className="space-y-3">
                  {(aiCategoryFilter === 'ALL'
                    ? aiReview.findings
                    : aiReview.findings.filter(f => f.category === aiCategoryFilter)
                  ).map((finding) => (
                    <div
                      key={finding.id}
                      onClick={() => handleHighlightFinding(finding)}
                      className={`p-4 rounded-2xl border text-xs space-y-2.5 cursor-pointer transition-all hover:ring-2 hover:ring-indigo-500/50 ${
                        finding.severity === 'CRITICAL' ? 'bg-red-50/50 dark:bg-red-950/40 border-red-200 dark:border-red-800' :
                        finding.severity === 'HIGH' ? 'bg-orange-50/50 dark:bg-orange-950/40 border-orange-200 dark:border-orange-800' :
                        finding.severity === 'MEDIUM' ? 'bg-amber-50/50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800' :
                        'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                      }`}
                      title="Click to locate and highlight this section in the document"
                    >
                      {/* Header badges & title */}
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded ${
                            finding.severity === 'CRITICAL' ? 'bg-red-200 dark:bg-red-900 text-red-800 dark:text-red-200' :
                            finding.severity === 'HIGH' ? 'bg-orange-200 dark:bg-orange-900 text-orange-800 dark:text-orange-200' :
                            finding.severity === 'MEDIUM' ? 'bg-amber-200 dark:bg-amber-900 text-amber-800 dark:text-amber-200' :
                            finding.severity === 'LOW' ? 'bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-200' :
                            'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}>{finding.severity}</span>

                          {finding.requirementType && (
                            <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded border ${
                              finding.requirementType === 'REQUIRED' ? 'bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/20' :
                              finding.requirementType === 'POTENTIAL_RISK' ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20' :
                              'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
                            }`}>
                              {finding.requirementType === 'REQUIRED' ? 'Required' : finding.requirementType === 'POTENTIAL_RISK' ? 'Potential Risk' : 'Recommendation (0 Score Impact)'}
                            </span>
                          )}

                          {finding.source && (
                            <span className="text-[8px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                              {finding.source}
                            </span>
                          )}

                          {finding.confidence && (
                            <span className="text-[8px] font-mono px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
                              {Math.round(finding.confidence * 100)}% confidence
                            </span>
                          )}
                        </div>
                        <h4 className="font-bold text-slate-800 dark:text-slate-100 text-xs">{finding.title}</h4>
                      </div>

                      {/* Location */}
                      {finding.locationMeta?.section && (
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                          📍 <span className="font-semibold text-slate-700 dark:text-slate-300">{finding.locationMeta.section}</span> {finding.locationMeta.clauseNumber ? `(${finding.locationMeta.clauseNumber})` : ''}
                        </p>
                      )}

                      {/* Evidence */}
                      {(finding.textExcerpt || finding.evidence) && (
                        <div className="bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1">
                          <span className="text-[8px] font-bold uppercase tracking-wider text-slate-400">Evidence Excerpt:</span>
                          <p className="text-[10px] font-mono italic text-slate-600 dark:text-slate-400 leading-snug">
                            "{finding.textExcerpt || finding.evidence}"
                          </p>
                        </div>
                      )}

                      {/* Description / What is wrong */}
                      <p className="text-[10px] text-slate-600 dark:text-slate-300 leading-relaxed">{finding.description}</p>

                      {/* Legal Reason / Why it matters */}
                      {finding.reason && (
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 italic bg-slate-100/60 dark:bg-slate-900/60 p-2 rounded-lg border border-slate-200/50 dark:border-slate-800/50">
                          ⚖️ <span className="font-semibold">Why:</span> {finding.reason}
                        </p>
                      )}

                      {/* Actionable Grammar Section */}
                      {finding.findingType === 'GRAMMAR' && (finding.incorrectText || finding.correctedText) && (
                        <div className="p-2.5 bg-indigo-50/70 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/60 rounded-xl space-y-1.5">
                          <div className="text-[9px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 flex items-center gap-1">
                            ✨ Grammar Correction Detail
                          </div>
                          {finding.incorrectText && (
                            <p className="text-[10px] text-red-600 dark:text-red-400">
                              <span className="font-bold">Original:</span> <span className="line-through">{finding.incorrectText}</span>
                            </p>
                          )}
                          {finding.problem && (
                            <p className="text-[9px] text-slate-600 dark:text-slate-400">
                              <span className="font-semibold">Problem:</span> {finding.problem}
                            </p>
                          )}
                          {finding.correctedText && (
                            <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                              <span className="font-bold">Suggested:</span> {finding.correctedText}
                            </p>
                          )}
                          {finding.explanation && (
                            <p className="text-[9px] text-slate-500 italic">
                              <span className="font-semibold">Explanation:</span> {finding.explanation}
                            </p>
                          )}
                          {finding.incorrectText && finding.correctedText && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleApplyGrammarCorrection(finding);
                              }}
                              className="w-full mt-1 py-1 px-2.5 bg-indigo-600 text-white rounded-lg font-bold text-[10px] hover:bg-indigo-700 transition-colors shadow-xs flex items-center justify-center gap-1 cursor-pointer"
                            >
                              ✓ Apply Correction
                            </button>
                          )}
                        </div>
                      )}

                      {/* Recommended Clause Insertion */}
                      {finding.suggestedClause && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setInsertClauseData({
                              clauseHtml: finding.suggestedClause!,
                              findingTitle: finding.title,
                              findingDescription: finding.description,
                              locationMeta: finding.locationMeta,
                            });
                          }}
                          className="flex items-center gap-1 text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer pt-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Insert Recommended Clause
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Legal disclaimer */}
                <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                  <p className="text-[9px] text-slate-500 dark:text-slate-400 leading-relaxed italic">
                    AI-generated analysis is assistive only and should be reviewed by a qualified legal professional before use in binding agreements.
                  </p>
                </div>
              </div>
            )}

            {/* Empty state */}
            {!aiReview && !aiError && !isAiLoading && (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                <div className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center mb-3">
                  <ShieldCheck className="w-6 h-6 text-indigo-500" />
                </div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Ready to Analyze</p>
                <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">Click "Scan Clauses & Risks" to run an AI legal review of this document and generate a Risk Score.</p>
                <p className="text-[9px] text-indigo-500 dark:text-indigo-400 mt-3 font-medium">✦ Highlight text in the editor for AI rewrite options</p>
              </div>
            )}
          </div>
        )}


        {/* Comments Drawer */}
        {showCommentsDrawer && (
          <div className="w-80 sm:w-96 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between overflow-y-auto z-30 shadow-2xl animate-in slide-in-from-right duration-250">
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-slate-150 dark:border-slate-800 pb-3">
                <div className="flex items-center space-x-2">
                  <MessageSquare className="w-4 h-4 text-slate-500" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-ink-black dark:text-paper-white">Inline Comments</h3>
                </div>
                <button onClick={() => setShowCommentsDrawer(false)} className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                  Selection: <span className="text-sienna-brown dark:text-blush-peach italic font-medium">"{selectedText || 'Document Note'}"</span>
                </p>
                <textarea
                  rows={2}
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder="Type legal revision comment..."
                  className="w-full input-composer text-xs h-16 resize-none"
                />
                <button
                  onClick={handleAddComment}
                  className="w-full py-2 bg-ink-black dark:bg-paper-white text-paper-white dark:text-ink-black font-semibold text-xs rounded-full cursor-pointer"
                >
                  Post Comment
                </button>
              </div>

              <div className="space-y-3">
                {doc.comments.filter(c => !c.parentCommentId).map((cmt) => {
                  const replies = doc.comments.filter(r => r.parentCommentId === cmt.id);
                  return (
                    <div key={cmt.id} className="p-3.5 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-850 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-ink-black dark:text-paper-white">{cmt.authorName}</span>
                        <span className="text-[9px] text-slate-400 font-mono">{new Date(cmt.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>

                      {cmt.selectedText && cmt.selectedText !== 'Selected clause' && cmt.selectedText !== 'Document Note' && (
                        <p className="text-[10px] bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 p-2 rounded-xl border border-slate-100 dark:border-slate-800 font-mono">
                          "{cmt.selectedText}"
                        </p>
                      )}
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed font-light">{cmt.commentText}</p>

                      {replies.length > 0 && (
                        <div className="pl-3 mt-2 space-y-2 border-l-2 border-slate-200 dark:border-slate-800">
                          {replies.map(reply => (
                            <div key={reply.id} className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 space-y-1">
                              <div className="flex items-center justify-between text-[9px]">
                                <span className="font-semibold text-slate-700 dark:text-slate-300">{reply.authorName}</span>
                                <span className="text-slate-400 font-mono">{new Date(reply.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              </div>
                              <p className="text-slate-600 dark:text-slate-400 text-[11px] leading-relaxed font-light">{reply.commentText}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex justify-end pt-1">
                        {replyTargetId === cmt.id ? (
                          <div className="w-full space-y-2">
                            <input
                              type="text"
                              value={replyInput}
                              onChange={(e) => setReplyInput(e.target.value)}
                              placeholder="Type reply..."
                              className="w-full input-composer text-xs"
                            />
                            <div className="flex justify-end space-x-1.5">
                              <button
                                onClick={() => setReplyTargetId(null)}
                                className="px-2 py-1 text-[9px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded font-semibold"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={() => {
                                  if (!replyInput.trim()) return;
                                  addInlineComment(doc.id, '', replyInput, cmt.id);
                                  setReplyInput('');
                                  setReplyTargetId(null);
                                }}
                                className="px-2.5 py-1 text-[9px] bg-ink-black dark:bg-paper-white text-paper-white dark:text-ink-black rounded font-semibold"
                              >
                                Reply
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setReplyTargetId(cmt.id);
                              setReplyInput('');
                            }}
                            className="text-[9px] font-bold text-sienna-brown dark:text-blush-peach hover:underline"
                          >
                            Reply
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Save Draft Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 space-y-5 animate-page-fade">
            <div className="flex items-center space-x-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <Save className="w-4 h-4 text-slate-400" />
              <h3 className="text-base font-semibold serif-heading text-ink-black dark:text-paper-white">
                Save Draft
              </h3>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Draft Change Description</label>
              <textarea
                rows={3}
                value={changeNoteInput}
                onChange={(e) => setChangeNoteInput(e.target.value)}
                placeholder="Detail clauses edited in this draft checkpoint..."
                className="w-full input-composer text-xs h-16 resize-none"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                onClick={() => setShowSaveModal(false)}
                className="btn-ghost text-xs rounded-full flex-1 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmSave}
                className="btn-filled text-xs rounded-full flex-1 cursor-pointer"
              >
                Save Draft
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Partner Review Action Modal */}
      <PartnerReviewModal
        isOpen={showReviewModal}
        onClose={() => setShowReviewModal(false)}
        onApprove={(notes) => approveDocument(doc.id, notes)}
        onReject={(notes) => rejectDocument(doc.id, notes)}
        documentTitle={doc.title}
      />

      {showVersionModal && (
        <VersionHistoryModal
          document={doc}
          onClose={() => setShowVersionModal(false)}
          onRestore={(vNum) => {
            restoreDocumentVersion(doc.id, vNum);
            setShowVersionModal(false);
          }}
        />
      )}

      {/* ── Module E: Rewrite Preview Modal ──────────────────────────────────── */}
      {rewriteResult && (
        <RewritePreviewModal
          result={rewriteResult}
          onReplace={() => applyRewrite(rewriteResult.rewrittenText, 'replace')}
          onInsertBelow={() => applyRewrite(rewriteResult.rewrittenText, 'insertBelow')}
          onCancel={() => { setRewriteResult(null); setSavedRange(null); }}
          isDark={isDark}
        />
      )}

      {/* ── Module D: Insert Clause Confirmation Modal ────────────────────────── */}
      {insertClauseData && (
        <InsertClauseModal
          clauseHtml={insertClauseData.clauseHtml}
          findingTitle={insertClauseData.findingTitle}
          findingDescription={insertClauseData.findingDescription}
          onConfirm={() => handleInsertClause(insertClauseData.clauseHtml, insertClauseData.locationMeta, insertClauseData.findingTitle)}
          onCancel={() => setInsertClauseData(null)}
          isDark={isDark}
        />
      )}
    </div>
  );
};

interface PartnerReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApprove: (notes: string) => void;
  onReject: (notes: string) => void;
  documentTitle: string;
}

const PartnerReviewModal: React.FC<PartnerReviewModalProps> = ({
  isOpen,
  onClose,
  onApprove,
  onReject,
  documentTitle
}) => {
  const [notes, setNotes] = useState('');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 space-y-5 animate-page-fade relative animate-none">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          title="Close Modal"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center space-x-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <ShieldCheck className="w-4 h-4 text-slate-400" />
          <h3 className="text-base font-semibold serif-heading text-ink-black dark:text-paper-white">
            Partner Review Decision
          </h3>
        </div>

        <p className="text-xs text-slate-500 font-light">
          Reviewing "{documentTitle}" draft agreement.
        </p>

        <div>
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Feedback Notes / Instructions</label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Enter feedback notes or approval comments..."
            className="w-full input-composer text-xs h-16 resize-none animate-none"
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-2">
          <button
            onClick={() => {
              onReject(notes);
              onClose();
            }}
            className="btn-ghost text-xs rounded-full flex-1 cursor-pointer border-rose-500/20 text-rose-600 hover:bg-rose-500 hover:text-white"
          >
            Request Revisions
          </button>
          <button
            onClick={() => {
              onApprove(notes);
              onClose();
            }}
            className="btn-filled text-xs rounded-full flex-1 cursor-pointer bg-emerald-600 text-white border-0 hover:bg-emerald-500"
          >
            Seal & Approve
          </button>
          <button
            onClick={onClose}
            className="btn-ghost text-xs rounded-full flex-1 cursor-pointer border-slate-200 text-slate-600 hover:bg-slate-100"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
