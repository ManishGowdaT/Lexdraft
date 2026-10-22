import { Request, Response, NextFunction } from 'express';
import * as service from '../services/client-requests.service';

export const offerings = async (_req: Request, res: Response, next: NextFunction) => {
  try { res.json({ status: 'success', data: { offerings: await service.listPublishedOfferings() } }); } catch (e) { next(e); }
};
export const publishOffering = async (req: Request, res: Response, next: NextFunction) => {
  try { res.status(200).json({ status: 'success', data: { offering: await service.upsertOffering(req.user!, req.body) } }); } catch (e) { next(e); }
};
export const partnerCatalog = async (req: Request, res: Response, next: NextFunction) => {
  try { res.json({ status: 'success', data: { templates: await service.listPartnerCatalog(req.user!.organizationId) } }); } catch (e) { next(e); }
};
export const updatePartnerCatalogItem = async (req: Request, res: Response, next: NextFunction) => {
  try { res.json({ status: 'success', data: { template: await service.updatePartnerCatalogItem(req.user!.organizationId, req.params.templateId, req.body) } }); } catch (e) { next(e); }
};
export const createRequest = async (req: Request, res: Response, next: NextFunction) => {
  try { res.status(201).json({ status: 'success', data: { request: await service.submitRequest(req.user!, req.body) } }); } catch (e) { next(e); }
};
export const createPublicRequest = async (req: Request, res: Response, next: NextFunction) => {
  try { res.status(201).json({ status: 'success', data: { request: await service.submitPublicRequest(req.body) } }); } catch (e) { next(e); }
};
export const ownRequests = async (req: Request, res: Response, next: NextFunction) => {
  try { res.json({ status: 'success', data: { requests: await service.listOwnRequests(req.user!.userId, req.user!.organizationId) } }); } catch (e) { next(e); }
};
export const ownRequest = async (req: Request, res: Response, next: NextFunction) => {
  try { res.json({ status: 'success', data: { request: await service.getOwnRequest(req.params.id, req.user!.userId, req.user!.organizationId) } }); } catch (e) { next(e); }
};
export const updateOwnRequestAnswers = async (req: Request, res: Response, next: NextFunction) => {
  try { res.json({ status: 'success', data: { request: await service.updateOwnRequestAnswers(req.params.id, req.user!.userId, req.user!.organizationId, req.body.answers) } }); } catch (e) { next(e); }
};
export const partnerRequests = async (req: Request, res: Response, next: NextFunction) => {
  try { res.json({ status: 'success', data: { requests: await service.listPartnerRequests(req.user!.organizationId) } }); } catch (e) { next(e); }
};
export const reviewRequest = async (req: Request, res: Response, next: NextFunction) => {
  try { await service.reviewPartnerRequest(req.params.id, req.user!.organizationId, req.user!.userId, req.body.action, req.body.response, req.body.expectedIntakeRevision); res.json({ status: 'success' }); } catch (e) { next(e); }
};
export const convertRequest = async (req: Request, res: Response, next: NextFunction) => {
  try { res.json({ status: 'success', data: await service.convertPartnerRequest(req.params.id, req.user!.organizationId, req.user!.userId, req.body) }); } catch (e) { next(e); }
};
