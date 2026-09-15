import crypto from 'crypto';
import { env } from '../config/env';
import { AppError } from '../middlewares/errorHandler';

const RAZORPAY_API = 'https://api.razorpay.com/v1';

function requireTestCredentials(): { keyId: string; keySecret: string } {
  if (env.RAZORPAY_MODE !== 'test' || !env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    throw new AppError('Razorpay Test Mode is not configured on the server.', 503);
  }
  if (!env.RAZORPAY_KEY_ID.startsWith('rzp_test_')) {
    throw new AppError('Only Razorpay Test Mode keys are accepted.', 503);
  }
  return { keyId: env.RAZORPAY_KEY_ID, keySecret: env.RAZORPAY_KEY_SECRET };
}

async function razorpayRequest<T>(path: string, init: RequestInit): Promise<T> {
  const { keyId, keySecret } = requireTestCredentials();
  const response = await fetch(`${RAZORPAY_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
      'Content-Type': 'application/json',
      ...(init.headers || {})
    }
  });
  const body = await response.json().catch(() => null) as any;
  if (!response.ok) {
    const message = body?.error?.description || body?.error?.reason || 'Razorpay Test Mode request failed.';
    throw new AppError(message, response.status >= 500 ? 502 : 422);
  }
  return body as T;
}

export interface RazorpayOrderResponse {
  id: string;
  entity: 'order';
  amount: number;
  currency: string;
  status: string;
  receipt?: string;
}

export interface RazorpayPaymentResponse {
  id: string;
  order_id: string;
  status: string;
  amount: number;
  currency: string;
}

export async function createTestOrder(params: {
  amountPaise: number;
  currency: string;
  receipt: string;
  notes: Record<string, string>;
}): Promise<RazorpayOrderResponse> {
  if (!Number.isSafeInteger(params.amountPaise) || params.amountPaise <= 0) {
    throw new AppError('Payment amount must be a positive integer in paise.', 422);
  }
  return razorpayRequest<RazorpayOrderResponse>('/orders', {
    method: 'POST',
    body: JSON.stringify({
      amount: params.amountPaise,
      currency: params.currency,
      receipt: params.receipt.slice(0, 40),
      notes: params.notes
    })
  });
}

export async function fetchTestPayment(paymentId: string): Promise<RazorpayPaymentResponse> {
  if (!/^pay_[A-Za-z0-9]+$/.test(paymentId)) throw new AppError('Invalid Razorpay payment identifier.', 422);
  return razorpayRequest<RazorpayPaymentResponse>(`/payments/${encodeURIComponent(paymentId)}`, { method: 'GET' });
}

export function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string): boolean {
  const { keySecret } = requireTestCredentials();
  const expected = crypto.createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest();
  const received = Buffer.from(signature, 'hex');
  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
}
