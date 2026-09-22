import { DocumentAsset, TemplateAsset } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { storage } from './storage.service';
import { storageKeys } from './storageKeys.service';

type TemplateAssetRecord = Pick<TemplateAsset, 'templateId' | 'filename' | 'data' | 'storageKey'>;
type DocumentAssetRecord = Pick<DocumentAsset, 'documentId' | 'filename' | 'data' | 'storageKey'>;

export async function readTemplateAsset(asset: TemplateAssetRecord): Promise<Buffer> {
  if (asset.storageKey) return storage.getFile(asset.storageKey);
  if (asset.data) return Buffer.from(asset.data);
  throw new Error(`Template asset has no readable storage source: ${asset.filename}`);
}

export async function readDocumentAsset(asset: DocumentAssetRecord): Promise<Buffer> {
  if (asset.storageKey) return storage.getFile(asset.storageKey);
  if (asset.data) return Buffer.from(asset.data);
  throw new Error(`Document asset has no readable storage source: ${asset.filename}`);
}

export async function saveTemplateAsset(params: {
  templateId: string;
  filename: string;
  contentType: string;
  data: Buffer | Uint8Array;
}): Promise<{ storageKey: string }> {
  const storageKey = storageKeys.templateAsset(params.templateId, params.filename);
  await storage.saveFile(storageKey, params.data);
  try {
    await prisma.templateAsset.upsert({
      where: { templateId_filename: { templateId: params.templateId, filename: params.filename } },
      create: { templateId: params.templateId, filename: params.filename, contentType: params.contentType, storageKey, data: null },
      update: { contentType: params.contentType, storageKey, data: null },
    });
  } catch (error) {
    await storage.deleteFile(storageKey).catch(() => undefined);
    throw error;
  }
  return { storageKey };
}

export async function saveDocumentAsset(params: {
  documentId: string;
  filename: string;
  contentType: string;
  data: Buffer | Uint8Array;
  storageKey?: string;
}): Promise<{ storageKey: string }> {
  const storageKey = params.storageKey || storageKeys.documentAsset(params.documentId, params.filename);
  await storage.saveFile(storageKey, params.data);
  try {
    await prisma.documentAsset.upsert({
      where: { documentId_filename: { documentId: params.documentId, filename: params.filename } },
      create: { documentId: params.documentId, filename: params.filename, contentType: params.contentType, storageKey, data: null },
      update: { contentType: params.contentType, storageKey, data: null },
    });
  } catch (error) {
    await storage.deleteFile(storageKey).catch(() => undefined);
    throw error;
  }
  return { storageKey };
}
