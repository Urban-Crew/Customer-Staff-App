import { AxiosError } from '@ub/api-client';
import { describeFirebaseAuthError } from './firebasePhoneAuth';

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
