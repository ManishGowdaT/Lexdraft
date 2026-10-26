import app from './app';
import { env } from './config/env';
import { logger } from './middlewares/errorHandler';
import { prisma } from './lib/prisma';
import { Server } from 'http';
import { createTemplateProcessingWorker } from './services/templateProcessing.worker';
import { recoverPendingTemplateJobs } from './services/templateProcessing.queue';

let server: Server;
let templateWorker: ReturnType<typeof createTemplateProcessingWorker> | undefined;

export type StartupOptions = {
  server?: Server;
  onReady?: (application: typeof app) => void;
};

export async function startServer(options: StartupOptions = {}) {
  try {
    // Test database connection
    logger.info('Verifying database connection...');
    await prisma.$connect();
    logger.info('Database connection successfully established.');

    // Fail before accepting requests if the deployment skipped or could not
    // apply the additive self-pickup migration. This avoids serving document
    // queries whose generated Prisma client expects columns the DB lacks.
    try {
      await prisma.$queryRaw`SELECT "templateAccessMode", "templateCategoryKeys", "templateAccessRevision" FROM "User" LIMIT 0`;
      await prisma.$queryRaw`SELECT "pickupAddress", "pickupContactName", "pickupContactPhone", "pickupInstructions" FROM "DocumentDelivery" LIMIT 0`;
      await prisma.$queryRaw`SELECT "pickupAddress", "pickupContactName", "pickupContactPhone", "pickupInstructions" FROM "Organization" LIMIT 0`;
      await prisma.$queryRaw`SELECT "signingMode" FROM "SignatureRequest" LIMIT 0`;
      if (env.CLIENT_REQUESTS_ENABLED === 'true') {
        await prisma.$queryRaw`SELECT "intakeVersion" FROM "ClientServiceOffering" LIMIT 0`;
        await prisma.$queryRaw`SELECT "intakeSnapshot", "convertedTaskId", "catalogTemplateId", "claimTokenHash", "claimExpiresAt", "portalCanDecide", "portalCanPay" FROM "ClientRequest" LIMIT 0`;
        await prisma.$queryRaw`SELECT "clientCatalogVisibility", "clientIntakeFields", "clientIntakeVersion" FROM "LegalTemplate" LIMIT 0`;
        await prisma.$queryRaw`SELECT "relationshipVerifiedAt" FROM "ClientAccess" LIMIT 0`;
        await prisma.$queryRaw`SELECT "revokedAt" FROM "ClientMatterAccess" LIMIT 0`;
      }
      if (env.CLIENT_DOCUMENTS_ENABLED === 'true') {
        await prisma.$queryRaw`SELECT "decidedByUserId" FROM "ClientAgreementApproval" LIMIT 0`;
        await prisma.$queryRaw`SELECT "documentVersionId", "revokedAt" FROM "ClientDocumentRelease" LIMIT 0`;
        await prisma.$queryRaw`SELECT "canDecide", "canPay" FROM "ClientMatterAccess" LIMIT 0`;
      }
    } catch (migrationError) {
      logger.error('Database schema is missing a required application migration. Apply migrations to the intended database before starting the API.', migrationError);
      process.exit(1);
      return;
    }

    if (env.RUN_TEMPLATE_WORKER === 'true') {
      templateWorker = createTemplateProcessingWorker();
      const recovered = await recoverPendingTemplateJobs();
      logger.info('Template-processing worker started in the API process.');
      logger.info(`Recovered ${recovered} pending template-processing job(s).`);
    }

    const bindServer = () => {
      server = app.listen(env.PORT, '0.0.0.0', () => {
        logger.info(`🚀 LexDraft backend server successfully started on port ${env.PORT} [${env.NODE_ENV}]`);
      });

      server.on('error', async (error: any) => {
        if (error.code === 'EADDRINUSE') {
          logger.warn(`Port ${env.PORT} already in use. Auto-releasing port and retrying...`);
          try {
            const killPort = require('kill-port');
            await killPort(env.PORT);
            setTimeout(bindServer, 800);
          } catch (killError) {
            logger.error(`Could not auto-release port ${env.PORT}:`, killError);
            process.exit(1);
          }
        } else {
          logger.error('Server error:', error);
          process.exit(1);
        }
      });
    };

    if (options.server) {
      server = options.server;
      server.on('error', (error) => {
        logger.error('Server error:', error);
        process.exit(1);
      });
      options.onReady?.(app);
      logger.info(`🚀 LexDraft backend server successfully started on port ${env.PORT} [${env.NODE_ENV}]`);
    } else {
      bindServer();
    }
  } catch (error) {
    logger.error('Failed to start server due to database connection error:', error);
    process.exit(1);
  }
}

async function gracefulShutdown(signal: string) {
  logger.info(`Received ${signal}. Starting graceful shutdown...`);

  if (server) {
    if (typeof (server as any).closeAllConnections === 'function') {
      (server as any).closeAllConnections();
    }
    server.close(async () => {
      logger.info('Express HTTP server closed.');
      try {
        await templateWorker?.close();
        await prisma.$disconnect();
        logger.info('Database connection gracefully closed.');
        process.exit(0);
      } catch (err) {
        logger.error('Error during database disconnection:', err);
        process.exit(1);
      }
    });

    // If graceful shutdown takes too long, force exit
    setTimeout(() => {
      logger.error('Graceful shutdown timed out. Forcing exit.');
      process.exit(1);
    }, 10000);
  } else {
    process.exit(0);
  }
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

if (require.main === module) void startServer();
