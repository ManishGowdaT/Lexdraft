import fs from 'fs';
import path from 'path';
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { env } from '../config/env';
import { logger } from '../middlewares/errorHandler';
import { prisma } from '../lib/prisma';

export interface StorageProvider {
  saveFile(filename: string, data: Buffer | Uint8Array): Promise<string>;
  getFile(filename: string): Promise<Buffer>;
  deleteFile(filename: string): Promise<void>;
  fileExists(filename: string): Promise<boolean>;
  getPublicUrl(filename: string): string;
}

function templateAssetPath(filename: string): string | undefined {
  const normalized = filename.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  const nestedMatch = /^templates\/([0-9a-f-]{36})\/(master|masked)\.pdf$/i.exec(normalized);
  if (nestedMatch) {
    const canonicalFilename = `template_${nestedMatch[1]}_${nestedMatch[2]}.pdf`;
    return `/templates/${nestedMatch[1]}/pdf-asset?filename=${encodeURIComponent(canonicalFilename)}`;
  }
  const safeFilename = path.basename(normalized);
  const match = /^template_([0-9a-f-]{36})_(?:master|masked)\.pdf$/i.exec(safeFilename);
  if (!match) return undefined;
  return `/templates/${match[1]}/pdf-asset?filename=${encodeURIComponent(safeFilename)}`;
}

/**
 * Local disk storage provider used for development.
 */
export class LocalDiskStorageProvider implements StorageProvider {
  protected baseDir: string;

  constructor(customDir?: string) {
    this.baseDir = customDir || path.join(__dirname, '..', '..', 'exports');
    this.ensureDirectoryExists();
  }

  protected ensureDirectoryExists(): void {
    try {
      if (!fs.existsSync(this.baseDir)) {
        fs.mkdirSync(this.baseDir, { recursive: true });
      }
    } catch (err) {
      logger.error('Failed to create storage directory, falling back to local exports:', err);
      this.baseDir = path.join(__dirname, '..', '..', 'exports');
      if (!fs.existsSync(this.baseDir)) {
        fs.mkdirSync(this.baseDir, { recursive: true });
      }
    }
  }

  async saveFile(filename: string, data: Buffer | Uint8Array): Promise<string> {
    this.ensureDirectoryExists();
    const safeFilename = path.basename(filename);
    const targetPath = path.join(this.baseDir, safeFilename);
    await fs.promises.writeFile(targetPath, data);
    logger.info(`Storage: Saved file ${safeFilename} to disk (${this.baseDir})`);
    return templateAssetPath(safeFilename) || this.getPublicUrl(safeFilename);
  }

  async getFile(filename: string): Promise<Buffer> {
    const safeFilename = path.basename(filename);
    const targetPath = path.join(this.baseDir, safeFilename);
    return fs.promises.readFile(targetPath);
  }

  async deleteFile(filename: string): Promise<void> {
    const safeFilename = path.basename(filename);
    const targetPath = path.join(this.baseDir, safeFilename);
    if (fs.existsSync(targetPath)) {
      await fs.promises.unlink(targetPath);
      logger.info(`Storage: Deleted file ${safeFilename} from disk`);
    }
  }

  async fileExists(filename: string): Promise<boolean> {
    const safeFilename = path.basename(filename);
    const targetPath = path.join(this.baseDir, safeFilename);
    return fs.existsSync(targetPath);
  }

  getPublicUrl(filename: string): string {
    const safeFilename = path.basename(filename);
    return templateAssetPath(safeFilename) || `/exports/${safeFilename}`;
  }
}

/**
 * Production Persistent Disk Provider:
 * Writes to a dedicated persistent volume mount (e.g. Render Disk at /var/data/exports).
 */
export class PersistentDiskStorageProvider extends LocalDiskStorageProvider {
  constructor(mountPath?: string) {
    const targetPath = mountPath || (process.env.RENDER ? '/var/data/exports' : path.join(__dirname, '..', '..', 'exports'));
    super(targetPath);
  }
}

/**
 * Production S3/Cloudflare R2 Object Storage Provider:
 * Provides durable cloud-hosted storage for containerized/serverless environments.
 */
export class S3ObjectStorageProvider implements StorageProvider {
  private readonly bucket: string;
  private readonly client: S3Client;

  constructor(config: {
    bucket: string;
    region?: string;
    endpoint?: string;
    accessKeyId?: string;
    secretAccessKey?: string;
  }) {
    if (!config.bucket?.trim()) throw new Error('S3 storage requires a bucket name.');
    if (!config.region?.trim()) throw new Error('S3 storage requires a region.');

    this.bucket = config.bucket;
    this.client = new S3Client({
      region: config.region,
      endpoint: config.endpoint,
      forcePathStyle: Boolean(config.endpoint),
      credentials: config.accessKeyId && config.secretAccessKey
        ? { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey }
        : undefined
    });
  }

  async saveFile(filename: string, data: Buffer | Uint8Array): Promise<string> {
    const objectKey = safeS3ObjectKey(filename);
    await this.client.send(new PutObjectCommand({
      Bucket: this.bucket,
      Key: objectKey,
      Body: Buffer.from(data),
      ContentType: contentTypeFor(objectKey),
      CacheControl: 'private, no-store'
    }));
    logger.info(`Storage: Saved file ${objectKey} to S3`);
    return this.getPublicUrl(objectKey);
  }

  async getFile(filename: string): Promise<Buffer> {
    const objectKey = safeS3ObjectKey(filename);
    const response = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: objectKey }));
    if (!response.Body) throw new Error(`S3 object returned no content: ${objectKey}`);
    const chunks: Buffer[] = [];
    for await (const chunk of response.Body as AsyncIterable<Uint8Array>) {
      chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  async deleteFile(filename: string): Promise<void> {
    const objectKey = safeS3ObjectKey(filename);
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: objectKey }));
    logger.info(`Storage: Deleted file ${objectKey} from S3`);
  }

  async fileExists(filename: string): Promise<boolean> {
    const objectKey = safeS3ObjectKey(filename);
    try {
      await this.client.send(new HeadObjectCommand({ Bucket: this.bucket, Key: objectKey }));
      return true;
    } catch (error) {
      if (isS3ObjectMissing(error)) return false;
      throw error;
    }
  }

  getPublicUrl(filename: string): string {
    const objectKey = safeS3ObjectKey(filename);
    const templateUrl = templateAssetPath(objectKey);
    const safeFilename = path.basename(objectKey);
    return templateUrl || `/exports/${safeFilename}`;
  }
}

function safeS3ObjectKey(value: string): string {
  const normalized = value.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  if (!normalized || normalized.split('/').some((segment) => !segment || segment === '.' || segment === '..')) {
    throw new Error('Invalid S3 object key.');
  }
  return normalized;
}

function isS3ObjectMissing(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { name?: string; $metadata?: { httpStatusCode?: number } };
  return candidate.name === 'NotFound'
    || candidate.name === 'NoSuchKey'
    || candidate.$metadata?.httpStatusCode === 404;
}

function contentTypeFor(filename: string): string {
  switch (path.extname(filename).toLowerCase()) {
    case '.pdf': return 'application/pdf';
    case '.docx': return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case '.txt': return 'text/plain; charset=utf-8';
    case '.json': return 'application/json';
    case '.png': return 'image/png';
    case '.jpg':
    case '.jpeg': return 'image/jpeg';
    default: return 'application/octet-stream';
  }
}

/**
 * Render-free durable provider. Files are stored in PostgreSQL BYTEA rows so
 * the API and queue worker can read the same immutable PDF without a shared
 * filesystem. This is intentionally opt-in because the free database is only
 * 1 GB and expires after 30 days; production deployments should use object storage.
 */
export class DatabaseStorageProvider implements StorageProvider {
  private parse(filename: string):
    | { kind: 'template'; templateId: string; filename: string }
    | { kind: 'sealed-document'; documentId: string; filename: string } {
    const normalized = filename.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
    const nestedMatch = /^templates\/([0-9a-f-]{36})\/(master|masked)\.pdf$/i.exec(normalized);
    const safeFilename = nestedMatch
      ? `template_${nestedMatch[1]}_${nestedMatch[2]}.pdf`
      : path.basename(normalized);
    const match = /^template_([0-9a-f-]{36})_(.+)$/.exec(safeFilename);
    if (match) return { kind: 'template', templateId: match[1], filename: safeFilename };

    // Final signed agreements are stored under a document-scoped key. Keep
    // these bytes in DocumentAsset so they can be read by the existing
    // authenticated download and Client release routes when Render uses the
    // PostgreSQL-backed storage driver.
    const sealedMatch = /^documents\/([^/]+)\/sealed\.pdf$/i.exec(normalized);
    if (sealedMatch) {
      const documentId = sealedMatch[1];
      if (!documentId || documentId === '.' || documentId === '..') throw new Error('Invalid sealed document id.');
      return { kind: 'sealed-document', documentId, filename: `doc_${documentId}_sealed.pdf` };
    }

    throw new Error('Database storage supports template PDFs and sealed signed documents only.');
  }

  async saveFile(filename: string, data: Buffer | Uint8Array): Promise<string> {
    const parsed = this.parse(filename);
    if (parsed.kind === 'sealed-document') {
      const bytes = Buffer.from(data);
      await prisma.documentAsset.upsert({
        where: { documentId_filename: { documentId: parsed.documentId, filename: parsed.filename } },
        create: { documentId: parsed.documentId, filename: parsed.filename, contentType: 'application/pdf', data: bytes, storageKey: null },
        update: { contentType: 'application/pdf', data: bytes, storageKey: null },
      });
      return this.getPublicUrl(filename);
    }

    await prisma.templateAsset.upsert({
      where: { templateId_filename: { templateId: parsed.templateId, filename: parsed.filename } },
      create: { templateId: parsed.templateId, filename: parsed.filename, contentType: 'application/pdf', data: Buffer.from(data) },
      update: { data: Buffer.from(data), contentType: 'application/pdf' },
    });
    return this.getPublicUrl(parsed.filename);
  }

  async getFile(filename: string): Promise<Buffer> {
    const parsed = this.parse(filename);
    if (parsed.kind === 'sealed-document') {
      const asset = await prisma.documentAsset.findUnique({
        where: { documentId_filename: { documentId: parsed.documentId, filename: parsed.filename } },
        select: { data: true },
      });
      if (!asset) throw new Error(`Stored sealed document not found: ${parsed.filename}`);
      if (!asset.data) throw new Error(`Stored sealed document has no database bytes: ${parsed.filename}`);
      return Buffer.from(asset.data);
    }

    const asset = await prisma.templateAsset.findUnique({
      where: { templateId_filename: { templateId: parsed.templateId, filename: parsed.filename } },
      select: { data: true },
    });
    if (!asset) throw new Error(`Stored template asset not found: ${parsed.filename}`);
    if (!asset.data) throw new Error(`Stored template asset has no database bytes: ${parsed.filename}`);
    return Buffer.from(asset.data);
  }

  async deleteFile(filename: string): Promise<void> {
    const parsed = this.parse(filename);
    if (parsed.kind === 'sealed-document') {
      await prisma.documentAsset.deleteMany({ where: { documentId: parsed.documentId, filename: parsed.filename } });
      return;
    }
    await prisma.templateAsset.deleteMany({ where: { templateId: parsed.templateId, filename: parsed.filename } });
  }

  async fileExists(filename: string): Promise<boolean> {
    const parsed = this.parse(filename);
    if (parsed.kind === 'sealed-document') {
      const asset = await prisma.documentAsset.findUnique({
        where: { documentId_filename: { documentId: parsed.documentId, filename: parsed.filename } },
        select: { data: true },
      });
      return Boolean(asset?.data);
    }
    const count = await prisma.templateAsset.count({ where: { templateId: parsed.templateId, filename: parsed.filename } });
    return count > 0;
  }

  getPublicUrl(filename: string): string {
    const parsed = this.parse(filename);
    if (parsed.kind === 'sealed-document') return `/exports/${parsed.filename}`;
    return `/templates/${parsed.templateId}/pdf-asset?filename=${encodeURIComponent(parsed.filename)}`;
  }
}

/**
 * Factory creating storage provider based on environment configuration.
 */
export function createStorageProvider(): StorageProvider {
  if (env.STORAGE_DRIVER === 'persistent_disk') {
    return new PersistentDiskStorageProvider(env.STORAGE_PATH);
  }
  if (env.STORAGE_DRIVER === 's3' && env.S3_BUCKET) {
    return new S3ObjectStorageProvider({
      bucket: env.S3_BUCKET,
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT,
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY
    });
  }
  if (env.STORAGE_DRIVER === 'database') {
    return new DatabaseStorageProvider();
  }
  return new LocalDiskStorageProvider();
}

// Export singleton instance default to active environment driver
export const storage: StorageProvider = createStorageProvider();
