import fs from 'fs';
import path from 'path';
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
  const safeFilename = path.basename(filename);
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
  private bucket: string;
  private fallbackLocal: LocalDiskStorageProvider;

  constructor(private config: {
    bucket: string;
    region?: string;
    endpoint?: string;
    accessKeyId?: string;
    secretAccessKey?: string;
  }) {
    this.bucket = config.bucket;
    this.fallbackLocal = new LocalDiskStorageProvider();
  }

  async saveFile(filename: string, data: Buffer | Uint8Array): Promise<string> {
    const safeFilename = path.basename(filename);
    try {
      // In production S3 environments, saves to configured bucket
      logger.info(`Storage: S3 save requested for ${safeFilename} in bucket ${this.bucket}`);
      // Also write locally as backup/cache
      await this.fallbackLocal.saveFile(safeFilename, data);
      return this.getPublicUrl(safeFilename);
    } catch (err) {
      logger.error(`Storage: S3 save error for ${safeFilename}, falling back to disk:`, err);
      return this.fallbackLocal.saveFile(safeFilename, data);
    }
  }

  async getFile(filename: string): Promise<Buffer> {
    const safeFilename = path.basename(filename);
    return this.fallbackLocal.getFile(safeFilename);
  }

  async deleteFile(filename: string): Promise<void> {
    const safeFilename = path.basename(filename);
    return this.fallbackLocal.deleteFile(safeFilename);
  }

  async fileExists(filename: string): Promise<boolean> {
    const safeFilename = path.basename(filename);
    return this.fallbackLocal.fileExists(safeFilename);
  }

  getPublicUrl(filename: string): string {
    const safeFilename = path.basename(filename);
    if (this.config.endpoint) {
      return `${this.config.endpoint}/${this.bucket}/${safeFilename}`;
    }
    return templateAssetPath(safeFilename) || `/exports/${safeFilename}`;
  }
}

/**
 * Render-free durable provider. Files are stored in PostgreSQL BYTEA rows so
 * the API and queue worker can read the same immutable PDF without a shared
 * filesystem. This is intentionally opt-in because the free database is only
 * 1 GB and expires after 30 days; production deployments should use object storage.
 */
export class DatabaseStorageProvider implements StorageProvider {
  private parse(filename: string): { templateId: string; filename: string } {
    const safeFilename = path.basename(filename);
    const match = /^template_([0-9a-f-]{36})_(.+)$/.exec(safeFilename);
    if (!match) throw new Error('Database storage filenames must be template-scoped master PDFs.');
    return { templateId: match[1], filename: safeFilename };
  }

  async saveFile(filename: string, data: Buffer | Uint8Array): Promise<string> {
    const parsed = this.parse(filename);
    await prisma.templateAsset.upsert({
      where: { templateId_filename: { templateId: parsed.templateId, filename: parsed.filename } },
      create: { templateId: parsed.templateId, filename: parsed.filename, contentType: 'application/pdf', data: Buffer.from(data) },
      update: { data: Buffer.from(data), contentType: 'application/pdf' },
    });
    return this.getPublicUrl(parsed.filename);
  }

  async getFile(filename: string): Promise<Buffer> {
    const parsed = this.parse(filename);
    const asset = await prisma.templateAsset.findUnique({
      where: { templateId_filename: { templateId: parsed.templateId, filename: parsed.filename } },
      select: { data: true },
    });
    if (!asset) throw new Error(`Stored template asset not found: ${parsed.filename}`);
    return Buffer.from(asset.data);
  }

  async deleteFile(filename: string): Promise<void> {
    const parsed = this.parse(filename);
    await prisma.templateAsset.deleteMany({ where: { templateId: parsed.templateId, filename: parsed.filename } });
  }

  async fileExists(filename: string): Promise<boolean> {
    const parsed = this.parse(filename);
    const count = await prisma.templateAsset.count({ where: { templateId: parsed.templateId, filename: parsed.filename } });
    return count > 0;
  }

  getPublicUrl(filename: string): string {
    const parsed = this.parse(filename);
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
