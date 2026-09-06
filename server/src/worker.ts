import { createTemplateProcessingWorker } from './services/templateProcessing.worker';
import { prisma } from './lib/prisma';
import { logger } from './middlewares/errorHandler';

const worker = createTemplateProcessingWorker();

async function shutdown(signal: string): Promise<void> {
  logger.info(`Received ${signal}; stopping template worker.`);
  await worker.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

logger.info('LexDraft template-processing worker started.');
