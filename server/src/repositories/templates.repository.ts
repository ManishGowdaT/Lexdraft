import { LegalTemplate, TemplateVariable, CustomizationRequest } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { CreateTemplateInput, UpdateTemplateInput, TemplateVariableInput } from '../schemas/templates.schemas';
import { getSectionId } from '../../../shared/localization/sections';

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function insertClause(
  contentTemplate: string,
  clause: string,
  strategy: 'SECTION_ANCHOR' | 'TEXT_ANCHOR' | 'REPLACE_EXISTING' | 'END_OF_DOCUMENT',
  target?: string
): string {
  if (strategy === 'END_OF_DOCUMENT') {
    return `${contentTemplate.trim()}\n${clause}`;
  }

  if (!target) {
    throw new Error(`Target anchor is required for strategy: ${strategy}`);
  }

  if (strategy === 'REPLACE_EXISTING') {
    const index = contentTemplate.indexOf(target);
    if (index === -1) {
      throw new Error(`Target anchor "${target}" not found in template.`);
    }
    return contentTemplate.replace(target, clause);
  }

  if (strategy === 'TEXT_ANCHOR') {
    const index = contentTemplate.indexOf(target);
    if (index === -1) {
      throw new Error(`Target anchor "${target}" not found in template.`);
    }
    const insertPos = index + target.length;
    return contentTemplate.substring(0, insertPos) + '\n' + clause + contentTemplate.substring(insertPos);
  }

  if (strategy === 'SECTION_ANCHOR') {
    const sectionId = getSectionId(target);
    const isLegacyTemplate = !contentTemplate.includes('data-section=');
    if (sectionId && !isLegacyTemplate) {
      // Priority 1: Match by data-section attribute
      const dataSectionRegex = new RegExp(`<(p|h[1-6])\\b[^>]*data-section="${escapeRegExp(sectionId)}"[^>]*>[\\s\\S]*?<\\/\\1>`, 'i');
      const dataMatch = contentTemplate.match(dataSectionRegex);
      if (dataMatch && dataMatch.index !== undefined) {
        const headingTag = dataMatch[0];
        const headingTagType = dataMatch[1].toLowerCase();
        const headingIndex = dataMatch.index;

        const searchStartIndex = headingIndex + headingTag.length;
        const restContent = contentTemplate.substring(searchStartIndex);
        
        let nextHeadingRegex;
        if (headingTagType.startsWith('h')) {
          nextHeadingRegex = new RegExp(`<h${headingTagType[1]}\\b[^>]*>`, 'i');
        } else {
          nextHeadingRegex = new RegExp(`<p class="section-heading"[^>]*>`, 'i');
        }
        
        const nextMatch = restContent.match(nextHeadingRegex);
        if (!nextMatch || nextMatch.index === undefined) {
          throw new Error(`Boundary error: Next heading not found after section "${target}".`);
        }

        const nextHeadingPos = searchStartIndex + nextMatch.index;
        return contentTemplate.substring(0, nextHeadingPos) + '\n' + clause + '\n' + contentTemplate.substring(nextHeadingPos);
      } else {
        // Safe fail: if a stable ID exists but is not found in the HTML, throw immediately (never fallback to fuzzy match)
        throw new Error(`Required section "${sectionId}" not found in template.`);
      }
    }

    // Priority 2: Fall back to legacy text matching only when no stable ID exists
    const escapedTarget = escapeRegExp(target);
    
    // 1. Try standard h1-h6 tags first (non-crossing regex)
    const openHnRegex = new RegExp(`<h([1-6])\\b[^>]*>(?:(?!<h[1-6])\\s)*?${escapedTarget}(?:(?!<\\/h\\1>)\\s)*?<\\/h\\1>`, 'i');
    let match = contentTemplate.match(openHnRegex);
    
    if (match && match.index !== undefined) {
      const headingTag = match[0];
      const headingLevel = match[1];
      const headingIndex = match.index;

      const searchStartIndex = headingIndex + headingTag.length;
      const restContent = contentTemplate.substring(searchStartIndex);
      
      const nextHeadingRegex = new RegExp(`<h${headingLevel}\\b[^>]*>`, 'i');
      const nextMatch = restContent.match(nextHeadingRegex);

      if (!nextMatch || nextMatch.index === undefined) {
        throw new Error(`Boundary error: Next heading of the same level (h${headingLevel}) not found after section "${target}".`);
      }

      const nextHeadingPos = searchStartIndex + nextMatch.index;
      return contentTemplate.substring(0, nextHeadingPos) + '\n' + clause + '\n' + contentTemplate.substring(nextHeadingPos);
    }

    // 2. Try paragraph-based wizard headings (non-crossing regex)
    const openPRegex = new RegExp(`<p class="section-heading"[^>]*>(?:(?!<p class="section-heading")[\\s\\S])*?${escapedTarget}(?:(?!<\\/p>)[\\s\\S])*?<\\/p>`, 'i');
    let pMatch = contentTemplate.match(openPRegex);
    let headingTag = "";
    let headingIndex = -1;

    if (pMatch && pMatch.index !== undefined) {
      headingTag = pMatch[0];
      headingIndex = pMatch.index;
    } else {
      // Flexible lookup: find all headings (h1-6 or paragraph-based) and perform a loose match
      const headings: { tag: string; text: string; index: number; type: 'hn' | 'p'; level?: string }[] = [];
      
      // Collect standard h1-6 headings
      const hnRegex = /<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi;
      let hMatch;
      while ((hMatch = hnRegex.exec(contentTemplate)) !== null) {
        headings.push({
          tag: hMatch[0],
          text: hMatch[2].replace(/<[^>]*>/g, '').trim(),
          index: hMatch.index,
          type: 'hn',
          level: hMatch[1]
        });
      }

      // Collect wizard paragraph headings
      const pRegex = /<p class="section-heading"[^>]*>([\s\S]*?)<\/p>/gi;
      let pHeadingMatch;
      while ((pHeadingMatch = pRegex.exec(contentTemplate)) !== null) {
        headings.push({
          tag: pHeadingMatch[0],
          text: pHeadingMatch[1].replace(/<[^>]*>/g, '').trim(),
          index: pHeadingMatch.index,
          type: 'p'
        });
      }

      if (headings.length > 0) {
        const cleanTarget = target.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
        const targetWords = cleanTarget.split(/\s+/).filter(w => w.length > 2 && w !== 'and' && w !== 'the');
        
        let bestMatch = null;
        let maxScore = 0;

        for (const h of headings) {
          const cleanHeading = h.text.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
          
          if (cleanTarget.includes(cleanHeading) || cleanHeading.includes(cleanTarget)) {
            bestMatch = h;
            break;
          }

          const headingWords = cleanHeading.split(/\s+/);
          let score = 0;
          targetWords.forEach(tw => {
            if (headingWords.includes(tw) || headingWords.some(hw => hw.includes(tw) || tw.includes(hw))) {
              score += 2;
            }
          });

          if (score > maxScore) {
            maxScore = score;
            bestMatch = h;
          }
        }

        const selectedHeading = bestMatch || headings[0];
        if (selectedHeading) {
          headingTag = selectedHeading.tag;
          headingIndex = selectedHeading.index;

          // If the best matched heading is h1-6, run same-level hn logic
          if (selectedHeading.type === 'hn' && selectedHeading.level) {
            const searchStartIndex = headingIndex + headingTag.length;
            const restContent = contentTemplate.substring(searchStartIndex);
            
            const nextHeadingRegex = new RegExp(`<h${selectedHeading.level}\\b[^>]*>`, 'i');
            const nextMatch = restContent.match(nextHeadingRegex);

            if (!nextMatch || nextMatch.index === undefined) {
              throw new Error(`Boundary error: Next heading of the same level (h${selectedHeading.level}) not found after section "${target}".`);
            }

            const nextHeadingPos = searchStartIndex + nextMatch.index;
            return contentTemplate.substring(0, nextHeadingPos) + '\n' + clause + '\n' + contentTemplate.substring(nextHeadingPos);
          }
        }
      }
    }

    if (headingIndex === -1) {
      throw new Error(`Target section heading containing "${target}" not found in template.`);
    }

    // Find the next heading after this heading
    const searchStartIndex = headingIndex + headingTag.length;
    const restContent = contentTemplate.substring(searchStartIndex);
    
    const nextHeadingRegex = new RegExp(`<p class="section-heading"[^>]*>`, 'i');
    const nextMatch = restContent.match(nextHeadingRegex);

    if (!nextMatch || nextMatch.index === undefined) {
      throw new Error(`Boundary error: Next heading not found after section "${target}".`);
    }

    const nextHeadingPos = searchStartIndex + nextMatch.index;
    return contentTemplate.substring(0, nextHeadingPos) + '\n' + clause + '\n' + contentTemplate.substring(nextHeadingPos);
  }

  throw new Error(`Unknown insertion strategy: ${strategy}`);
}

// ─── Shared include shapes ────────────────────────────────────────────────────

const templateFullInclude = {
  variables: {
    select: {
      id: true,
      key: true,
      label: true,
      type: true,
      required: true,
      section: true,
      stepOrder: true,
      detectionMethod: true,
      confidence: true,
      defaultValue: true,
      options: true,
      clause: true,
      insertionStrategy: true,
      insertionTarget: true,
      occurrences: {
        select: {
          id: true,
          page: true,
          x: true,
          y: true,
          width: true,
          height: true,
          sourceText: true,
          riskType: true,
          requiresManualReview: true,
          reviewedByPartner: true,
          safeReplacementConfirmed: true,
          hasNonWhiteBackground: true,
          isComplexBackground: true,
        },
        orderBy: { page: 'asc' as const },
      },
    },
    orderBy: { createdAt: 'asc' as const }
  },
  versions: {
    select: {
      id: true,
      version: true,
      versionText: true,
      variablesSnapshot: true,
      changeSummary: true,
      editedAt: true,
      editedBy: { select: { id: true, name: true } }
    },
    orderBy: { editedAt: 'desc' as const }
  },
  customizationRequests: {
    where: { status: 'pending' as const },
    select: {
      id: true,
      reason: true,
      status: true,
      customVariables: true,
      timestamp: true,
      requestedBy: { select: { id: true, name: true } }
    },
    orderBy: { timestamp: 'desc' as const }
  },
  _count: { select: { documents: true } }
} as const;

// ─── Read Operations ──────────────────────────────────────────────────────────

/**
 * Returns all templates for the organization.
 * Default: only active. Pass status=undefined for all.
 */
export const findAllTemplates = async (
  organizationId: string,
  status?: 'active' | 'inactive' | 'all'
) => {
  const where = status === 'all'
    ? { organizationId }
    : status === 'active' || !status
      ? {
          organizationId,
          status: 'active',
          OR: [{ masterPdfUrl: null }, { processingStatus: 'active' }],
        }
      : { organizationId, status };

  return prisma.legalTemplate.findMany({
    where,
    include: templateFullInclude,
    orderBy: { createdAt: 'desc' }
  });
};

/**
 * Returns a single template scoped to the organization.
 */
export const findTemplateById = async (
  id: string,
  organizationId: string
) => {
  return prisma.legalTemplate.findFirst({
    where: { id, organizationId },
    include: templateFullInclude
  });
};

/**
 * Returns version history for a template, newest first.
 */
export const findTemplateVersions = async (
  templateId: string,
  organizationId: string
) => {
  // First verify template belongs to org
  const template = await prisma.legalTemplate.findFirst({
    where: { id: templateId, organizationId },
    select: { id: true }
  });
  if (!template) return null;

  return prisma.templateVersion.findMany({
    where: { templateId },
    include: {
      editedBy: { select: { id: true, name: true } }
    },
    orderBy: { editedAt: 'desc' }
  });
};

// ─── Write Operations ─────────────────────────────────────────────────────────

/**
 * Creates a new template + initial version + variables in a single transaction.
 * Returns the full created template.
 */
export const createTemplate = async (
  data: CreateTemplateInput,
  createdById: string,
  organizationId: string
) => {
  return prisma.$transaction(async (tx) => {
    // 1. Create the template
    const template = await tx.legalTemplate.create({
      data: {
        name: data.name,
        category: data.category,
        description: data.description,
        originalFileName: data.originalFileName,
        contentTemplate: data.contentTemplate,
        version: '1.0',
        status: 'active',
        organizationId
      }
    });

    // 2. Create variables if provided
    if (data.variables && data.variables.length > 0) {
      await tx.templateVariable.createMany({
        data: data.variables.map((v) => ({
          templateId: template.id,
          key: v.key,
          label: v.label,
          type: v.type,
          required: v.required,
          defaultValue: v.defaultValue ?? null,
          options: v.options ?? []
        }))
      });
    }

    // 3. Create the initial v1.0 version history entry
    await tx.templateVersion.create({
      data: {
        templateId: template.id,
        version: '1.0',
        variablesSnapshot: (data.variables || []) as any,
        versionText: data.contentTemplate,
        changeSummary: 'Initial template creation.',
        editedById: createdById
      }
    });

    // 4. Return the full template with relations
    return tx.legalTemplate.findUniqueOrThrow({
      where: { id: template.id },
      include: templateFullInclude
    });
  });
};

/**
 * Edits an existing template.
 * - Increments the version string.
 * - Inserts a new immutable TemplateVersion snapshot of the NEW contentTemplate.
 * - Optionally replaces all variables (delete + re-create if provided).
 * - Runs atomically in a Prisma transaction.
 */
export const updateTemplate = async (
  template: LegalTemplate & { variables: TemplateVariable[] },
  updates: UpdateTemplateInput,
  editorId: string
) => {
  return prisma.$transaction(async (tx) => {
    // Compute new version string
    const [major, minor] = template.version.split('.').map(Number);
    const newVersion =
      updates.contentTemplate
        ? `${major + 1}.0`                         // content change → bump major
        : `${major}.${(minor ?? 0) + 1}`;          // metadata change → bump minor

    // 1. Update the template fields
    await tx.legalTemplate.update({
      where: { id: template.id },
      data: {
        ...(updates.name !== undefined && { name: updates.name }),
        ...(updates.category !== undefined && { category: updates.category }),
        ...(updates.description !== undefined && { description: updates.description }),
        ...(updates.contentTemplate !== undefined && { contentTemplate: updates.contentTemplate }),
        ...(updates.status !== undefined && { status: updates.status }),
        version: newVersion
      }
    });

    // 2. Replace variables if provided (delete all, re-create)
    if (updates.variables !== undefined) {
      await tx.templateVariable.deleteMany({ where: { templateId: template.id } });
      if (updates.variables.length > 0) {
        await tx.templateVariable.createMany({
          data: updates.variables.map((v) => ({
            templateId: template.id,
            key: v.key,
            label: v.label,
            type: v.type,
            required: v.required,
            defaultValue: v.defaultValue ?? null,
            options: v.options ?? []
          }))
        });
      }
    }

    // 3. Snapshot: store the current contentTemplate (post-update) as a new TemplateVersion
    const newContent = updates.contentTemplate ?? template.contentTemplate;
    const currentVars = await tx.templateVariable.findMany({
      where: { templateId: template.id },
      orderBy: { createdAt: 'asc' }
    });
    await tx.templateVersion.create({
      data: {
        templateId: template.id,
        version: newVersion,
        variablesSnapshot: currentVars as any,
        versionText: newContent,
        changeSummary: updates.changeSummary ?? 'Template updated.',
        editedById: editorId
      }
    });

    // 4. Return the updated template with all relations
    return tx.legalTemplate.findUniqueOrThrow({
      where: { id: template.id },
      include: templateFullInclude
    });
  });
};

// ─── Customization Requests ───────────────────────────────────────────────────

/**
 * Returns all pending customization requests for the organization.
 */
export const findAllCustomizationRequests = async (
  organizationId: string
) => {
  return prisma.customizationRequest.findMany({
    where: {
      template: { organizationId }
    },
    include: {
      template: { select: { id: true, name: true, version: true, category: true, documentType: true } },
      requestedBy: { select: { id: true, name: true } }
    },
    orderBy: { timestamp: 'desc' }
  });
};

/**
 * Creates a new customization request for a template.
 */
export const createCustomizationRequest = async (
  templateId: string,
  requestedById: string,
  reason: string,
  customVariables: TemplateVariableInput[]
) => {
  return prisma.customizationRequest.create({
    data: {
      templateId,
      requestedById,
      reason,
      customVariables: customVariables as object[],
      status: 'pending'
    },
    include: {
      template: { select: { id: true, name: true } },
      requestedBy: { select: { id: true, name: true } }
    }
  });
};

/**
 * Approves a customization request.
 * Atomically:
 *   1. Marks request as approved.
 *   2. Merges custom variables into the template (creates new TemplateVariable records).
 *   3. Increments template version (minor bump).
 *   4. Creates a TemplateVersion snapshot.
 *   5. Creates an ActivityLog entry.
 *   6. Creates a Notification for the requester.
 */
export const approveCustomizationRequest = async (
  request: CustomizationRequest & {
    template: LegalTemplate;
    requestedBy: { id: string; name: string };
  },
  approverId: string,
  approverName: string,
  organizationId: string
) => {
  return prisma.$transaction(async (tx) => {
    // 1. Mark request as approved
    await tx.customizationRequest.update({
      where: { id: request.id },
      data: { status: 'approved' }
    });

    // 2. Load the template content and apply clause insertions (skip static insert for wizard-based templates)
    let updatedContent = request.template.contentTemplate;
    const incomingVars = request.customVariables as any[];
    if (incomingVars && incomingVars.length > 0) {
      for (const v of incomingVars) {
        if (v.clause && v.insertionStrategy && !updatedContent.includes('{{__content__}}')) {
          updatedContent = insertClause(updatedContent, v.clause, v.insertionStrategy, v.insertionTarget);
        }
      }

      // 3. Merge variables into TemplateVariable
      await tx.templateVariable.createMany({
        data: incomingVars.map((v) => ({
          templateId: request.templateId,
          key: v.key,
          label: v.label,
          type: v.type,
          required: v.required ?? false,
          defaultValue: v.defaultValue ?? null,
          options: v.options ?? [],
          clause: v.clause ?? null,
          insertionStrategy: v.insertionStrategy ?? null,
          insertionTarget: v.insertionTarget ?? null
        }))
      });
    }

    // 4. Bump template minor version
    const [major, minor] = request.template.version.split('.').map(Number);
    const newVersion = `${major}.${(minor ?? 0) + 1}`;

    // 5. Update LegalTemplate's contentTemplate and version
    await tx.legalTemplate.update({
      where: { id: request.templateId },
      data: {
        version: newVersion,
        contentTemplate: updatedContent
      }
    });

    // 6. Snapshot all active variables for the new version
    const currentVars = await tx.templateVariable.findMany({
      where: { templateId: request.templateId },
      orderBy: { createdAt: 'asc' }
    });

    // 7. Create TemplateVersion snapshot
    await tx.templateVersion.create({
      data: {
        templateId: request.templateId,
        version: newVersion,
        variablesSnapshot: currentVars as any,
        versionText: updatedContent,
        changeSummary: `Customization approved: merged ${incomingVars.length} variable(s). Reason: ${request.reason}`,
        editedById: approverId
      }
    });

    // 5. Activity Log
    await tx.activityLog.create({
      data: {
        userId: approverId,
        action: 'Approved Customization Request',
        entityType: 'template',
        entityId: request.templateId,
        entityName: request.template.name,
        details: `Approved request by ${request.requestedBy.name}: ${request.reason}`,
        organizationId
      }
    });

    // 6. Notify the requester
    await tx.notification.create({
      data: {
        userId: request.requestedById,
        title: 'Customization Request Approved',
        message: `Your customization request for "${request.template.name}" has been approved by ${approverName}. The template now includes your suggested variables.`,
        type: 'customization',
        linkId: request.templateId
      }
    });

    // Return the updated template
    return tx.legalTemplate.findUniqueOrThrow({
      where: { id: request.templateId },
      include: templateFullInclude
    });
  });
};

/**
 * Rejects a customization request and notifies the requester.
 */
export const rejectCustomizationRequest = async (
  request: CustomizationRequest & {
    template: LegalTemplate;
    requestedBy: { id: string; name: string };
  },
  approverId: string,
  approverName: string,
  organizationId: string,
  rejectionNote?: string
) => {
  return prisma.$transaction(async (tx) => {
    // 1. Mark rejected
    await tx.customizationRequest.update({
      where: { id: request.id },
      data: { status: 'rejected' }
    });

    // 2. Activity log
    await tx.activityLog.create({
      data: {
        userId: approverId,
        action: 'Rejected Customization Request',
        entityType: 'template',
        entityId: request.templateId,
        entityName: request.template.name,
        details: rejectionNote
          ? `Rejected request by ${request.requestedBy.name}. Note: ${rejectionNote}`
          : `Rejected request by ${request.requestedBy.name}.`,
        organizationId
      }
    });

    // 3. Notify the requester
    await tx.notification.create({
      data: {
        userId: request.requestedById,
        title: 'Customization Request Rejected',
        message: rejectionNote
          ? `Your customization request for "${request.template.name}" was not approved. Note from ${approverName}: ${rejectionNote}`
          : `Your customization request for "${request.template.name}" was not approved by ${approverName}.`,
        type: 'customization',
        linkId: request.templateId
      }
    });

    return tx.customizationRequest.findUniqueOrThrow({
      where: { id: request.id },
      include: {
        template: { select: { id: true, name: true } },
        requestedBy: { select: { id: true, name: true } }
      }
    });
  });
};

/** Wraps a raw paragraph/clause text in standard numbered clause markup if it is not already wrapped. */
export function formatAsNumberedClause(clauseText: string): string {
  const trimmed = clauseText.trim();
  if (trimmed.includes('class="clause"') || trimmed.includes("class='clause'")) {
    return trimmed;
  }
  
  let innerText = trimmed;
  if (innerText.startsWith('<p>') && innerText.endsWith('</p>')) {
    innerText = innerText.substring(3, innerText.length - 4).trim();
  }
  
  return `<div class="clause"><span class="cnum"></span><span class="cbody">${innerText}</span></div>`;
}

/** Scans the final HTML document and dynamically re-numbers all main clauses sequentially. */
export function renumberClauses(html: string): string {
  let count = 1;
  return html.replace(/<span class="cnum">[\s\S]*?<\/span>/gi, () => {
    return `<span class="cnum">${count++}.</span>`;
  });
}
