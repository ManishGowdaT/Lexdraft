import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  templateAsset: { upsert: vi.fn(), findUnique: vi.fn(), deleteMany: vi.fn(), count: vi.fn() },
  documentAsset: { upsert: vi.fn(), findUnique: vi.fn(), deleteMany: vi.fn() },
}));

vi.mock('../../server/src/lib/prisma', () => ({ prisma: mocks }));
vi.mock('../../server/src/config/env', () => ({ env: { STORAGE_DRIVER: 'database' } }));
vi.mock('../../server/src/middlewares/errorHandler', () => ({ logger: { info: vi.fn(), error: vi.fn() } }));

import { DatabaseStorageProvider } from '../../server/src/services/storage.service';

describe('DatabaseStorageProvider sealed signed documents', () => {
  const provider = new DatabaseStorageProvider();
  const key = 'documents/doc-123/sealed.pdf';
  const filename = 'doc_doc-123_sealed.pdf';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('stores the final signed PDF as a document asset and returns its legacy URL', async () => {
    const bytes = Buffer.from('%PDF signed content');

    await expect(provider.saveFile(key, bytes)).resolves.toBe(`/exports/${filename}`);

    expect(mocks.documentAsset.upsert).toHaveBeenCalledWith({
      where: { documentId_filename: { documentId: 'doc-123', filename } },
      create: { documentId: 'doc-123', filename, contentType: 'application/pdf', data: bytes, storageKey: null },
      update: { contentType: 'application/pdf', data: bytes, storageKey: null },
    });
    expect(mocks.templateAsset.upsert).not.toHaveBeenCalled();
  });

  it('reads and checks the sealed PDF through the same key used by signing and download routes', async () => {
    const bytes = Buffer.from('%PDF signed content');
    mocks.documentAsset.findUnique.mockResolvedValue({ data: bytes });

    await expect(provider.fileExists(key)).resolves.toBe(true);
    await expect(provider.getFile(key)).resolves.toEqual(bytes);
    expect(mocks.documentAsset.findUnique).toHaveBeenCalledWith({
      where: { documentId_filename: { documentId: 'doc-123', filename } },
      select: { data: true },
    });
  });

  it('deletes only the matching sealed document asset and rejects unsupported document keys', async () => {
    await provider.deleteFile(key);

    expect(mocks.documentAsset.deleteMany).toHaveBeenCalledWith({ where: { documentId: 'doc-123', filename } });
    await expect(provider.saveFile('documents/doc-123/generated-v1.pdf', Buffer.from('pdf')))
      .rejects.toThrow('Database storage supports template PDFs and sealed signed documents only.');
    expect(mocks.documentAsset.upsert).not.toHaveBeenCalled();
  });

  it('keeps existing template PDF storage behavior unchanged', async () => {
    const bytes = Buffer.from('%PDF template');

    await expect(provider.saveFile('templates/123e4567-e89b-12d3-a456-426614174000/master.pdf', bytes))
      .resolves.toBe('/templates/123e4567-e89b-12d3-a456-426614174000/pdf-asset?filename=template_123e4567-e89b-12d3-a456-426614174000_master.pdf');

    expect(mocks.templateAsset.upsert).toHaveBeenCalledWith({
      where: { templateId_filename: { templateId: '123e4567-e89b-12d3-a456-426614174000', filename: 'template_123e4567-e89b-12d3-a456-426614174000_master.pdf' } },
      create: { templateId: '123e4567-e89b-12d3-a456-426614174000', filename: 'template_123e4567-e89b-12d3-a456-426614174000_master.pdf', contentType: 'application/pdf', data: bytes },
      update: { data: bytes, contentType: 'application/pdf' },
    });
    expect(mocks.documentAsset.upsert).not.toHaveBeenCalled();
  });
});
