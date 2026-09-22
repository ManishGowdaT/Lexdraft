import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { PDFDocument, PDFFont, StandardFonts } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { prisma } from '../lib/prisma';
import { AppError } from '../middlewares/errorHandler';
import { storage } from './storage.service';
import { storageKeys } from './storageKeys.service';
import { SPECIAL_POWER_OF_ATTORNEY, SPECIAL_POWER_OF_ATTORNEY_FILL_FIELDS } from '../../../shared/specialPowerOfAttorney';
import { wrapTextLines } from '../../../shared/pdfPlacement';

const uuidForOrganization = (organizationId: string): string => {
  const bytes = crypto.createHash('sha256').update(`lexdraft:${organizationId}:${SPECIAL_POWER_OF_ATTORNEY.templateKey}`).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

async function readApprovedMaster(): Promise<Buffer> {
  const candidates = [
    path.resolve(process.cwd(), 'assets', SPECIAL_POWER_OF_ATTORNEY.masterFileName),
    path.resolve(process.cwd(), 'server', 'assets', SPECIAL_POWER_OF_ATTORNEY.masterFileName),
    path.resolve(__dirname, '..', '..', '..', 'assets', SPECIAL_POWER_OF_ATTORNEY.masterFileName),
    path.resolve(__dirname, '..', '..', '..', '..', 'assets', SPECIAL_POWER_OF_ATTORNEY.masterFileName),
  ];
  for (const candidate of candidates) {
    try { return await fs.readFile(candidate); } catch (error: any) { if (error?.code !== 'ENOENT') throw error; }
  }
  throw new AppError('The approved Special Power of Attorney master PDF is missing from the server build.', 500);
}

/** Blocks SPA text that would reflow a source line/paragraph or alter pagination. */
export async function assertSpecialPowerOfAttorneyValuesFit(values: Record<string, unknown>): Promise<void> {
  const fontDocument = await PDFDocument.create();
  fontDocument.registerFontkit(fontkit as any);
  const fonts = new Map<string, PDFFont>();
  for (const field of SPECIAL_POWER_OF_ATTORNEY_FILL_FIELDS) {
    const value = String(values[field.key] ?? '').trim();
    const occurrence = field.occurrences[0];
    const localFont = path.join('C:\\Windows\\Fonts', 'BOOKOS.TTF');
    const fontKey = await fs.access(localFont).then(() => localFont).catch(() => StandardFonts.TimesRoman);
    let font = fonts.get(fontKey);
    if (!font) {
      font = fontKey === StandardFonts.TimesRoman
        ? await fontDocument.embedFont(StandardFonts.TimesRoman)
        : await fontDocument.embedFont(await fs.readFile(fontKey), { subset: true });
      fonts.set(fontKey, font);
    }
    if (field.type === 'multiline') {
      const lines = wrapTextLines(value, occurrence.width, text => font!.widthOfTextAtSize(text, occurrence.fontSize));
      const sourceCapacity = Math.max(1, occurrence.sourceText.split(/\r?\n/).length);
      if (lines.length > sourceCapacity) throw new AppError(`${field.label} exceeds the approved source paragraph capacity. Shorten it; the legal layout will not be reflowed.`, 422);
    } else if (font.widthOfTextAtSize(value, occurrence.fontSize) > occurrence.width + 0.01) {
      throw new AppError(`${field.label} is too long for its approved source line. Shorten the value; the legal layout will not be reflowed.`, 422);
    }
  }
}

/** Idempotently registers the approved, tenant-scoped built-in SPA template as active. */
export async function ensureSpecialPowerOfAttorneyTemplate(organizationId: string): Promise<string> {
  const id = uuidForOrganization(organizationId);
  const master = await readApprovedMaster();
  const digest = crypto.createHash('sha256').update(master).digest('hex').toUpperCase();
  if (digest !== SPECIAL_POWER_OF_ATTORNEY.masterSha256) throw new AppError('The packaged Special Power of Attorney master failed its integrity check.', 500);
  const pdf = await PDFDocument.load(master);
  const pages = pdf.getPages();
  if (pages.length !== SPECIAL_POWER_OF_ATTORNEY.pageCount || pages.some(page => Math.abs(page.getWidth() - SPECIAL_POWER_OF_ATTORNEY.pageWidth) > 0.01 || Math.abs(page.getHeight() - SPECIAL_POWER_OF_ATTORNEY.pageHeight) > 0.01)) {
    throw new AppError('The packaged Special Power of Attorney master does not match the approved page dimensions.', 500);
  }

  const existing = await prisma.legalTemplate.findFirst({ where: { id, organizationId }, select: { id: true, processingStatus: true } });
  if (existing?.processingStatus === 'review_ready') {
    // The built-in SPA map is based on the supplied approved master, rather
    // than an uploaded template awaiting the generic mapping-review queue.
    // Promote only an earlier pending record for this deterministic template.
    await prisma.$transaction(async tx => {
      const variables = await tx.templateVariable.findMany({ where: { templateId: id }, select: { id: true } });
      if (variables.length) await tx.templateVariableOccurrence.updateMany({
        where: { templateVariableId: { in: variables.map(variable => variable.id) } },
        data: { requiresManualReview: false, reviewedByPartner: true, safeReplacementConfirmed: true },
      });
      await tx.legalTemplate.update({ where: { id }, data: { status: 'active', processingStatus: 'active' } });
    });
  }
  if (!existing) {
    try { await prisma.legalTemplate.create({ data: {
      id,
      organizationId,
      name: 'Special Power of Attorney',
      category: 'Litigation',
      description: 'Guided Special Power of Attorney based on the approved three-page master.',
      originalFileName: 'SPECIAL_POWER_OF_ATTORNEY_SANITIZED_TEMPLATE.pdf',
      contentTemplate: '{{__content__}}',
      version: SPECIAL_POWER_OF_ATTORNEY.version,
      usageCount: 0,
      status: 'active',
      documentType: SPECIAL_POWER_OF_ATTORNEY.documentType,
      processingStatus: 'active',
      masterPdfUrl: `/templates/${id}/pdf-asset?filename=template_${id}_master.pdf`,
      sections: { approvedMaster: { sha256: digest, pageCount: pages.length, pageWidth: pages[0].getWidth(), pageHeight: pages[0].getHeight(), coordinatesMeasuredFrom: 'approved PDF master' } },
      wizardSteps: ['execution', 'principal', 'attorney', 'case', 'property'],
      variables: { create: SPECIAL_POWER_OF_ATTORNEY_FILL_FIELDS.map(field => ({
        key: field.key,
        label: field.label,
        type: field.type === 'multiline' ? 'multiline' : 'text',
        options: [],
        required: field.required,
        section: field.section,
        stepOrder: field.stepOrder,
        detectionMethod: 'approved_master_coordinate_map',
        confidence: 1,
        occurrences: { create: field.occurrences.map(occurrence => ({
          page: occurrence.page, x: occurrence.x, y: occurrence.y, width: occurrence.width, height: occurrence.height,
          sourceText: occurrence.sourceText, fontName: occurrence.fontName, fontFamily: occurrence.fontFamily,
          fontSize: occurrence.fontSize, baselineY: occurrence.baselineY, lineHeight: occurrence.lineHeight,
          riskType: 'built_in_master_mapping', requiresManualReview: false, reviewedByPartner: true,
          safeReplacementConfirmed: true,
        })) },
      })) },
    } }); } catch (error: any) {
      if (error?.code !== 'P2002') throw error;
      const concurrent = await prisma.legalTemplate.findFirst({ where: { id, organizationId }, select: { id: true } });
      if (!concurrent) throw error;
    }
  }

  const storageKey = storageKeys.templateMaster(id);
  if (!await storage.fileExists(storageKey)) await storage.saveFile(storageKey, master);
  return id;
}
