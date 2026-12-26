export interface PhoneVerification {
  verificationId: string;
  /** Empty code uses Android's instant credential. Null means manual entry. */
  autoCode: Promise<string | null>;
}

const FIREBASE_ERRORS: Record<string, string> = {
  'auth/web-config-missing': 'Phone sign-in is not configured for this website.',
  'auth/unauthorized-domain': 'Phone sign-in is not enabled for this domain.',
  'auth/captcha-check-failed': 'Browser verification failed. Please try again.',
  'auth/invalid-phone-number': "That phone number doesn't look right.",
  'auth/invalid-verification-code': "That code didn't work — try again.",
  'auth/code-expired': 'That code has expired. Request a new one.',
  'auth/session-expired': 'That code has expired. Request a new one.',
  'auth/too-many-requests': "Too many attempts — you've hit the limit for now. Try again later.",
  'auth/quota-exceeded': 'We can’t send codes right now. Please try again later.',
  'auth/network-request-failed': 'No internet connection. Check your network and try again.',
  'auth/missing-client-identifier':
    'This device couldn’t be verified. Please update the app and retry.',
};

/** Maps a Firebase Auth error to a user-facing message, or null if it isn't one. */
export function describeFirebaseAuthError(err: unknown): string | null {
  const code = (err as { code?: unknown } | null)?.code;
  if (typeof code !== 'string' || !code.startsWith('auth/')) return null;
  return FIREBASE_ERRORS[code] ?? `Verification failed. Please try again. ${code}`;
}
