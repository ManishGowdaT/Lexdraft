import path from 'path';

function safeSegment(value: string, label: string): string {
  const normalized = value.trim();
  if (!normalized || normalized === '.' || normalized === '..' || normalized.includes('/') || normalized.includes('\\')) {
    throw new Error(`Invalid storage ${label}.`);
  }
  return normalized;
}

function safeFilename(value: string): string {
  const filename = path.basename(value);
  if (filename !== value || !filename || filename === '.' || filename === '..') throw new Error('Invalid storage filename.');
  return filename;
}

export const storageKeys = {
  templateMaster(templateId: string): string {
    return `templates/${safeSegment(templateId, 'template id')}/master.pdf`;
  },
  templateMasked(templateId: string): string {
    return `templates/${safeSegment(templateId, 'template id')}/masked.pdf`;
  },
  templateAsset(templateId: string, filename: string): string {
    return `templates/${safeSegment(templateId, 'template id')}/assets/${safeFilename(filename)}`;
  },
  documentGenerated(documentId: string, version: number): string {
    if (!Number.isSafeInteger(version) || version < 1) throw new Error('Invalid document version.');
    return `documents/${safeSegment(documentId, 'document id')}/generated-v${version}.pdf`;
  },
  documentSealed(documentId: string): string {
    return `documents/${safeSegment(documentId, 'document id')}/sealed.pdf`;
  },
  documentAsset(documentId: string, filename: string): string {
    return `documents/${safeSegment(documentId, 'document id')}/assets/${safeFilename(filename)}`;
  }
};
