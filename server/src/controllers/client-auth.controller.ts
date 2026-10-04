import { Request, Response, NextFunction } from 'express';
import { registerClientAccount, resendClientVerification, verifyClientEmail } from '../services/client-auth.service';

export async function registerClient(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await registerClientAccount(req.body);
    res.status(202).json({ status: 'success', message: result.message });
  } catch (error) { next(error); }
}

export async function verifyClient(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await verifyClientEmail(req.body.token);
    res.status(200).json({ status: 'success', message: 'Email verified. You can now sign in.' });
  } catch (error) { next(error); }
}

export async function resendClientVerificationEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await resendClientVerification(req.body.email);
    res.status(200).json({ status: 'success', message: 'If a pending Client account exists for that address, a verification email will be sent.' });
  } catch (error) { next(error); }
}
