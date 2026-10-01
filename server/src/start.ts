import { spawn } from 'child_process';
import path from 'path';

/**
 * Production entry point: apply committed Prisma migrations before importing
 * the API process. Keeping this in Node avoids shell/working-directory
 * differences between Render's Docker runtime and local Windows deployments.
 */
const prismaCli = path.resolve(process.cwd(), 'node_modules', 'prisma', 'build', 'index.js');
const migration = spawn(process.execPath, [prismaCli, 'migrate', 'deploy'], {
  cwd: process.cwd(),
  env: process.env,
  stdio: 'inherit'
});

migration.on('error', (error) => {
  console.error('Unable to start Prisma migrations before the API:', error);
  process.exit(1);
});

migration.on('exit', (code, signal) => {
  if (code !== 0) {
    console.error(`Prisma migrations did not complete (exit=${code}, signal=${signal || 'none'}). API startup cancelled.`);
    process.exit(code || 1);
  }
  if (signal) {
    console.error(`Prisma migrations were interrupted by ${signal}. API startup cancelled.`);
    process.exit(1);
  }
  require('./index');
});
