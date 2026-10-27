import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { errorHandler } from './middlewares/errorHandler';
import authRoutes from './routes/auth.routes';
import clientsMatterRoutes from './routes/clients-matters.routes';
import tasksRoutes from './routes/tasks.routes';
import templatesRoutes from './routes/templates.routes';
import customizationRequestsRoutes from './routes/customization-requests.routes';
import documentsRoutes from './routes/documents.routes';
import notificationsRoutes from './routes/notifications.routes';
import activityRoutes from './routes/activity.routes';
import analyticsRoutes from './routes/analytics.routes';
import clientApprovalRoutes from './routes/client-approval.routes';
import signatureRoutes from './routes/signature.routes';
import aiRoutes from './routes/ai.routes';
import invitationRoutes from './routes/invitation.routes';
import translationRoutes from './routes/translation.routes';
import clientRequestRoutes from './routes/client-requests.routes';
import clientIntakeRoutes from './routes/client-intake.routes';
import clientPortalRoutes from './routes/client-portal.routes';
import { AUTH_SESSION_BOUNDARY_HEADER } from '../../shared/authSessionBoundary';

const app = express();

// Trust Proxy Configuration for production reverse proxies (Render, Nginx, ALBs, Cloudflare, etc.)
// Use numeric value (1) instead of boolean true to satisfy express-rate-limit security validation
if (env.TRUST_PROXY === 'true' || env.TRUST_PROXY === '1') {
  app.set('trust proxy', 1);
} else if (env.TRUST_PROXY && env.TRUST_PROXY !== 'false') {
  const parsed = parseInt(env.TRUST_PROXY, 10);
  app.set('trust proxy', isNaN(parsed) ? env.TRUST_PROXY : parsed);
}

// Security Middlewares
app.use(helmet({ referrerPolicy: { policy: 'no-referrer' } }));

// Configure robust production CORS matching comma-separated origins, localhost in dev, or * wildcard
const allowedOrigins = env.ALLOWED_ORIGIN.split(',').map((o) => o.trim());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      // Email clients and some embedded browser views expose zero-login
      // client-review pages with an opaque origin. Those pages still pass the
      // review token and verification cookie to the server; rejecting the
      // literal `null` origin prevents delivery quotes, payment status, and
      // other client-review actions from working from email links.
      if (origin === 'null') return callback(null, true);
      const isAllowed =
        allowedOrigins.indexOf(origin) !== -1 ||
        allowedOrigins.includes('*') ||
        origin.endsWith('.vercel.app') ||
        origin.endsWith('.onrender.com') ||
        (env.NODE_ENV === 'development' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));

      if (isAllowed) {
        callback(null, true);
      } else {
        console.warn(`⚠️ CORS blocked request from origin: ${origin}`);
        callback(null, false);
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', AUTH_SESSION_BOUNDARY_HEADER,
      'X-Intake-Party-Scope', 'X-Intake-Party-Instance', 'X-Intake-Task-Id']
  })
);

// Configurable Rate Limiter (Bypassed in development mode & for signer links)
const limiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.NODE_ENV === 'development' ? 10000 : env.RATE_LIMIT_MAX,
  skip: (req) => env.NODE_ENV === 'development' || req.path.includes('/signatures/signer'),
  standardHeaders: true,
  legacyHeaders: false,
  message: { status: 'error', message: 'Too many requests, please try again later.' }
});
app.use('/api', limiter);

// Request Parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());



// Request logging must not persist bearer-like one-time tokens from legacy
// path-based links (password reset, invitations, and signer URLs).
morgan.token('safe-url', (req: express.Request) => {
  const url = req.originalUrl || req.url || '';
  return url
    .replace(/(reset-password\/validate\/)[^/?]+/gi, '$1[redacted]')
    .replace(/(reset-password\/)[^/?]+/gi, '$1[redacted]')
    .replace(/(invitations\/(?:validate|accept)\/)[^/?]+/gi, '$1[redacted]')
    .replace(/(signatures\/signer\/)[^/?]+/gi, '$1[redacted]')
    .replace(/(client\/intake-drafts\/)[^/?]+(\/document-extractions)/gi, '$1[redacted]$2')
    .replace(/(client\/requests\/)[^/?]+(\/intake-document-extractions)/gi, '$1[redacted]$2')
    .replace(/(partner\/)[^/?]+(\/document-extractions)/gi, '$1[redacted]$2')
    .replace(/(lawyer\/)[^/?]+(\/document-extractions)/gi, '$1[redacted]$2');
});
morgan.format('safe-combined', ':remote-addr - :remote-user [:date[clf]] ":method :safe-url HTTP/:http-version" :status :res[content-length] ":referrer" ":user-agent"');
morgan.format('safe-dev', ':method :safe-url :status :response-time ms - :res[content-length]');
app.use(morgan(env.NODE_ENV === 'development' ? 'safe-dev' : 'safe-combined'));

// Status / Health Check Checkpoint
app.get('/api/status', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    env: env.NODE_ENV,
  });
});

// --- API Routes ---
app.use('/api/auth', authRoutes);
// Mount explicit Client catalogue/request paths before the broad staff router
// registered at /api, which has a staff authentication middleware.
app.use('/api', clientIntakeRoutes);
app.use('/api', clientRequestRoutes);
app.use('/api', clientPortalRoutes);
// Public, one-time-token signer pages must run before the broad staff router.
// The signature router protects its internal endpoints individually; mounting
// it here keeps only its token-based signer endpoints available without JWT.
app.use('/api/signatures', signatureRoutes);
// Token-authenticated guest Client review routes must run before the broad
// Clients/Matters router, whose router-level middleware is staff-only and
// otherwise rejects unmatched /api/client-actions paths with 401.
app.use('/api/client-actions', clientApprovalRoutes);
app.use('/api', clientsMatterRoutes);
app.use('/api/tasks', tasksRoutes);
app.use('/api/templates', templatesRoutes);
app.use('/api/customization-requests', customizationRequestsRoutes);
app.use('/api/documents', documentsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/activity-logs', activityRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/invitations', invitationRoutes);
app.use('/api/translation', translationRoutes);

// 404 handler for unknown routes
app.use((req, res) => {
  res.status(404).json({
    status: 'error',
    message: `Cannot ${req.method} ${req.path}`
  });
});

// Global Error Handler (must be last)
app.use(errorHandler);

export default app;
