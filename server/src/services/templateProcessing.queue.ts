import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';

export interface TemplateProcessingJob {
  templateId: string;
  organizationId: string;
}

let connection: IORedis | undefined;
let queue: Queue<TemplateProcessingJob> | undefined;

function getConnection(): IORedis {
  if (!env.REDIS_URL) throw new Error('Template processing queue is not configured: REDIS_URL is missing.');
  if (!connection) {
    connection = new IORedis(env.REDIS_URL, {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
    });
  }
  return connection;
}

export function getTemplateProcessingQueue(): Queue<TemplateProcessingJob> {
  if (!queue) {
    queue = new Queue<TemplateProcessingJob>(env.TEMPLATE_QUEUE_NAME, {
      connection: getConnection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5_000 },
        removeOnComplete: { age: 86_400, count: 1_000 },
        removeOnFail: { age: 604_800, count: 5_000 },
      },
    });
  }
  return queue;
}

export async function enqueueTemplateProcessing(job: TemplateProcessingJob): Promise<void> {
  await getTemplateProcessingQueue().add('process-template', job, {
    jobId: `template-${job.templateId}`,
  });
}

/** Free Render Key Value is intentionally ephemeral; recover durable pending work on boot. */
export async function recoverPendingTemplateJobs(): Promise<number> {
  if (!env.REDIS_URL) return 0;
  const templates = await prisma.legalTemplate.findMany({
    where: { processingStatus: { in: ['pending', 'processing'] } },
    select: { id: true, organizationId: true },
  });
  for (const template of templates) {
    await enqueueTemplateProcessing({ templateId: template.id, organizationId: template.organizationId });
  }
  return templates.length;
}

export async function closeTemplateProcessingQueue(): Promise<void> {
  await queue?.close();
  await connection?.quit();
  queue = undefined;
  connection = undefined;
}
