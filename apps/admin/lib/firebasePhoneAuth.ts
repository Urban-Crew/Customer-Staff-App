import {
  getAuth,
  getIdToken,
  PhoneAuthProvider,
  signInWithCredential,
  signOut,
  verifyPhoneNumber,
} from '@react-native-firebase/auth';

export interface PhoneVerification {
  verificationId: string;
  /** Empty code uses Android's instant credential. Null means manual entry. */
  autoCode: Promise<string | null>;
}

/** Open code entry on SMS dispatch while Android continues auto-retrieval. */
export function sendPhoneCode(phoneE164: string, forceResend = false): Promise<PhoneVerification> {
  return new Promise((resolve, reject) => {
    const listener = verifyPhoneNumber(getAuth(), phoneE164, forceResend);
    // Awaiting the listener alone waits for Android's auto-retrieval timeout.
    const autoCode = listener.then(
      (snapshot) => (snapshot.state === 'verified' ? (snapshot.code ?? '') : null),
      () => null,
    );
    listener.on('state_changed', (snapshot) => {
      if (snapshot.state === 'error') {
        reject(snapshot.error);
      } else {
        // Instant verification can arrive without a preceding sent event.
        resolve({ verificationId: snapshot.verificationId, autoCode });
      }
    });
  });
}

/**
 * Confirms the code with Firebase and returns a fresh Firebase ID token for
 * the backend to exchange for our own session. The Firebase session is
 * dropped right after — the backend's JWTs are the only session the app keeps.
 */
export async function confirmPhoneCode(verificationId: string, code: string): Promise<string> {
  const auth = getAuth();
  const { user } = await signInWithCredential(
    auth,
    PhoneAuthProvider.credential(verificationId, code),
  );
  try {
    return await getIdToken(user, true);
  } finally {
    signOut(auth).catch(() => {});
  }
}

const FIREBASE_ERRORS: Record<string, string> = {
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
