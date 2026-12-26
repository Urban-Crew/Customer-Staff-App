import { AxiosError } from '@ub/api-client';
import { describeFirebaseAuthError } from './firebasePhoneAuth';
import { createLogger } from './logger';

const log = createLogger('Auth');

/** Combines a dial code ("+91") and a national number ("9876543210") into E.164. */
export function toE164(countryCode: string, phone: string): string {
  const digits = `${countryCode}${phone}`.replace(/[^0-9+]/g, '');
  return digits.startsWith('+') ? digits : `+${digits}`;
}

/** Turns a failed Firebase phone-auth step or backend login call into a display message. */
export function describeOtpError(err: unknown): string {
  const firebase = describeFirebaseAuthError(err);
  if (firebase) return firebase;

  if (err instanceof AxiosError) {
    const message = (err.response?.data as { message?: string | string[] } | undefined)?.message;
    if (typeof message === 'string') return message;
    if (Array.isArray(message) && message.length > 0) return message[0];
    if (!err.response) return 'No internet connection. Check your network and try again.';
  }

  return 'Something went wrong. Please try again.';
}

export type AuthStep = 'send-code' | 'resend-code' | 'verify-code' | 'post-login';

/** "+919876543210" → "+91******3210": enough to tell attempts apart without logging the full number. */
function maskPhone(phone: string): string {
  return phone.length > 4
    ? `${phone.slice(0, 3)}${'*'.repeat(Math.max(phone.length - 7, 0))}${phone.slice(-4)}`
    : '****';
}

/**
 * Logs a failed login step with everything needed to debug it from Metro /
 * `adb logcat` / Xcode: Firebase error code + native details, or the backend's
 * HTTP status, endpoint and response body. Never logs the request body (it
 * carries the Firebase ID token) or the full phone number.
 */
export function logAuthError(step: AuthStep, err: unknown, context: { phone?: string } = {}) {
  const details: Record<string, unknown> = {
    step,
    shownToUser: describeOtpError(err),
  };
  if (context.phone) details.phone = maskPhone(context.phone);

  if (err instanceof AxiosError) {
    details.kind = 'backend';
    details.status = err.response?.status ?? 'no response';
    details.method = err.config?.method?.toUpperCase();
    details.url = `${err.config?.baseURL ?? ''}${err.config?.url ?? ''}`;
    details.axiosCode = err.code;
    details.response = err.response?.data;
    details.message = err.message;
  } else if (err && typeof err === 'object' && 'code' in err) {
    const e = err as {
      code?: unknown;
      message?: unknown;
      nativeErrorCode?: unknown;
      nativeErrorMessage?: unknown;
      userInfo?: unknown;
    };
    details.kind = 'firebase';
    details.code = e.code;
    details.message = e.message;
    details.nativeErrorCode = e.nativeErrorCode;
    details.nativeErrorMessage = e.nativeErrorMessage;
    details.userInfo = e.userInfo;
  } else {
    details.kind = 'unknown';
    details.message = err instanceof Error ? err.message : String(err);
    if (err instanceof Error) details.stack = err.stack;
  }

  log.error(`Login failed at ${step}`, details);
}
