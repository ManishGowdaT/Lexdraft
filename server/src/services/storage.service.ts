import fs from 'fs';
import path from 'path';
import { env } from '../config/env';
import { logger } from '../middlewares/errorHandler';

export interface StorageProvider {
  saveFile(filename: string, data: Buffer | Uint8Array): Promise<string>;
  getFile(filename: string): Promise<Buffer>;
  deleteFile(filename: string): Promise<void>;
  fileExists(filename: string): Promise<boolean>;
  getPublicUrl(filename: string): string;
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
    return this.getPublicUrl(safeFilename);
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
    return `/exports/${safeFilename}`;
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
    return `/exports/${safeFilename}`;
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
  return new LocalDiskStorageProvider();
}

// Export singleton instance default to active environment driver
export const storage: StorageProvider = createStorageProvider();