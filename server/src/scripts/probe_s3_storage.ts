import { DeleteObjectCommand, ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3';
import { randomUUID } from 'crypto';
import { env } from '../config/env';
import { S3ObjectStorageProvider } from '../services/storage.service';

const probePrefix = 'lexdraft-probes/phase-1';

function createS3Client(): S3Client {
  const credentials = env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY
    ? { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY }
    : undefined;

  return new S3Client({
    region: env.S3_REGION,
    endpoint: env.S3_ENDPOINT,
    forcePathStyle: Boolean(env.S3_ENDPOINT),
    credentials
  });
}

async function run(): Promise<void> {
  if (env.STORAGE_DRIVER !== 's3') {
    throw new Error('Refusing to run: set STORAGE_DRIVER=s3 before using the S3 probe.');
  }
  if (!env.S3_BUCKET || !env.S3_REGION) {
    throw new Error('Refusing to run: S3_BUCKET and S3_REGION are required.');
  }

  const client = createS3Client();
  const filename = `${probePrefix}/${randomUUID()}.txt`;
  const payload = Buffer.from(`lexdraft-s3-phase-1-probe:${randomUUID()}`, 'utf8');
  let uploaded = false;

  try {
    // Proves ListBucket without enumerating or displaying existing object names.
    await client.send(new ListObjectsV2Command({ Bucket: env.S3_BUCKET, Prefix: probePrefix, MaxKeys: 0 }));

    const storage = new S3ObjectStorageProvider({
      bucket: env.S3_BUCKET,
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT,
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY
    });
    await storage.saveFile(filename, payload);
    uploaded = true;

    if (!await storage.fileExists(filename)) throw new Error('S3 existence verification failed for the provider test object.');

    const received = await storage.getFile(filename);
    if (!received.equals(payload)) throw new Error('S3 content verification failed: downloaded bytes differ from uploaded bytes.');

    await storage.deleteFile(filename);
    if (await storage.fileExists(filename)) throw new Error('S3 deletion verification failed: probe object still exists.');
    uploaded = false;
    console.log('S3 provider probe passed: list, upload, head, download, byte verification, and deletion succeeded.');
  } finally {
    if (uploaded) {
      try {
        await client.send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: filename }));
        console.log('S3 Phase 1 probe cleanup succeeded after an unsuccessful probe.');
      } catch (cleanupError) {
        console.error('S3 Phase 1 probe cleanup failed. Remove the probe object under lexdraft-probes/phase-1 manually.', cleanupError instanceof Error ? cleanupError.message : cleanupError);
      }
    }
  }
}

function safeErrorSummary(error: unknown): string {
  if (error instanceof Error) {
    const awsError = error as Error & { name?: string; $metadata?: { httpStatusCode?: number; requestId?: string } };
    const status = awsError.$metadata?.httpStatusCode ? ` (HTTP ${awsError.$metadata.httpStatusCode})` : '';
    return `${awsError.name || 'Error'}${status}: ${awsError.message || 'No message returned by the storage service.'}`;
  }
  return typeof error === 'string' ? error : 'Unknown non-error response from the storage service.';
}

run().catch((error) => {
  console.error('S3 Phase 1 probe failed:', safeErrorSummary(error));
  process.exitCode = 1;
});
