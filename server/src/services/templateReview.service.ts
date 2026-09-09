import { VariableType } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError } from '../middlewares/errorHandler';

type ReviewVariableInput = {
  key: string;
  label: string;
  type: VariableType;
  required: boolean;
  section: string;
  stepOrder: number;
};

type OccurrenceInput = {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  sourceText: string;
};

type ReviewProgressInput = {
  variables: Array<ReviewVariableInput & { id: string }>;
};

async function ownedTemplate(templateId: string, organizationId: string) {
  const template = await prisma.legalTemplate.findFirst({
    where: { id: templateId, organizationId },
    include: {
      variables: { include: { occurrences: true }, orderBy: { stepOrder: 'asc' } },
      candidates: true,
    },
  });
  if (!template) throw new AppError('Template not found.', 404);
  return template;
}

function ensureReviewable(template: { processingStatus: string | null }): void {
  if (!['review_ready', 'manual_mapping_required'].includes(template.processingStatus || '')) {
    throw new AppError('Template is not ready for Partner Review.', 409);
  }
}

function validateOccurrence(input: OccurrenceInput): void {
  if (!Number.isInteger(input.page) || input.page < 1 || input.x < 0 || input.y < 0 || input.width <= 0 || input.height <= 0 || !input.sourceText.trim()) {
    throw new AppError('Invalid occurrence mapping.', 422);
  }
}

export async function getReviewTemplate(templateId: string, organizationId: string) {
  return ownedTemplate(templateId, organizationId);
}

export async function updateReviewVariable(
  templateId: string,
  variableId: string,
  organizationId: string,
  input: ReviewVariableInput,
) {
  const template = await ownedTemplate(templateId, organizationId);
  ensureReviewable(template);
  const variable = template.variables.find((item) => item.id === variableId);
  if (!variable) throw new AppError('Review variable not found.', 404);
  return prisma.templateVariable.update({
    where: { id: variableId },
    data: {
      key: input.key,
      label: input.label,
      type: input.type,
      required: input.required,
      section: input.section,
      stepOrder: input.stepOrder,
    },
    include: { occurrences: true },
  });
}

export async function saveReviewProgress(
  templateId: string,
  organizationId: string,
  editorId: string,
  input: ReviewProgressInput,
) {
  const template = await ownedTemplate(templateId, organizationId);
  ensureReviewable(template);
  const existingIds = new Set(template.variables.map((variable) => variable.id));
  if (input.variables.some((variable) => !existingIds.has(variable.id))) {
    throw new AppError('Review progress contains an unknown variable.', 422);
  }
  const keys = input.variables.map((variable) => variable.key);
  if (new Set(keys).size !== keys.length) throw new AppError('Review field keys must be unique.', 422);

  const changed = input.variables.some((incoming) => {
    const current = template.variables.find((variable) => variable.id === incoming.id);
    return !current || current.key !== incoming.key || current.label !== incoming.label ||
      current.type !== incoming.type || current.required !== incoming.required ||
      current.section !== incoming.section || current.stepOrder !== incoming.stepOrder;
  });

  return prisma.$transaction(async (tx) => {
    for (const variable of input.variables) {
      await tx.templateVariable.update({
        where: { id: variable.id },
        data: {
          key: variable.key,
          label: variable.label,
          type: variable.type,
          required: variable.required,
          section: variable.section,
          stepOrder: variable.stepOrder,
        },
      });
    }
    if (changed) {
      const [major, minor] = template.version.split('.').map(Number);
      const newVersion = `${major || 1}.${(minor ?? 0) + 1}`;
      const currentVars = await tx.templateVariable.findMany({
        where: { templateId },
        orderBy: { createdAt: 'asc' },
      });
      await tx.legalTemplate.update({ where: { id: templateId }, data: { version: newVersion } });
      await tx.templateVersion.create({
        data: {
          templateId,
          version: newVersion,
          variablesSnapshot: currentVars as any,
          versionText: template.contentTemplate,
          changeSummary: 'Partner Review progress saved.',
          editedById: editorId,
        },
      });
      await tx.activityLog.create({
        data: {
          userId: editorId,
          action: 'TEMPLATE_REVIEW_SAVED',
          entityType: 'template',
          entityId: templateId,
          entityName: template.name,
          details: `Partner Review changes saved as template version ${newVersion}.`,
          organizationId,
        },
      });
    }
    return tx.legalTemplate.findUniqueOrThrow({
      where: { id: templateId },
      include: { variables: { include: { occurrences: true }, orderBy: { stepOrder: 'asc' } }, candidates: true },
    });
  });
}

export async function updateReviewOccurrence(
  templateId: string,
  occurrenceId: string,
  organizationId: string,
  input: OccurrenceInput & { reviewedByPartner: boolean; safeReplacementConfirmed: boolean },
) {
  const template = await ownedTemplate(templateId, organizationId);
  ensureReviewable(template);
  const occurrence = template.variables.flatMap((variable) => variable.occurrences).find((item) => item.id === occurrenceId);
  if (!occurrence) throw new AppError('Review occurrence not found.', 404);
  validateOccurrence(input);
  return prisma.templateVariableOccurrence.update({
    where: { id: occurrenceId },
    data: {
      ...input,
      // A partner-confirmed mapping resolves the review gate. Edits remain
      // unresolved until the partner explicitly confirms them again.
      requiresManualReview: input.reviewedByPartner ? false : occurrence.requiresManualReview,
    },
  });
}

export async function manuallyMapCandidate(
  templateId: string,
  organizationId: string,
  candidateId: string,
  input: ReviewVariableInput,
) {
  const template = await ownedTemplate(templateId, organizationId);
  ensureReviewable(template);
  const candidate = template.candidates.find((item) => item.candidateId === candidateId);
  if (!candidate) throw new AppError('Candidate not found.', 404);
  if (!candidate.requiresManualMapping) throw new AppError('Candidate does not require manual mapping.', 409);
  const created = await prisma.$transaction(async (tx) => {
    const variable = await tx.templateVariable.create({
      data: {
        templateId, candidateId: candidate.candidateId, key: input.key, label: input.label, type: input.type,
        required: input.required, section: input.section, stepOrder: input.stepOrder,
        detectionMethod: 'partner_manual', confidence: 1, options: [],
        occurrences: { create: {
          page: candidate.page, x: candidate.x, y: candidate.y, width: candidate.width, height: candidate.height,
          sourceText: candidate.sourceText, riskType: 'partner_manual', requiresManualReview: true,
          fillColor: candidate.fillColor, fontName: candidate.fontName, fontFamily: (candidate as any).fontFamily,
          fontWeight: (candidate as any).fontWeight, fontStyle: (candidate as any).fontStyle,
          fontSize: candidate.fontSize, baselineY: candidate.baselineY, lineHeight: (candidate as any).lineHeight,
          lineMetrics: (candidate as any).lineMetrics,
          flowMetrics: (candidate as any).flowMetrics,
        } },
      }, include: { occurrences: true },
    });
    await tx.templateCandidate.update({ where: { id: candidate.id }, data: { classified: true, requiresManualMapping: false } });
    return variable;
  });
  return created;
}

export async function mergeReviewVariables(
  templateId: string,
  organizationId: string,
  variableIds: string[],
  input: ReviewVariableInput,
) {
  const template = await ownedTemplate(templateId, organizationId);
  ensureReviewable(template);
  const selected = template.variables.filter((variable) => variableIds.includes(variable.id));
  if (selected.length < 2) throw new AppError('Select at least two variables to merge.', 422);
  const occurrences = selected.flatMap((variable) => variable.occurrences).sort((a, b) => a.page - b.page || a.y - b.y || a.x - b.x);
  if (!occurrences.length) throw new AppError('Selected variables have no mapped occurrences.', 422);
  const primary = selected[0];
  const grouped = new Map<number, typeof occurrences>();
  for (const occurrence of occurrences) grouped.set(occurrence.page, [...(grouped.get(occurrence.page) || []), occurrence]);

  return prisma.$transaction(async (tx) => {
    await tx.templateVariable.deleteMany({ where: { id: { in: selected.slice(1).map((variable) => variable.id) } } });
    await tx.templateVariable.update({ where: { id: primary.id }, data: { ...input, candidateId: null } });
    await tx.templateVariableOccurrence.deleteMany({ where: { templateVariableId: primary.id } });
    for (const pageOccurrences of grouped.values()) {
      const x = Math.min(...pageOccurrences.map((item) => item.x));
      const y = Math.min(...pageOccurrences.map((item) => item.y));
      const right = Math.max(...pageOccurrences.map((item) => item.x + item.width));
      const bottom = Math.max(...pageOccurrences.map((item) => item.y + item.height));
      await tx.templateVariableOccurrence.create({
        data: {
          templateVariableId: primary.id,
          page: pageOccurrences[0].page,
          x, y, width: right - x, height: bottom - y,
          sourceText: pageOccurrences.map((item) => item.sourceText).join('\n'),
          fillColor: pageOccurrences[0].fillColor,
          fontName: pageOccurrences[0].fontName,
          fontFamily: (pageOccurrences[0] as any).fontFamily,
          fontWeight: (pageOccurrences[0] as any).fontWeight,
          fontStyle: (pageOccurrences[0] as any).fontStyle,
          fontSize: pageOccurrences[0].fontSize,
          baselineY: pageOccurrences[0].baselineY,
          lineHeight: (pageOccurrences[0] as any).lineHeight,
          lineMetrics: (pageOccurrences[0] as any).lineMetrics,
          flowMetrics: (pageOccurrences[0] as any).flowMetrics,
          riskType: 'partner_merged',
          requiresManualReview: true,
          reviewedByPartner: false,
          safeReplacementConfirmed: false,
        },
      });
    }
    await tx.legalTemplate.update({ where: { id: templateId }, data: { processingStatus: 'manual_mapping_required' } });
    return tx.legalTemplate.findUniqueOrThrow({ where: { id: templateId } });
  });
}

export async function splitReviewVariable(
  templateId: string,
  organizationId: string,
  variableId: string,
  splits: Array<ReviewVariableInput & OccurrenceInput>,
) {
  const template = await ownedTemplate(templateId, organizationId);
  ensureReviewable(template);
  const variable = template.variables.find((item) => item.id === variableId);
  if (!variable) throw new AppError('Review variable not found.', 404);
  if (variable.candidateId || variable.type === 'multiline' || variable.occurrences.some((occurrence) => occurrence.sourceText.includes('\n'))) {
    throw new AppError('Merged or multiline candidate fields must remain one indivisible variable.', 422);
  }
  if (splits.length < 2) throw new AppError('Provide at least two split fields.', 422);
  splits.forEach(validateOccurrence);
  const keys = splits.map((item) => item.key);
  if (new Set(keys).size !== keys.length) throw new AppError('Split field keys must be unique.', 422);

  return prisma.$transaction(async (tx) => {
    await tx.templateVariable.delete({ where: { id: variableId } });
    for (const split of splits) {
      const created = await tx.templateVariable.create({
        data: {
          templateId,
          key: split.key,
          label: split.label,
          type: split.type,
          required: split.required,
          section: split.section,
          stepOrder: split.stepOrder,
          detectionMethod: 'partner_split',
          confidence: 1,
          options: [],
        },
      });
      await tx.templateVariableOccurrence.create({
        data: {
          templateVariableId: created.id,
          page: split.page,
          x: split.x,
          y: split.y,
          width: split.width,
          height: split.height,
          sourceText: split.sourceText,
          riskType: 'partner_split',
          requiresManualReview: true,
          reviewedByPartner: false,
          safeReplacementConfirmed: false,
        },
      });
    }
    await tx.legalTemplate.update({ where: { id: templateId }, data: { processingStatus: 'manual_mapping_required' } });
    return tx.legalTemplate.findUniqueOrThrow({ where: { id: templateId } });
  });
}

/**
 * Repairs legacy partner-split rows without changing the extracted coordinates.
 * A merged candidate is one semantic field; its line fragments become one
 * occurrence per page with a union bounding box and preserved source text.
 */
async function collapseLegacySplitFamilies(templateId: string): Promise<void> {
  const variables = await prisma.templateVariable.findMany({
    where: { templateId, detectionMethod: 'partner_split' },
    include: { occurrences: true },
    orderBy: { createdAt: 'asc' },
  });
  const families = new Map<string, typeof variables>();
  for (const variable of variables) {
    const match = variable.key.match(/^(.*)Part\d+$/i);
    if (!match) continue;
    families.set(match[1], [...(families.get(match[1]) || []), variable]);
  }
  const repairable = [...families.values()].filter((family) => family.length > 1);
  if (!repairable.length) return;

  await prisma.$transaction(async (tx) => {
    for (const family of repairable) {
      const primary = [...family].sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }))[0];
      const others = family.filter((variable) => variable.id !== primary.id);
      const grouped = new Map<number, typeof primary.occurrences>();
      for (const variable of family) {
        for (const occurrence of variable.occurrences) {
          grouped.set(occurrence.page, [...(grouped.get(occurrence.page) || []), occurrence]);
        }
      }
      await tx.templateVariableOccurrence.deleteMany({ where: { templateVariableId: primary.id } });
      for (const [page, occurrences] of grouped) {
        const x = Math.min(...occurrences.map((item) => item.x));
        const y = Math.min(...occurrences.map((item) => item.y));
        const right = Math.max(...occurrences.map((item) => item.x + item.width));
        const bottom = Math.max(...occurrences.map((item) => item.y + item.height));
        await tx.templateVariableOccurrence.create({
          data: {
            templateVariableId: primary.id,
            page,
            x,
            y,
            width: right - x,
            height: bottom - y,
            sourceText: occurrences.sort((a, b) => a.y - b.y || a.x - b.x).map((item) => item.sourceText).join('\n'),
            riskType: 'partner_merged',
            requiresManualReview: occurrences.some((item) => item.requiresManualReview),
            reviewedByPartner: occurrences.every((item) => item.reviewedByPartner),
            safeReplacementConfirmed: occurrences.every((item) => item.safeReplacementConfirmed),
            hasNonWhiteBackground: occurrences.some((item) => item.hasNonWhiteBackground),
            isComplexBackground: occurrences.some((item) => item.isComplexBackground),
          },
        });
      }
      const baseKey = primary.key.replace(/Part\d+$/i, '');
      const baseLabel = primary.label.replace(/\s+—\s+Part\s+\d+$/i, '');
      await tx.templateVariable.update({
        where: { id: primary.id },
        data: { key: baseKey, label: baseLabel, type: 'multiline', candidateId: null, detectionMethod: 'partner_merged' },
      });
      await tx.templateVariable.deleteMany({ where: { id: { in: others.map((variable) => variable.id) } } });
    }
  });
}

export async function activateReviewedTemplate(templateId: string, organizationId: string, editorId: string) {
  let template = await ownedTemplate(templateId, organizationId);
  await collapseLegacySplitFamilies(templateId);
  template = await ownedTemplate(templateId, organizationId);
  if (template.processingStatus === 'active' && template.status === 'active') return template;
  ensureReviewable(template);
  if (!template.variables.length) throw new AppError('At least one reviewed variable is required.', 422);
  if (template.candidates.some((candidate) => candidate.requiresManualMapping)) {
    throw new AppError('Every unresolved candidate must be manually mapped before activation.', 422);
  }
  const invalid = template.variables.flatMap((variable) => variable.occurrences).filter((occurrence) =>
    occurrence.requiresManualReview || !occurrence.reviewedByPartner || (occurrence.riskType && !occurrence.safeReplacementConfirmed) ||
    occurrence.width <= 0 || occurrence.height <= 0 || !occurrence.sourceText.trim()
  );
  if (invalid.length) throw new AppError('All mapped occurrences must be reviewed and safety-confirmed before activation.', 422);
  // Persist the reviewed PDF as the same reusable document-model contract used
  // by manually saved templates. The immutable PDF asset remains the source;
  // this snapshot only records the reviewed fields and exact occurrences.
  const pdfDocumentModel = {
    version: 1,
    kind: 'pdf',
    source: {
      masterPdfUrl: template.masterPdfUrl,
      originalFileName: template.originalFileName,
    },
    fields: template.variables.map((variable) => ({
      id: variable.id,
      key: variable.key,
      label: variable.label,
      type: variable.type,
      required: variable.required,
      section: variable.section,
      stepOrder: variable.stepOrder,
      defaultValue: variable.defaultValue,
      options: variable.options,
      occurrences: variable.occurrences.map((occurrence) => ({
        id: occurrence.id,
        page: occurrence.page,
        x: occurrence.x,
        y: occurrence.y,
        width: occurrence.width,
        height: occurrence.height,
        sourceText: occurrence.sourceText,
        reviewedByPartner: occurrence.reviewedByPartner,
        riskType: occurrence.riskType,
        requiresManualReview: occurrence.requiresManualReview,
        safeReplacementConfirmed: occurrence.safeReplacementConfirmed,
        fillColor: occurrence.fillColor,
        fontName: occurrence.fontName,
        fontFamily: occurrence.fontFamily,
        fontWeight: occurrence.fontWeight,
        fontStyle: occurrence.fontStyle,
        fontSize: occurrence.fontSize,
        baselineY: occurrence.baselineY,
        lineHeight: occurrence.lineHeight,
        lineMetrics: occurrence.lineMetrics,
        flowMetrics: occurrence.flowMetrics,
      })),
    })),
  };
  return prisma.$transaction(async (tx) => {
    const activated = await tx.legalTemplate.update({
      where: { id: templateId },
      data: {
        processingStatus: 'active',
        status: 'active',
        processingError: null,
        wizardSteps: {
          extractionMethod: 'pdf',
          source: {
            masterPdfUrl: template.masterPdfUrl,
            filename: template.originalFileName,
          },
          documentModel: pdfDocumentModel,
          warnings: [],
        },
      },
    });
    await tx.activityLog.create({
      data: {
        userId: editorId,
        action: 'TEMPLATE_ACTIVATED',
        entityType: 'template',
        entityId: templateId,
        entityName: activated.name,
        details: 'PDF template activated after Partner Review validation.',
        organizationId,
      },
    });
    return activated;
  });
}
