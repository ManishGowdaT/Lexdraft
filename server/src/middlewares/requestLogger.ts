import express from 'express';
import morgan from 'morgan';
import { sanitizeRequestUrl } from '../utils/logSanitizer';

export function createSafeRequestLogger(environment: string, stream: NodeJS.WritableStream = process.stdout) {
  const tokenName = `safe-url-${environment}`;
  morgan.token(tokenName, (req: express.Request) => sanitizeRequestUrl(req.originalUrl || req.url || '/'));
  const format = environment === 'development'
    ? `:method :${tokenName} :status :response-time ms - :res[content-length]`
    : `:remote-addr [:date[clf]] ":method :${tokenName} HTTP/:http-version" :status :res[content-length]`;
  return morgan(format, { stream });
}
