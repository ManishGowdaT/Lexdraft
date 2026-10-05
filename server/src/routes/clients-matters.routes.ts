import { Router } from 'express';
import { getClients, postClient, patchClient } from '../controllers/clients.controller';
import { getMatters, postMatter } from '../controllers/clients.controller';
import { authenticate } from '../middlewares/authenticate';
import { authorize, authorizeStaff } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import {
  createClientSchema,
  updateClientSchema,
  createMatterSchema
} from '../schemas/clients-matters-tasks.schemas';

const router = Router();
router.use(authenticate, authorizeStaff);

// ─── Clients ──────────────────────────────────────────────────────────────────

/**
 * GET /api/clients
 * Both roles can list clients.
 */
router.get('/clients', authenticate, getClients);

/**
 * POST /api/clients
 * Partners always can create clients; lawyers require the partner-managed
 * client-invitation permission enforced by the service.
 */
router.post('/clients', authenticate, validate(createClientSchema), postClient);

/**
 * PATCH /api/clients/:id
 * Only BOSS (Senior Partner) can update client email / details.
 */
router.patch('/clients/:id', authenticate, authorize('BOSS'), validate(updateClientSchema), patchClient);

// ─── Matters ──────────────────────────────────────────────────────────────────

/**
 * GET /api/matters
 * Both roles can list matters. Optional ?clientId= query filter.
 */
router.get('/matters', authenticate, getMatters);

/**
 * POST /api/matters
 * Partners always can create matters; lawyers require the partner-managed
 * client-invitation permission because client creation creates its default matter.
 */
router.post('/matters', authenticate, validate(createMatterSchema), postMatter);

export default router;
