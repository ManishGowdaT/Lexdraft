import { spawn } from 'child_process';
import { createServer, RequestListener, Server } from 'http';
import path from 'path';

/**
 * Render entry point: expose a temporary 503 readiness gate while committed
 * Prisma migrations run. Render can detect the assigned port immediately,
 * but it will not route traffic until /api/status returns 2xx after the API
 * and database are ready. Keeping migrations in Node avoids shell and
 * working-directory differences between Render and local deployments.
 */
const prismaCli = path.resolve(process.cwd(), 'node_modules', 'prisma', 'build', 'index.js');
const port = Number(process.env.PORT || 5001);
let migration: ReturnType<typeof spawn> | undefined;
let shuttingDown = false;
let apiHandler: RequestListener | undefined;

const startupGate: Server = createServer((request, response) => {
  if (apiHandler) {
    apiHandler(request, response);
    return;
  }
  response.writeHead(503, {
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
    'Retry-After': '2'
  });
  response.end(JSON.stringify({ status: 'starting', message: 'LexDraft is preparing the service.' }));
});

const removeStartupSignalHandlers = () => {
  process.removeListener('SIGTERM', onStartupSignal);
  process.removeListener('SIGINT', onStartupSignal);
};

const stopStartup = (exitCode: number) => {
  if (shuttingDown) return;
  shuttingDown = true;
  startupGate.close(() => process.exit(exitCode));
  setTimeout(() => process.exit(exitCode), 5000).unref();
};

const onStartupSignal = (signal: NodeJS.Signals) => {
  if (shuttingDown) return;
  console.error(`Received ${signal} while the database migration startup gate was active.`);
  migration?.kill(signal);
  stopStartup(signal === 'SIGTERM' ? 143 : 130);
};

process.once('SIGTERM', onStartupSignal);
process.once('SIGINT', onStartupSignal);

startupGate.on('error', (error) => {
  console.error(`Unable to bind the startup readiness gate on port ${port}:`, error);
  removeStartupSignalHandlers();
  process.exit(1);
});

startupGate.listen(port, '0.0.0.0', () => {
  console.log(`Startup readiness gate listening on 0.0.0.0:${port}; returning 503 until migrations complete.`);
  migration = spawn(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    cwd: process.cwd(),
    env: process.env,
    stdio: 'inherit'
  });

  migration.on('error', (error) => {
    console.error('Unable to start Prisma migrations before the API:', error);
    removeStartupSignalHandlers();
    stopStartup(1);
  });

  migration.on('exit', (code, signal) => {
    if (shuttingDown) return;
    if (code !== 0 || signal) {
      console.error(`Prisma migrations did not complete (exit=${code}, signal=${signal || 'none'}). API startup cancelled.`);
      console.error('For the intake prerequisite failure, run npm run intake:migration:inspect from the server directory. P3009 needs verified migration recovery; restarting or changing feature flags will not clear it.');
      removeStartupSignalHandlers();
      stopStartup(code ?? 1);
      return;
    }

    console.log('Prisma migrations completed. Starting the API and database readiness checks.');
    removeStartupSignalHandlers();
    const { startServer } = require('./index') as typeof import('./index');
    void startServer({
      server: startupGate,
      onReady: (application) => {
        apiHandler = application;
      }
    });
  });
});
