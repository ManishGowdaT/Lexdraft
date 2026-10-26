import { assertTemplateAccess } from './template-access.service';
import { DocumentStatus, TaskPriority } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { normalizeManualDocxModel, renderManualDocxHtml } from './manualDocxPersistence.service';
import { AppError } from '../middlewares/errorHandler';
import { assertStaffRole } from '../middlewares/authorize';
import { getExpiryStatus } from '../utils/expiry';
import { sanitizeAgreementOfSaleHtml, sanitizeReleaseDeedHtml, sanitizeGiftDeedHtml, sanitizeSpecialPowerOfAttorneyHtml, sanitizeCanonicalWizardHtml, sanitizeHtml } from '../utils/sanitize';
import { DocumentLanguage } from '../../../shared/localization/types';
import { TEMPLATE_VERSION_TRANSLATIONS } from '../../../shared/localization/templates';
import {
  findAllDocuments,
  findDocumentById,
  generateDocumentTx,
  saveDraftTx,
  restoreVersionTx,
  deliverDocumentTx,
  renewDocumentTx,
  findExpiringDocuments,
  deleteLegalDocumentTx,
  DocumentFilters
} from '../repositories/documents.repository';
import {
  GenerateDocumentInput,
  SaveDraftInput,
  RenewDocumentInput
} from '../schemas/documents.schemas';

import { insertClause, formatAsNumberedClause, renumberClauses } from '../repositories/templates.repository';
import { filterTranslatableFields } from '../../../shared/localization/fieldMetadata';
import { hashRawValues } from './translation/translation.service';
import { storage } from './storage.service';
import { storageKeys } from './storageKeys.service';
import { readTemplateAsset } from './binaryAssets.service';
import { fillMasterPdf } from './pdfTemplateFill.service';
import path from 'path';
import { PDFDocument } from 'pdf-lib';
import { pageSetupFromPreviewConfig } from '../../../shared/pageSetup';
import { assertSpecialPowerOfAttorneyValuesFit } from './specialPowerOfAttorneyTemplate.service';
import {
  DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE,
  validateSpecialPowerOfAttorneyState,
  type SpecialPowerOfAttorneyFormState,
} from '../../../shared/specialPowerOfAttorney';
import { compileSpecialPowerOfAttorney } from '../../../shared/specialPowerOfAttorneyCompiler';
import { isCanonicalWizardHtml, LEASE_AGREEMENT_HTML_POLICY, WILL_HTML_POLICY } from '../../../shared/leaseAgreementStyles';
import { TRUST_DEED_HTML_POLICY } from '../../../shared/trustDeedStyles';
import { MORTGAGE_DEED_HTML_POLICY } from '../../../shared/mortgageDeedStyles';
import { MORTGAGE_DEED_TEMPLATE_ID } from '../../../shared/agreementTemplateIds';
import { ensureMortgageDeedTemplate } from './mortgageDeedTemplate.service';
import { agreementStateFromVariables, validateAgreementInputs } from '../../../shared/clientIntake/agreementInputValidation';
import { resolveBuiltin } from '../../../shared/clientIntake/discovery';
import { legacyIntakeError } from '../../../shared/legacyIntakeValidation';

// ─── Document Service ─────────────────────────────────────────────────────────

const AGREEMENT_OF_SALE_TEMPLATE_ID = 'tpl_agreement_of_sale';
const RELEASE_DEED_TEMPLATE_ID = 'tpl_release_deed';
const GIFT_DEED_TEMPLATE_ID = 'tpl_gift_deed';
const TRUST_DEED_TEMPLATE_ID = 'tpl_trust_deed';
const WILL_TEMPLATE_ID = 'tpl_will';
const LEASE_AGREEMENT_TEMPLATE_ID = 'tpl_lease_agreement';

function isCanonicalAgreementOfSaleHtml(html: unknown): html is string {
  return typeof html === 'string' &&
    html.includes('data-agreement-template="agreement-of-sale"') &&
    /<style[\s>]/i.test(html);
}

function isCanonicalReleaseDeedHtml(html: unknown): html is string {
  return typeof html === 'string' &&
    html.includes('data-release-deed-template="release-deed"') &&
    /<style[\s>]/i.test(html);
}

function isCanonicalGiftDeedHtml(html: unknown): html is string {
  return typeof html === 'string' && html.includes('data-gift-deed-template="gift-deed"') && /<style[\s>]/i.test(html);
}

function isCanonicalLeaseAgreementHtml(html: unknown): html is string {
  return isCanonicalWizardHtml(html, LEASE_AGREEMENT_HTML_POLICY);
}

function isCanonicalWillHtml(html: unknown): html is string {
  return isCanonicalWizardHtml(html, WILL_HTML_POLICY);
}

function isCanonicalTrustDeedHtml(html: unknown): html is string {
  return isCanonicalWizardHtml(html, TRUST_DEED_HTML_POLICY);
}

function isCanonicalMortgageDeedHtml(html: unknown): html is string {
  return isCanonicalWizardHtml(html, MORTGAGE_DEED_HTML_POLICY);
}

export async function ensureGiftDeedTemplate(organizationId: string): Promise<void> {
  const existing = await prisma.legalTemplate.findFirst({ where: { id: GIFT_DEED_TEMPLATE_ID, organizationId }, select: { id: true } });
  if (existing) return;
  try {
    await prisma.legalTemplate.create({ data: {
      id: GIFT_DEED_TEMPLATE_ID, name: 'Gift Deed', category: 'Real Estate',
      description: 'A guided Gift Deed wizard with party details, title history, gift terms, schedule property, witnesses, and live preview.',
      originalFileName: 'Gift_Deed_Wizard_v1.0', contentTemplate: '{{__content__}}', version: '1.0', usageCount: 0, status: 'active', organizationId,
    } });
  } catch (error: any) {
    if (error?.code !== 'P2002') throw error;
    const concurrent = await prisma.legalTemplate.findFirst({ where: { id: GIFT_DEED_TEMPLATE_ID, organizationId }, select: { id: true } });
    if (!concurrent) throw error;
  }
}

/** Register the guided Trust Deed template for organizations that predate its seed entry. */
export async function ensureTrustDeedTemplate(organizationId: string): Promise<void> {
  const existing = await prisma.legalTemplate.findFirst({ where: { id: TRUST_DEED_TEMPLATE_ID, organizationId }, select: { id: true } });
  if (existing) return;
  try {
    await prisma.legalTemplate.create({ data: {
      id: TRUST_DEED_TEMPLATE_ID, name: 'Trust Deed', category: 'General',
      description: 'A guided Trust Deed wizard for execution, authors, corpus, governance, trustees, and witnesses with a live preview.',
      originalFileName: 'Trust_Deed_Wizard_v1.0', contentTemplate: '{{__content__}}', version: '1.0', usageCount: 0, status: 'active', organizationId,
    } });
  } catch (error: any) {
    if (error?.code !== 'P2002') throw error;
    const concurrent = await prisma.legalTemplate.findFirst({ where: { id: TRUST_DEED_TEMPLATE_ID, organizationId }, select: { id: true } });
    if (!concurrent) throw error;
  }
}

/** Register the guided Will template for organizations that predate its seed entry. */
export async function ensureWillTemplate(organizationId: string): Promise<void> {
  const existing = await prisma.legalTemplate.findFirst({ where: { id: WILL_TEMPLATE_ID, organizationId }, select: { id: true } });
  if (existing) return;
  try {
    await prisma.legalTemplate.create({ data: {
      id: WILL_TEMPLATE_ID, name: 'Will', category: 'General',
      description: 'A guided Will wizard for testator, beneficiary, recital, and schedule details with a live preview.',
      originalFileName: 'Will_Wizard_v1.0', contentTemplate: '{{__content__}}', version: '1.0', usageCount: 0, status: 'active', organizationId,
    } });
  } catch (error: any) {
    if (error?.code !== 'P2002') throw error;
    const concurrent = await prisma.legalTemplate.findFirst({ where: { id: WILL_TEMPLATE_ID, organizationId }, select: { id: true } });
    if (!concurrent) throw error;
  }
}

/** Register the guided Lease Agreement template for organizations that predate its seed entry. */
export async function ensureLeaseAgreementTemplate(organizationId: string): Promise<void> {
  const existing = await prisma.legalTemplate.findFirst({ where: { id: LEASE_AGREEMENT_TEMPLATE_ID, organizationId }, select: { id: true } });
  if (existing) return;
  try {
    await prisma.legalTemplate.create({ data: {
      id: LEASE_AGREEMENT_TEMPLATE_ID, name: 'Lease Agreement', category: 'Real Estate',
      description: 'A guided Lease Agreement wizard with party details, payment installments, schedule property, witnesses, and a live preview.',
      originalFileName: 'Lease_Agreement_Wizard_v1.0', contentTemplate: '{{__content__}}', version: '1.0', usageCount: 0, status: 'active', organizationId,
    } });
  } catch (error: any) {
    if (error?.code !== 'P2002') throw error;
    const concurrent = await prisma.legalTemplate.findFirst({ where: { id: LEASE_AGREEMENT_TEMPLATE_ID, organizationId }, select: { id: true } });
    if (!concurrent) throw error;
  }
}

/**
 * Release Deed wizard template on-demand registration.
 * Mirrors ensureAgreementOfSaleTemplate so the wizard is always available
 * even on installations that pre-date the seed entry.
 */
async function ensureReleaseDeedTemplate(organizationId: string): Promise<void> {
  const existing = await prisma.legalTemplate.findFirst({
    where: { id: RELEASE_DEED_TEMPLATE_ID, organizationId },
    select: { id: true },
  });
  if (existing) return;

  try {
    await prisma.legalTemplate.create({
      data: {
        id: RELEASE_DEED_TEMPLATE_ID,
        name: 'Release Deed',
        category: 'Real Estate',
        description:
          'A guided wizard for Indian Release Deeds with party details, title history, consideration, schedule property, witnesses, and live preview.',
        originalFileName: 'RELEASE DEED.docx',
        contentTemplate: '{{__content__}}',
        version: '1.0',
        usageCount: 0,
        status: 'active',
        organizationId,
      },
    });
  } catch (error: any) {
    if (error?.code !== 'P2002') throw error;
    const concurrent = await prisma.legalTemplate.findFirst({
      where: { id: RELEASE_DEED_TEMPLATE_ID, organizationId },
      select: { id: true },
    });
    if (!concurrent) throw error;
  }
}

/**
 * Older installations may predate the Agreement of Sale seed entry. The
 * guided wizard is still available in that situation, so register only this
 * built-in template on demand for the authenticated organization. The normal
 * tenant-scoped lookup below remains the source of truth for generation.
 */
async function ensureAgreementOfSaleTemplate(organizationId: string): Promise<void> {
  const existing = await prisma.legalTemplate.findFirst({
    where: { id: AGREEMENT_OF_SALE_TEMPLATE_ID, organizationId },
    select: { id: true },
  });
  if (existing) return;

  try {
    await prisma.legalTemplate.create({
      data: {
        id: AGREEMENT_OF_SALE_TEMPLATE_ID,
        name: 'Agreement of Sale',
        category: 'Real Estate',
        description: 'A guided wizard for Indian Agreements of Sale with party details, title history, consideration, payment schedule, and schedule property details.',
        originalFileName: 'Agreement_of_Sale_Wizard_v1.0',
        contentTemplate: '{{__content__}}',
        version: '1.0',
        usageCount: 0,
        status: 'active',
        organizationId,
      },
    });
  } catch (error: any) {
    // A concurrent request may have created the same built-in row. Re-read it
    // and let the normal scoped lookup decide whether it is usable.
    if (error?.code !== 'P2002') throw error;
    const concurrent = await prisma.legalTemplate.findFirst({
      where: { id: AGREEMENT_OF_SALE_TEMPLATE_ID, organizationId },
      select: { id: true },
    });
    if (!concurrent) throw error;
  }
}

/**
 * Returns documents visible to the requesting user:
 * - BOSS: all documents across the firm.
 * - EMPLOYEE: only documents authored by the user.
 */
export const listDocuments = async (
  organizationId: string,
  userId: string,
  role: string,
  filters?: DocumentFilters
) => {
  assertStaffRole(role);
  const authorIdFilter = role === 'BOSS' ? undefined : userId;
  return findAllDocuments(organizationId, authorIdFilter, filters);
};

/**
 * Retrieves a single document with full relations.
 * Enforces organization isolation and strict IDOR access control:
 * - BOSS: can view any document in the firm.
 * - EMPLOYEE: can only view documents they authored.
 */
export const getDocument = async (
  documentId: string,
  userId: string,
  role: string,
  organizationId: string
) => {
  assertStaffRole(role);
  const doc = await findDocumentById(documentId, organizationId);
  if (!doc) {
    throw new AppError('Document not found.', 404);
  }

  if (role === 'EMPLOYEE' && doc.authorId !== userId) {
    const assignedTask = await prisma.workflowTask.findFirst({
      where: { documentId, assigneeId: userId, organizationId },
      select: { id: true }
    });
    if (!assignedTask) {
      throw new AppError('Access denied. You can only view documents you authored or were assigned.', 403);
    }
  }

  // Hydrate documents created by the former Manual DOCX marker-based path so
  // existing drafts also reopen in the editable document experience.
  if (doc.template.documentType === 'manual_docx' && doc.content === '[MANUAL_DOCX_GENERATED_DOCUMENT]') {
    const steps = doc.template.wizardSteps && typeof doc.template.wizardSteps === 'object'
      ? doc.template.wizardSteps as Record<string, unknown> : {};
    const model = steps.documentModel && typeof steps.documentModel === 'object'
      ? steps.documentModel as Record<string, unknown> : null;
    if (model) {
      const normalized = normalizeManualDocxModel(model.fields, model.blocks, model.previewConfig, model.originalBlocks, model.currentValues);
      return {
        ...doc,
        content: renderManualDocxHtml(normalized.blocks, normalized.fields, (doc.variables || {}) as Record<string, unknown>),
        pdfExportUrl: null,
      };
    }
  }

  // Recover older Agreement of Sale drafts whose complete HTML document was
  // stripped by the generic save path. The wizard state keeps __content__ as
  // the canonical source, so restore only when it has the expected marker and
  // stylesheet; unrelated documents remain untouched.
  if (
    (doc.template.id === AGREEMENT_OF_SALE_TEMPLATE_ID || doc.template.name.trim().toLowerCase() === 'agreement of sale') &&
    !isCanonicalAgreementOfSaleHtml(doc.content)
  ) {
    const savedContent = (doc.variables as Record<string, unknown> | null | undefined)?.__content__;
    if (isCanonicalAgreementOfSaleHtml(savedContent)) {
      return {
        ...doc,
        content: sanitizeAgreementOfSaleHtml(savedContent),
        pdfExportUrl: null,
      };
    }
  }

  if (
    (doc.template.id === RELEASE_DEED_TEMPLATE_ID || doc.template.name.trim().toLowerCase() === 'release deed') &&
    !isCanonicalReleaseDeedHtml(doc.content)
  ) {
    const savedContent = (doc.variables as Record<string, unknown> | null | undefined)?.__content__;
    if (isCanonicalReleaseDeedHtml(savedContent)) {
      return {
        ...doc,
        content: sanitizeReleaseDeedHtml(savedContent),
        pdfExportUrl: null,
      };
    }
  }

  if (doc.template.id === MORTGAGE_DEED_TEMPLATE_ID || doc.template.name.trim().toLowerCase() === 'simple mortgage deed') {
    const savedContent = (doc.variables as Record<string, unknown> | null | undefined)?.__content__;
    const canonicalContent = isCanonicalMortgageDeedHtml(doc.content)
      ? doc.content
      : isCanonicalMortgageDeedHtml(savedContent) ? savedContent : null;
    if (!canonicalContent) throw new AppError('Mortgage Deed draft does not contain valid canonical document content.', 422);
    const sanitizedContent = sanitizeCanonicalWizardHtml(canonicalContent, MORTGAGE_DEED_HTML_POLICY);
    const variables = doc.variables && typeof doc.variables === 'object' && !Array.isArray(doc.variables)
      ? { ...(doc.variables as Record<string, unknown>), __content__: sanitizedContent }
      : { __content__: sanitizedContent };
    return { ...doc, content: sanitizedContent, variables, pdfExportUrl: null };
  }

  if ((doc.template.id === GIFT_DEED_TEMPLATE_ID || doc.template.name.trim().toLowerCase() === 'gift deed') && !isCanonicalGiftDeedHtml(doc.content)) {
    const savedContent = (doc.variables as Record<string, unknown> | null | undefined)?.__content__;
    if (isCanonicalGiftDeedHtml(savedContent)) return { ...doc, content: sanitizeGiftDeedHtml(savedContent), pdfExportUrl: null };
  }

  if (doc.template.id === LEASE_AGREEMENT_TEMPLATE_ID || doc.template.name.trim().toLowerCase() === 'lease agreement') {
    const savedContent = (doc.variables as Record<string, unknown> | null | undefined)?.__content__;
    const canonicalContent = isCanonicalLeaseAgreementHtml(doc.content)
      ? doc.content
      : isCanonicalLeaseAgreementHtml(savedContent)
        ? savedContent
        : null;
    if (canonicalContent) {
      return { ...doc, content: sanitizeCanonicalWizardHtml(canonicalContent, LEASE_AGREEMENT_HTML_POLICY), pdfExportUrl: null };
    }
  }

  if (doc.template.id === WILL_TEMPLATE_ID || doc.template.name.trim().toLowerCase() === 'will') {
    const savedContent = (doc.variables as Record<string, unknown> | null | undefined)?.__content__;
    const canonicalContent = isCanonicalWillHtml(doc.content)
      ? doc.content
      : isCanonicalWillHtml(savedContent)
        ? savedContent
        : null;
    if (canonicalContent) {
      return { ...doc, content: sanitizeCanonicalWizardHtml(canonicalContent, WILL_HTML_POLICY), pdfExportUrl: null };
    }
    return { ...doc, content: sanitizeHtml(doc.content), pdfExportUrl: null };
  }

  if (doc.template.id === TRUST_DEED_TEMPLATE_ID || doc.template.name.trim().toLowerCase() === 'trust deed') {
    const savedContent = (doc.variables as Record<string, unknown> | null | undefined)?.__content__;
    const canonicalContent = isCanonicalTrustDeedHtml(doc.content)
      ? doc.content
      : isCanonicalTrustDeedHtml(savedContent)
        ? savedContent
        : null;
    if (canonicalContent) {
      const sanitizedContent = sanitizeCanonicalWizardHtml(canonicalContent, TRUST_DEED_HTML_POLICY);
      const variables = doc.variables && typeof doc.variables === 'object' && !Array.isArray(doc.variables)
        ? { ...(doc.variables as Record<string, unknown>), __content__: sanitizedContent }
        : doc.variables;
      return { ...doc, content: sanitizedContent, variables, pdfExportUrl: null };
    }
    return { ...doc, content: sanitizeHtml(doc.content), pdfExportUrl: null };
  }

  return doc;
};

/**
 * Returns delivery request details for an authorized firm user.
 * This is intentionally read-only; status changes are implemented separately
 * so viewing a client's address can never mutate the delivery record.
 */
export const getDocumentDelivery = async (
  documentId: string,
  userId: string,
  role: string,
  organizationId: string
) => {
  assertStaffRole(role);
  const document = await prisma.legalDocument.findFirst({
    where: { id: documentId, organizationId },
    select: { id: true, authorId: true }
  });
  if (!document) throw new AppError('Document not found.', 404);

  if (role === 'EMPLOYEE' && document.authorId !== userId) {
    const assignedTask = await prisma.workflowTask.findFirst({
      where: { documentId, assigneeId: userId, organizationId },
      select: { id: true }
    });
    if (!assignedTask) throw new AppError('Access denied.', 403);
  }

  const [delivery, payment, notifications] = await Promise.all([
    prisma.documentDelivery.findUnique({
      where: { documentId },
      include: {
        events: {
          orderBy: { createdAt: 'desc' },
          include: { actorUser: { select: { id: true, name: true, role: true } } }
        }
      }
    }),
    prisma.paymentOrder.findFirst({
      where: { documentId, organizationId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        provider: true,
        amountPaise: true,
        currency: true,
        status: true,
        providerPaymentId: true,
        verifiedAt: true,
        createdAt: true,
        updatedAt: true
      }
    }),
    prisma.clientNotification.findMany({
      where: { documentId, organizationId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { id: true, title: true, message: true, read: true, createdAt: true, metadata: true }
    })
  ]);

  return { delivery, payment, notifications };
};

/**
 * Compiles and generates a legal document from an active template.
 * Validates:
 *   - Template exists, belongs to org, and is active.
 *   - Client exists and belongs to org.
 *   - Matter exists, belongs to client and org.
 *   - Task (if provided) exists, belongs to org, and is assigned to the user (if EMPLOYEE).
 *   - All required template variables are present and non-empty.
 */
export const generateDocument = async (
  data: GenerateDocumentInput,
  userId: string,
  role: string,
  organizationId: string
) => {
  assertStaffRole(role);
  if (role === 'EMPLOYEE') await assertTemplateAccess(userId, organizationId, data.templateId);
  // 1. Verify template exists, belongs to org, and is active
  if (data.templateId === AGREEMENT_OF_SALE_TEMPLATE_ID) {
    await ensureAgreementOfSaleTemplate(organizationId);
  }
  if (data.templateId === RELEASE_DEED_TEMPLATE_ID) {
    await ensureReleaseDeedTemplate(organizationId);
  }
  if (data.templateId === GIFT_DEED_TEMPLATE_ID) await ensureGiftDeedTemplate(organizationId);
  if (data.templateId === MORTGAGE_DEED_TEMPLATE_ID) await ensureMortgageDeedTemplate(organizationId);
  if (data.templateId === TRUST_DEED_TEMPLATE_ID) await ensureTrustDeedTemplate(organizationId);
  if (data.templateId === WILL_TEMPLATE_ID) await ensureWillTemplate(organizationId);
  if (data.templateId === LEASE_AGREEMENT_TEMPLATE_ID) await ensureLeaseAgreementTemplate(organizationId);
  const template = await prisma.legalTemplate.findFirst({
    where: { id: data.templateId, organizationId },
    include: { variables: { include: { occurrences: true } } }
  });
  if (!template) {
    throw new AppError('Template not found.', 404);
  }
  if (template.masterPdfUrl && template.processingStatus !== 'active') {
    throw new AppError('This PDF template must be activated after Partner Review before it can generate documents.', 422);
  }

  // 1.1. Translation snapshot integrity verification
  if (data.language && data.language !== DocumentLanguage.EN) {
    if (!data.translationSnapshot) {
      throw new AppError('Validation error: Translation snapshot is required for non-English documents.', 400);
    }
    const snap = data.translationSnapshot;
    if (snap.language !== data.language) {
      throw new AppError('Validation error: Language in translation snapshot does not match request.', 400);
    }
    if (snap.templateId !== data.templateId) {
      throw new AppError('Validation error: Template ID in translation snapshot does not match request.', 400);
    }
    const requestVersion = data.templateVersion && data.templateVersion !== 'latest' ? data.templateVersion : template.version;
    if (snap.templateVersion !== requestVersion) {
      throw new AppError('Validation error: Template version in translation snapshot does not match request.', 400);
    }
    const translatableFields = filterTranslatableFields(data.templateId, data.variables);
    const expectedHash = hashRawValues(translatableFields);
    if (snap.rawValuesHash !== expectedHash) {
      throw new AppError('Validation error: Translation snapshot integrity check failed. Raw field values have changed since translation was last performed.', 400);
    }
  }

  // 1.2. Load specific template version and variablesSnapshot if requested
  let contentTemplate = template.contentTemplate;
  let variables = template.variables;
  const langKey = data.language || DocumentLanguage.EN;
  const dbVersion = data.templateVersion && data.templateVersion !== 'latest' ? data.templateVersion : template.version;

  if (data.templateVersion && data.templateVersion !== 'latest') {
    const historicalVersion = await prisma.templateVersion.findFirst({
      where: { templateId: template.id, version: data.templateVersion }
    });
    if (historicalVersion) {
      contentTemplate = historicalVersion.versionText;
      variables = (historicalVersion.variablesSnapshot as any[]) || [];
    }
  }

  const templateTranslations = TEMPLATE_VERSION_TRANSLATIONS[template.id];
  if (templateTranslations) {
    const versionTranslations = templateTranslations[dbVersion];
    if (versionTranslations && versionTranslations[langKey]) {
      contentTemplate = versionTranslations[langKey].contentTemplate;
    }
  }

  const agreementKey = resolveBuiltin({ organizationId, templateId: template.id, templateVersion: template.version, documentType: template.documentType ?? undefined });
  if (agreementKey) {
    const formatIssues = validateAgreementInputs(agreementKey, agreementStateFromVariables(data.variables));
    if (formatIssues.length) throw new AppError(formatIssues[0].message, 422);
  }

  // SPA no longer uses the legacy PDF-master variable contract. Older
  // organizations can still have those obsolete grouped keys persisted on
  // the template, so validate canonical wizard inputs and the compiled HTML
  // directly instead of treating stale mapping rows as required form fields.
  if (template.documentType === 'special_power_of_attorney') {
    const spaState = Object.fromEntries(
      Object.keys(DEFAULT_SPECIAL_POWER_OF_ATTORNEY_STATE).map((key) => [
        key,
        typeof data.variables[key] === 'string' ? data.variables[key] : String(data.variables[key] ?? ''),
      ]),
    ) as unknown as SpecialPowerOfAttorneyFormState;
    const spaErrors = validateSpecialPowerOfAttorneyState(spaState);
    if (Object.keys(spaErrors).length) {
      throw new AppError('Validation error: Complete the required Special Power of Attorney fields with valid values before saving.', 400);
    }
    const submittedContent = data.variables.__content__;
    if (typeof submittedContent !== 'string' || submittedContent !== compileSpecialPowerOfAttorney(spaState)) {
      throw new AppError('Validation error: The Special Power of Attorney preview is out of date. Review the entered details and try saving again.', 400);
    }
    variables = [];
  }

  if (template.id === WILL_TEMPLATE_ID && !isCanonicalWillHtml(data.variables.__content__)) {
    throw new AppError('Will generation requires the canonical guided wizard document and stylesheet.', 422);
  }
  if (template.id === MORTGAGE_DEED_TEMPLATE_ID && !isCanonicalMortgageDeedHtml(data.variables.__content__)) {
    throw new AppError('Mortgage Deed generation requires the canonical guided wizard document and stylesheet.', 422);
  }

  // 2. Verify client belongs to this organization
  const client = await prisma.client.findFirst({
    where: { id: data.clientId, organizationId }
  });
  if (!client) {
    throw new AppError('Client not found.', 404);
  }

  // 3. Verify matter belongs to this client and organization
  const matter = await prisma.matter.findFirst({
    where: { id: data.matterId, clientId: data.clientId }
  });
  if (!matter) {
    throw new AppError('Matter not found for the specified client.', 404);
  }

  // 4. If taskId provided, verify that it is the task for this exact
  // template/client/matter and that the requesting employee is its assignee.
  // This lets an already-assigned lawyer finish a draft if a Partner later
  // deactivates the template, without allowing a task to authorize unrelated
  // document generation.
  let assignedTaskMatchesDocument = false;
  let resolvedTaskId = data.taskId || undefined;
  if (data.taskId) {
    const task = await prisma.workflowTask.findFirst({
      where: { id: data.taskId, organizationId }
    });
    if (!task) {
      throw new AppError('Task not found.', 404);
    }
    if (role === 'EMPLOYEE' && task.assigneeId !== userId) {
      throw new AppError('Access denied. You can only generate documents for tasks assigned to you.', 403);
    }
    assignedTaskMatchesDocument = task.templateId === data.templateId &&
      task.clientId === data.clientId &&
      task.matterId === data.matterId;
    if (!assignedTaskMatchesDocument) {
      throw new AppError('The assigned task does not match the selected template, client, or matter.', 422);
    }
  }

  // A task identifier is carried by the wizard URL, but can be lost if a
  // browser refresh or navigation restores the wizard without its query
  // parameter. For an employee, recover it only when there is an exact task
  // assigned to that employee for this template, client, and matter. This
  // preserves the authorization boundary while allowing an assigned draft to
  // continue through a deactivated template.
  if (!data.taskId && role === 'EMPLOYEE') {
    const matchingAssignedTask = await prisma.workflowTask.findFirst({
      where: {
        organizationId,
        assigneeId: userId,
        templateId: data.templateId,
        clientId: data.clientId,
        matterId: data.matterId,
        status: { not: 'completed' },
      },
      select: { id: true },
    });
    assignedTaskMatchesDocument = Boolean(matchingAssignedTask);
    resolvedTaskId = matchingAssignedTask?.id;
  }

  // Manual DOCX templates remain in draft status until the Partner's template
  // workflow activates them. A Partner may work on one directly, and an
  // Employee may use one only through a task assigned to that Employee. The
  // task/tenant checks above must run before this exception is granted.
  const canUseInactiveManualDocx = template.documentType === 'manual_docx' &&
    (role === 'BOSS' || assignedTaskMatchesDocument);
  const canCompleteAssignedTask = assignedTaskMatchesDocument;
  const templateIsActive = template.status?.trim().toLowerCase() === 'active';
  if (!templateIsActive && !canUseInactiveManualDocx && !canCompleteAssignedTask) {
    throw new AppError('Cannot generate documents from an inactive template.', 422);
  }

  // 5. Resolve and validate template variables
  const resolvedVariables: Record<string, string> = {};
  const missingVariables: string[] = [];

  for (const v of variables) {
    const val = data.variables[v.key];
    const hasProvided = val !== undefined && val !== null && String(val).trim() !== '';
    const hasDefault = v.defaultValue !== undefined && v.defaultValue !== null && String(v.defaultValue).trim() !== '';

    if (hasProvided) {
      const formatError = legacyIntakeError({ type: v.type, required: false }, val);
      if (formatError) throw new AppError(`${v.label}: ${formatError}`, 422);
      resolvedVariables[v.key] = String(val);
    } else if (hasDefault) {
      resolvedVariables[v.key] = String(v.defaultValue);
    } else if (v.required) {
      missingVariables.push(`${v.label} (${v.key})`);
    } else {
      // optional + empty + no default -> resolve safely to empty string (preventing raw placeholder)
      resolvedVariables[v.key] = '';
    }
  }

  if (missingVariables.length > 0) {
    throw new AppError(
      `Validation error: The following required variables are missing: ${missingVariables.join(', ')}.`,
      400
    );
  }

  // Manual DOCX templates participate in the same document lifecycle as every
  // other template. The persisted source/model remains the single source of
  // truth; only the final PDF asset is specialized for the DOCX format.
  if (template.documentType === 'manual_docx') {
    const wizardSteps = template.wizardSteps && typeof template.wizardSteps === 'object'
      ? template.wizardSteps as Record<string, unknown>
      : {};
    const documentModel = wizardSteps.documentModel && typeof wizardSteps.documentModel === 'object'
      ? wizardSteps.documentModel as Record<string, unknown>
      : null;
    if (!documentModel) throw new AppError('Manual DOCX document model is unavailable.', 409);

    const sourceAsset = await prisma.templateAsset.findFirst({
      where: { templateId: template.id, filename: 'source.docx' },
      select: { templateId: true, filename: true, data: true, storageKey: true },
    });
    if (!sourceAsset) throw new AppError('Manual DOCX source document is unavailable.', 409);
    await readTemplateAsset(sourceAsset);

    try {
      const model = normalizeManualDocxModel(
        documentModel.fields,
        documentModel.blocks,
        documentModel.previewConfig,
        documentModel.originalBlocks,
        documentModel.currentValues,
      );
      const editableContent = renderManualDocxHtml(model.blocks, model.fields, resolvedVariables);
      const pageSetup = pageSetupFromPreviewConfig(model.previewConfig);
      return generateDocumentTx({
        ...(data.intakePrefill ? { intakePrefill: data.intakePrefill, intakeActorRole: role } : {}),
        templateId: template.id,
        templateVersion: data.templateVersion || template.version,
        templateName: template.name,
        title: data.title && data.title.trim() ? data.title.trim() : `${template.name.split(' ')[0]} - ${client.name}`,
        clientId: client.id,
        clientName: client.name,
        matterId: matter.id,
        authorId: userId,
        priority: (data.priority as TaskPriority) || TaskPriority.medium,
        dueDate: data.dueDate ? new Date(data.dueDate) : new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        content: editableContent,
        variables: resolvedVariables,
        taskId: resolvedTaskId,
        organizationId,
        language: langKey,
        pageSetup: pageSetup as any,
      });
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError('Manual DOCX document model could not be prepared.', 422);
    }
  }

  // SPA's approved HTML pivot requires the same compiled source in preview,
  // persistence, editor, and later PDF export. Its former master-PDF branch is
  // intentionally bypassed; other immutable-PDF templates remain unchanged.
  if (template.documentType === 'special_power_of_attorney' && !data.variables.__content__) {
    throw new AppError('Special Power of Attorney generation requires the guided wizard content payload.', 422);
  }

  // PDF templates use the immutable master and persisted partner-confirmed
  // occurrence coordinates. The legacy HTML/Puppeteer path below is unchanged.
  if (template.masterPdfUrl && template.documentType !== 'special_power_of_attorney' && template.id !== MORTGAGE_DEED_TEMPLATE_ID) {
    const masterFilename = decodeURIComponent(template.masterPdfUrl.split('filename=')[1] || path.basename(template.masterPdfUrl.split('?')[0]));
    if (!/^template_[0-9a-f-]{36}_master\.pdf$/i.test(masterFilename)) {
      throw new AppError('PDF generation blocked: invalid immutable master PDF reference.', 422);
    }
    const masterPdf = await storage.getFile(storageKeys.templateMaster(template.id));
    if (template.documentType === 'special_power_of_attorney') await assertSpecialPowerOfAttorneyValuesFit(data.variables);
    const finalPdf = await fillMasterPdf(masterPdf, variables as any, data.variables);
    if (template.documentType === 'special_power_of_attorney') {
      const approved = JSON.parse(JSON.stringify(template.sections || {}))?.approvedMaster;
      const filledPdf = await PDFDocument.load(finalPdf, { updateMetadata: false });
      const pages = filledPdf.getPages();
      if (!approved || pages.length !== approved.pageCount || pages.some(page => Math.abs(page.getWidth() - approved.pageWidth) > 0.01 || Math.abs(page.getHeight() - approved.pageHeight) > 0.01)) {
        throw new AppError('The completed Special Power of Attorney must fit the approved master’s page count and dimensions. Shorten the highlighted long inputs and try again; no altered-layout document was saved.', 422);
      }
    }
    const title = data.title && data.title.trim() ? data.title.trim() : `${template.name.split(' ')[0]} - ${client.name}`;
    const dueDate = data.dueDate ? new Date(data.dueDate) : new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    return generateDocumentTx({
      ...(data.intakePrefill ? { intakePrefill: data.intakePrefill, intakeActorRole: role } : {}),
      templateId: template.id,
      templateVersion: data.templateVersion || template.version,
      templateName: template.name,
      title,
      clientId: client.id,
      clientName: client.name,
      matterId: matter.id,
      authorId: userId,
      priority: (data.priority as TaskPriority) || TaskPriority.medium,
      dueDate,
      content: '[PDF_TEMPLATE_MASTER_DOCUMENT]',
      variables: data.variables,
      taskId: resolvedTaskId,
      organizationId,
      language: langKey,
      pdfBuffer: finalPdf,
    });
  }

  // 6. Compile template HTML with resolved variables
  let compiledHtml = data.variables.__content__ || contentTemplate;
  // Agreement of Sale is a guided wizard whose compiled HTML is the legal
  // source for generation. Never allow the generic lease fallback to produce
  // a document under the wrong template when the wizard payload is missing.
  if ((template.id === AGREEMENT_OF_SALE_TEMPLATE_ID || template.id === RELEASE_DEED_TEMPLATE_ID || template.id === GIFT_DEED_TEMPLATE_ID || template.id === TRUST_DEED_TEMPLATE_ID || template.id === WILL_TEMPLATE_ID || template.id === LEASE_AGREEMENT_TEMPLATE_ID || template.id === MORTGAGE_DEED_TEMPLATE_ID || template.documentType === 'special_power_of_attorney') && !data.variables.__content__) {
    throw new AppError(`${template.name} generation requires the guided wizard content payload.`, 422);
  }
  if (template.id === TRUST_DEED_TEMPLATE_ID && !isCanonicalTrustDeedHtml(data.variables.__content__)) {
    throw new AppError('Trust Deed generation requires the canonical guided wizard document and stylesheet.', 422);
  }
  if (template.id === LEASE_AGREEMENT_TEMPLATE_ID && !isCanonicalLeaseAgreementHtml(data.variables.__content__)) {
    throw new AppError('Lease Agreement generation requires the canonical guided wizard document and stylesheet.', 422);
  }
  if (!data.variables.__content__) {
    // If it contains the wizard placeholder, compile the base wizard document first
    if (compiledHtml.trim() === '{{__content__}}' || compiledHtml.trim() === '{{ __content__ }}' || compiledHtml.trim().startsWith('<!-- WIZARD_GENERATED') || template.id === 'tpl_house_rental' || template.id === AGREEMENT_OF_SALE_TEMPLATE_ID || template.id === RELEASE_DEED_TEMPLATE_ID || compiledHtml.includes('{{__content__}}') || compiledHtml.includes('{{ __content__ }}')) {
      const landlord = resolvedVariables.landlordName || resolvedVariables.Landlord_Name || 'Adv. Suresh Oberoi';
      const tenant = resolvedVariables.tenantName || resolvedVariables.Tenant_Name || client.name;
      const address = resolvedVariables.propertyAddress || resolvedVariables.Property_Address || 'Flat 402, Lotus Towers, MG Road, Bengaluru';
      const rent = resolvedVariables.monthlyRent || resolvedVariables.Monthly_Rent || '45000';
      const deposit = resolvedVariables.securityDeposit || resolvedVariables.Security_Deposit || '270000';
      const startDate = resolvedVariables.leaseStartDate || resolvedVariables.Lease_Start_Date || new Date().toISOString().split('T')[0];
      const city = resolvedVariables.Jurisdiction_City || resolvedVariables.jurisdictionCity || 'Bengaluru';

      const baseWizardHtml = langKey === DocumentLanguage.KN
        ? `<h1>ವಸತಿ ಮತ್ತು ವಾಣಿಜ್ಯ ಗುತ್ತಿಗೆ ಒಪ್ಪಂದ</h1>
<p>ಈ ಗುತ್ತಿಗೆ ಒಪ್ಪಂದವನ್ನು <strong>${startDate}</strong> ರಂದು <strong>${city}</strong> ನಲ್ಲಿ ಇವರ ನಡುವೆ ಬರೆಯಲಾಗಿದೆ:</p>
<p><strong>ಲೈಸರ್ (ಮಾಲೀಕರು):</strong> <strong>${landlord}</strong> ಮೊದಲ ಭಾಗದವರಾಗಿ;</p>
<p>ಮತ್ತು</p>
<p><strong>ಲೈಸಿ (ಬಾಡಿಗೆದಾರರು):</strong> <strong>${tenant}</strong> ಎರಡನೇ ಭಾಗದವರಾಗಿ.</p>
<h2>1. ಗುತ್ತಿಗೆಗೆ ನೀಡಿದ ಆವರಣ</h2>
<p>ಲೈಸರ್ <strong>${address}</strong> ನಲ್ಲಿರುವ ಆವರಣವನ್ನು ಗುತ್ತಿಗೆ ನೀಡಲು ಒಪ್ಪುತ್ತಾರೆ.</p>
<h2>2. ಅವಧಿ ಮತ್ತು ಬಾಡಿಗೆ</h2>
<p>ಮಾಸಿಕ ಬಾಡಿಗೆ <strong>₹${rent}</strong> ಮತ್ತು ಬಡ್ಡಿರಹಿತ ಮರುಪಾವತಿಸಬಹುದಾದ ಭದ್ರತಾ ಠೇವಣಿ <strong>₹${deposit}</strong>.</p>
<h2>3. ನ್ಯಾಯವ್ಯಾಪ್ತಿ</h2>
<p>ಈ ಒಪ್ಪಂದವು ಭಾರತದ ಕಾನೂನುಗಳ ಅನ್ವಯ ನಿರ್ವಹಿಸಲ್ಪಡುತ್ತದೆ ಮತ್ತು <strong>${city}</strong> ನ ನ್ಯಾಯಾಲಯಗಳು ಮಾತ್ರ ನ್ಯಾಯವ್ಯಾಪ್ತಿಯನ್ನು ಹೊಂದಿರುತ್ತವೆ.</p>`
        : `<h1>RESIDENTIAL & COMMERCIAL LEASE AGREEMENT</h1>
<p>This Lease Agreement is made and executed on <strong>${startDate}</strong> at <strong>${city}</strong> by and between:</p>
<p><strong>LESSOR (LANDLORD):</strong> <strong>${landlord}</strong> of the FIRST PART;</p>
<p>AND</p>
<p><strong>LESSEE (TENANT):</strong> <strong>${tenant}</strong> of the SECOND PART.</p>
<h2>1. DEMISED PREMISES</h2>
<p>The Lessor agrees to lease out the premises situated at <strong>${address}</strong>.</p>
<h2>2. TERM AND RENT</h2>
<p>Monthly rent of <strong>₹${rent}</strong> and interest-free refundable security deposit of <strong>₹${deposit}</strong>.</p>
<h2>3. JURISDICTION</h2>
<p>This agreement shall be governed by the laws of India and courts in <strong>${city}</strong> shall have jurisdiction.</p>`;

      if (compiledHtml.trim() === '{{__content__}}' || compiledHtml.trim() === '{{ __content__ }}' || compiledHtml.trim().startsWith('<!-- WIZARD_GENERATED') || template.id === 'tpl_house_rental' || template.id === AGREEMENT_OF_SALE_TEMPLATE_ID || template.id === RELEASE_DEED_TEMPLATE_ID) {
        compiledHtml = baseWizardHtml;
      } else {
        compiledHtml = compiledHtml.replace(/{{\s*__content__\s*}}/g, baseWizardHtml);
      }

      // Dynamically insert any approved custom variables clauses for wizard templates
      for (const v of variables as any[]) {
        try {
          const userVal = resolvedVariables[v.key] ?? v.defaultValue ?? '';
          let rawClause = v.clause;
          if (!rawClause || rawClause.trim() === '') {
            rawClause = `<p>${v.label}: <strong>{{${v.key}}}</strong></p>`;
          }
          const resolvedClause = rawClause.replace(new RegExp(`{{\\s*${v.key}\\s*}}`, 'g'), userVal !== '' ? `<strong>${userVal}</strong>` : '');
          const formattedClause = formatAsNumberedClause(resolvedClause);

          const strategy = v.insertionStrategy || 'SECTION_ANCHOR';
          const target = v.insertionTarget || 'Rent';

          try {
            compiledHtml = insertClause(compiledHtml, formattedClause, strategy, target);
          } catch (err1) {
            try {
              compiledHtml = insertClause(compiledHtml, formattedClause, 'SECTION_ANCHOR', 'Rent');
            } catch (err2) {
              try {
                compiledHtml = insertClause(compiledHtml, formattedClause, 'SECTION_ANCHOR', 'Term');
              } catch (err3) {
                compiledHtml = insertClause(compiledHtml, formattedClause, 'END_OF_DOCUMENT');
              }
            }
          }
        } catch (err) {
          console.warn(`Dynamic clause insertion failed on backend for ${v.key}:`, err);
        }
      }
    } else {
      // Replace all template variables with their resolved values
      for (const [k, v] of Object.entries(resolvedVariables)) {
        const regex = new RegExp(`{{\\s*${k}\\s*}}`, 'g');
        compiledHtml = compiledHtml.replace(regex, v !== '' ? `<strong>${v}</strong>` : '');
      }
    }

    // Now replace all other variables (including custom variables) in the compiled HTML
    for (const [k, v] of Object.entries(resolvedVariables)) {
      const regex = new RegExp(`{{\\s*${k}\\s*}}`, 'g');
      compiledHtml = compiledHtml.replace(regex, v !== '' ? `<strong>${v}</strong>` : '');
    }
  }

  if (template.id !== WILL_TEMPLATE_ID && template.id !== TRUST_DEED_TEMPLATE_ID && template.id !== MORTGAGE_DEED_TEMPLATE_ID) compiledHtml = renumberClauses(compiledHtml);

  // 6.2 Check for any remaining unresolved placeholders
  const unresolvedMatches = template.id === WILL_TEMPLATE_ID || template.id === TRUST_DEED_TEMPLATE_ID || template.id === MORTGAGE_DEED_TEMPLATE_ID ? [] : [...compiledHtml.matchAll(/{{\s*([a-zA-Z0-9_]+)\s*}}/g)];
  if (unresolvedMatches.length > 0) {
    const unresolvedKeys = [...new Set(unresolvedMatches.map(m => m[1]))];
    throw new AppError(
      `Validation error: Unresolved placeholders remain in template: ${unresolvedKeys.join(', ')}`,
      400
    );
  }

  // 7. Determine document title
  const defaultTitle = `${template.name.split(' ')[0]} - ${client.name}`;
  const title = data.title && data.title.trim() ? data.title.trim() : defaultTitle;

  // 8. Due date calculation
  const dueDate = data.dueDate
    ? new Date(data.dueDate)
    : new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);

  const safeContent = template.id === MORTGAGE_DEED_TEMPLATE_ID
    ? sanitizeCanonicalWizardHtml(compiledHtml, MORTGAGE_DEED_HTML_POLICY)
    : template.id === TRUST_DEED_TEMPLATE_ID
    ? sanitizeCanonicalWizardHtml(compiledHtml, TRUST_DEED_HTML_POLICY)
    : template.id === WILL_TEMPLATE_ID
      ? sanitizeCanonicalWizardHtml(compiledHtml, WILL_HTML_POLICY)
    : template.documentType === 'special_power_of_attorney'
    ? sanitizeSpecialPowerOfAttorneyHtml(compiledHtml)
    : template.id === AGREEMENT_OF_SALE_TEMPLATE_ID
      ? sanitizeAgreementOfSaleHtml(compiledHtml)
      : template.id === RELEASE_DEED_TEMPLATE_ID
        ? sanitizeReleaseDeedHtml(compiledHtml)
        : template.id === GIFT_DEED_TEMPLATE_ID
          ? sanitizeGiftDeedHtml(compiledHtml)
          : template.id === LEASE_AGREEMENT_TEMPLATE_ID
            ? sanitizeCanonicalWizardHtml(compiledHtml, LEASE_AGREEMENT_HTML_POLICY)
            : sanitizeHtml(compiledHtml);

  // 9. Execute generation transaction
  return generateDocumentTx({
    ...(data.intakePrefill ? { intakePrefill: data.intakePrefill, intakeActorRole: role } : {}),
    templateId: template.id,
    templateVersion: data.templateVersion || template.version,
    templateName: template.name,
    title,
    clientId: client.id,
    clientName: client.name,
    matterId: matter.id,
    authorId: userId,
    priority: (data.priority as TaskPriority) || TaskPriority.medium,
    dueDate,
    // Canonical wizard documents keep the complete source shell so the saved
    // draft and reopened editor match the compiler preview.
    content: safeContent,
    variables: template.id === TRUST_DEED_TEMPLATE_ID || template.id === MORTGAGE_DEED_TEMPLATE_ID
      ? { ...data.variables, __content__: safeContent }
      : data.variables,
    taskId: resolvedTaskId,
    organizationId,
    language: langKey
  });
};

/**
 * Saves a document draft checkpoint and snapshots an immutable DocumentVersion.
 * Enforces:
 *   - Document must exist in organization.
 *   - EMPLOYEE can only edit their own authored document.
 *   - Document cannot be edited if approved/locked.
 */
export const saveDraft = async (
  documentId: string,
  data: SaveDraftInput,
  userId: string,
  role: string,
  organizationId: string
) => {
  assertStaffRole(role);
  const doc = await prisma.legalDocument.findFirst({
    where: { id: documentId, organizationId }
  });
  if (!doc) {
    throw new AppError('Document not found.', 404);
  }

  // Employees may edit their own documents or documents assigned to them.
  // Once a client has rejected a release, only the currently assigned lawyer
  // may revise it; authorship alone must not bypass the assignment boundary.
  if (role === 'EMPLOYEE') {
    const assignedTask = await prisma.workflowTask.findFirst({
      where: { documentId: doc.id, organizationId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, assigneeId: true }
    });
    const isAssigned = assignedTask?.assigneeId === userId;
    const canEdit = doc.status === DocumentStatus.rejected
      ? isAssigned
      : doc.authorId === userId || isAssigned;
    if (!canEdit) {
      throw new AppError('Access denied. You can only edit documents you authored or that are assigned to you.', 403);
    }
  }

  // Sealed / locked check
  if (doc.lockedAt !== null || doc.status === DocumentStatus.approved) {
    throw new AppError('Document is approved and locked. Modifications are prohibited.', 422);
  }

  return saveDraftTx({
    ...(data.intakePrefill ? { intakePrefill: data.intakePrefill, intakeActorRole: role } : {}),
    documentId: doc.id,
    content: data.content,
    variables: data.variables,
    changeDescription: data.changeDescription || 'Saved draft version checkpoint.',
    authorId: userId,
    documentTitle: doc.title,
    organizationId,
    pageSetup: data.pageSetup
  });
};

/**
 * Restores a historical version snapshot.
 * Enforces:
 *   - Document must exist in organization.
 *   - EMPLOYEE can only restore their own authored document.
 *   - Blocked if document is approved/locked.
 *   - Preserves all historical versions; creates a new version checkpoint for the restore.
 */
export const restoreVersion = async (
  documentId: string,
  versionNumber: number,
  userId: string,
  role: string,
  organizationId: string
) => {
  assertStaffRole(role);
  const doc = await prisma.legalDocument.findFirst({
    where: { id: documentId, organizationId }
  });
  if (!doc) {
    throw new AppError('Document not found.', 404);
  }

  // Keep version restoration under the same author/assignee rules as saving.
  if (role === 'EMPLOYEE') {
    const assignedTask = await prisma.workflowTask.findFirst({
      where: { documentId: doc.id, organizationId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, assigneeId: true }
    });
    const isAssigned = assignedTask?.assigneeId === userId;
    const canRestore = doc.status === DocumentStatus.rejected
      ? isAssigned
      : doc.authorId === userId || isAssigned;
    if (!canRestore) {
      throw new AppError('Access denied. You can only restore versions on documents you authored or that are assigned to you.', 403);
    }
  }

  // Sealed / locked check
  if (doc.lockedAt !== null || doc.status === DocumentStatus.approved) {
    throw new AppError('Cannot restore version on approved and locked documents.', 422);
  }

  // Find target version snapshot
  const targetVersion = await prisma.documentVersion.findFirst({
    where: { documentId, versionNumber }
  });
  if (!targetVersion) {
    throw new AppError(`Version v${versionNumber} not found for this document.`, 404);
  }

  let restoredContent = targetVersion.content;
  let restoredVariablesState = targetVersion.variablesState;
  if (doc.templateId === WILL_TEMPLATE_ID) {
    if (!isCanonicalWillHtml(restoredContent)) {
      throw new AppError('Will version does not contain a valid canonical wizard document.', 422);
    }
    restoredContent = sanitizeCanonicalWizardHtml(restoredContent, WILL_HTML_POLICY);
  }

  if (doc.templateId === TRUST_DEED_TEMPLATE_ID) {
    if (!isCanonicalTrustDeedHtml(restoredContent)) {
      throw new AppError('Trust Deed version does not contain a valid canonical wizard document.', 422);
    }
    restoredContent = sanitizeCanonicalWizardHtml(restoredContent, TRUST_DEED_HTML_POLICY);
    const previousVariables = restoredVariablesState && typeof restoredVariablesState === 'object' && !Array.isArray(restoredVariablesState)
      ? restoredVariablesState as Record<string, unknown>
      : {};
    restoredVariablesState = { ...previousVariables, __content__: restoredContent };
  }

  return restoreVersionTx({
    documentId: doc.id,
    targetVersion: {
      versionNumber: targetVersion.versionNumber,
      content: restoredContent,
      variablesState: restoredVariablesState,
      pageSetup: targetVersion.pageSetup
    },
    authorId: userId,
    documentTitle: doc.title,
    organizationId
  });
};

// ─── Phase 7 Service Operations ───────────────────────────────────────────────

/**
 * Partner marks document as delivered to client.
 * Enforces:
 *   - Must be BOSS role.
 *   - Document must exist in organization and be in 'approved' status.
 *   - Linked tasks transition to 'completed'.
 */
export const deliverDocument = async (
  documentId: string,
  userId: string,
  userName: string,
  role: string,
  organizationId: string
) => {
  if (role !== 'BOSS') {
    throw new AppError('Access denied. Only Senior Partners can mark documents as delivered to clients.', 403);
  }

  const doc = await prisma.legalDocument.findFirst({
    where: { id: documentId, organizationId }
  });
  if (!doc) {
    throw new AppError('Document not found.', 404);
  }

  if (doc.status !== DocumentStatus.approved) {
    throw new AppError('Only approved and sealed documents can be marked as delivered.', 422);
  }

  return deliverDocumentTx({
    documentId: doc.id,
    documentTitle: doc.title,
    authorId: doc.authorId,
    userId,
    userName,
    organizationId
  });
};

/**
 * Renews an approved/expired document by cloning it into a new draft document.
 * Enforces:
 *   - Must be BOSS role.
 *   - Original document must exist in organization and be in 'approved' status.
 *   - Preserves original document and all its historical version records.
 */
export const renewDocument = async (
  documentId: string,
  data: RenewDocumentInput,
  userId: string,
  userName: string,
  role: string,
  organizationId: string
) => {
  if (role !== 'BOSS') {
    throw new AppError('Access denied. Only Senior Partners can initiate document renewals.', 403);
  }

  const doc = await prisma.legalDocument.findFirst({
    where: { id: documentId, organizationId },
    include: { template: true }
  });
  if (!doc) {
    throw new AppError('Document not found.', 404);
  }

  if (doc.status !== DocumentStatus.approved) {
    throw new AppError('Only approved and sealed documents can be renewed.', 422);
  }

  const renewalTitle = data.title && data.title.trim() ? data.title.trim() : `${doc.title} (Renewed)`;
  const dueDate = data.dueDate ? new Date(data.dueDate) : new Date(Date.now() + 14 * 24 * 60 * 1000);
  const mergedVariables = { ...(doc.variables as Record<string, string>), ...(data.variables || {}) };

  return renewDocumentTx({
    originalDocumentId: doc.id,
    templateId: doc.templateId,
    templateVersion: doc.template.version || doc.templateVersionAtGeneration,
    title: renewalTitle,
    clientId: doc.clientId,
    matterId: doc.matterId,
    authorId: userId,
    authorName: userName,
    priority: doc.priority,
    dueDate,
    content: doc.content,
    variables: mergedVariables,
    originalDocumentTitle: doc.title,
    organizationId
  });
};

/**
 * Returns documents with expiry dates and their calculated daysRemaining.
 */
export const listExpiringDocuments = async (
  userId: string,
  role: string,
  organizationId: string
) => {
  assertStaffRole(role);
  const authorIdFilter = role === 'BOSS' ? undefined : userId;
  const docs = await findExpiringDocuments(organizationId, authorIdFilter);

  return docs.map((doc: any) => {
    const expiryStatus = getExpiryStatus(doc.expiryDate);
    return {
      ...doc,
      expiryStatus
    };
  });
};

/**
 * Checks all active approved documents for upcoming expiry (<=30 days, <=7 days, or expired)
 * and dispatches notifications if not already notified.
 */
export const checkAndNotifyExpiries = async (organizationId: string) => {
  const docs = await prisma.legalDocument.findMany({
    where: {
      organizationId,
      status: DocumentStatus.approved,
      expiryDate: { not: null }
    }
  });

  let notificationsCreated = 0;

  for (const doc of docs) {
    const status = getExpiryStatus(doc.expiryDate);
    if (status.isExpired || status.isExpiringSoon30 || status.isExpiringSoon7) {
      // Check if unread notification already exists for this document
      const existingNotif = await prisma.notification.findFirst({
        where: {
          linkId: doc.id,
          type: 'expiry',
          read: false
        }
      });

      if (!existingNotif) {
        const title = status.isExpired
          ? 'Document Has Expired'
          : status.isExpiringSoon7
            ? 'Document Expiring in 7 Days'
            : 'Document Expiring in 30 Days';

        const message = `"${doc.title}" ${status.isExpired
            ? `expired on ${doc.expiryDate!.toISOString().split('T')[0]}.`
            : `will expire in ${status.daysRemaining} days on ${doc.expiryDate!.toISOString().split('T')[0]}.`
          }`;

        await prisma.notification.create({
          data: {
            userId: doc.authorId,
            title,
            message,
            type: 'expiry',
            linkId: doc.id
          }
        });
        notificationsCreated++;
      }
    }
  }

  return {
    checkedCount: docs.length,
    notificationsCreated
  };
};

/**
 * Deletes a document and resets any linked workflow tasks.
 * Enforces:
 *   - Must be BOSS role.
 *   - Document must exist in organization.
 */
export const deleteDocument = async (
  documentId: string,
  userId: string,
  role: string,
  organizationId: string
) => {
  if (role !== 'BOSS') {
    throw new AppError('Access denied. Only Senior Partners can delete documents.', 403);
  }

  const doc = await prisma.legalDocument.findFirst({
    where: { id: documentId, organizationId }
  });

  if (!doc) {
    throw new AppError('Document not found.', 404);
  }

  await deleteLegalDocumentTx(doc.id, organizationId, userId);

  return { success: true };
};

