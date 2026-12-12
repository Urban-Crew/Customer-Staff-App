import { Platform } from 'react-native';
import RazorpayCheckout, { type RazorpayErrorData } from 'react-native-razorpay';
import type { RazorpayPaymentIntent } from '@ub/shared-types';
import { createLogger } from './logger';

const log = createLogger('Payment');

export interface RazorpaySuccessPayload {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export type RazorpayResult =
  | { status: 'success'; payload: RazorpaySuccessPayload }
  | { status: 'cancelled' }
  | { status: 'failed'; message: string };

// Native SDK "user closed checkout" codes: Android Checkout.PAYMENT_CANCELED = 0, iOS = 2.
const CANCEL_CODE = Platform.OS === 'ios' ? 2 : 0;

function parseError(err: unknown): { code?: number; message: string; raw: unknown } {
  const e = (err ?? {}) as RazorpayErrorData;
  let description = e.error?.description ?? e.description;
  // Android sometimes sends the error object JSON-encoded inside `description`.
  if (typeof description === 'string' && description.trim().startsWith('{')) {
    try {
      const inner = JSON.parse(description) as { error?: { description?: string } };
      description = inner.error?.description ?? description;
    } catch {
      // keep the raw string
    }
  }
  return {
    code: typeof e.code === 'number' ? e.code : undefined,
    message: description || 'Payment failed. Please try again.',
    raw: err,
  };
}

/**
 * Opens the native Razorpay checkout (react-native-razorpay) for an order the
 * backend created. Resolves — never rejects — with success / cancelled / failed.
 */
export async function openRazorpayCheckout(
  intent: RazorpayPaymentIntent,
  prefill: { name?: string; contact?: string; email?: string },
): Promise<RazorpayResult> {
  try {
    const data = await RazorpayCheckout.open({
      key: intent.keyId,
      order_id: intent.orderId,
      amount: intent.amount,
      currency: intent.currency || 'INR',
      name: intent.businessName || 'UrbanCrew Healthcare',
      description: intent.description || 'Service booking',
      prefill: {
        name: prefill.name,
        email: prefill.email,
        contact: prefill.contact?.replace(/[^0-9+]/g, ''),
      },
      readonly: { contact: !!prefill.contact },
      theme: { color: '#000000' },
    });
    if (!data.razorpay_order_id || !data.razorpay_signature) {
      log.error('Razorpay success without order id / signature', {
        paymentId: data.razorpay_payment_id,
      });
      return {
        status: 'failed',
        message: 'Payment could not be confirmed. Please contact support.',
      };
    }
    return {
      status: 'success',
      payload: {
        razorpay_payment_id: data.razorpay_payment_id,
        razorpay_order_id: data.razorpay_order_id,
        razorpay_signature: data.razorpay_signature,
      },
    };
  } catch (err) {
    const { code, message, raw } = parseError(err);
    if (code === CANCEL_CODE || /cancel/i.test(message)) {
      log.info('Razorpay checkout cancelled by user', { orderId: intent.orderId });
      return { status: 'cancelled' };
    }
    log.error('Razorpay checkout failed', { orderId: intent.orderId, code, message, raw });
    return { status: 'failed', message };
  }
}
