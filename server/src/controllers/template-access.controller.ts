import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { effectiveTemplateAccess, getLawyerTemplateAccess, saveLawyerTemplateAccess } from '../services/template-access.service';

const input = z.object({ mode: z.enum(['ALL', 'SELECTED', 'NONE']), categoryKeys: z.array(z.string().min(1).max(300)).max(100), expectedRevision: z.number().int().min(0) }).strict();
export async function ownTemplateAccess(req: Request, res: Response, next: NextFunction) {
  try { const user = await effectiveTemplateAccess(req.user!.userId, req.user!.organizationId); res.json({ status: 'success', data: { templateAccessMode: user.templateAccessMode, templateCategoryKeys: user.templateCategoryKeys, templateAccessRevision: user.templateAccessRevision } }); } catch (e) { next(e); }
}
export async function readLawyerTemplateAccess(req: Request, res: Response, next: NextFunction) {
  try { res.json({ status: 'success', data: await getLawyerTemplateAccess(req.user!, req.params.id) }); } catch (e) { next(e); }
}
export async function writeLawyerTemplateAccess(req: Request, res: Response, next: NextFunction) {
  try { res.json({ status: 'success', data: await saveLawyerTemplateAccess(req.user!, req.params.id, input.parse(req.body)) }); } catch (e) { next(e); }
}
