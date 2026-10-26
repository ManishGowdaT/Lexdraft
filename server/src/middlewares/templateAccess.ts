import { Request, Response, NextFunction } from 'express';
import { assertTemplateAccess } from '../services/template-access.service';

export async function requireTemplateAccess(req: Request, _res: Response, next: NextFunction) {
  try {
    if (req.user!.role === 'EMPLOYEE') await assertTemplateAccess(req.user!.userId, req.user!.organizationId, req.params.id);
    next();
  } catch (e) { next(e); }
}
