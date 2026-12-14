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
  /**
   * Android only: Google Play services verified the number without the user
   * typing anything (instant verification / SMS auto-retrieval). The code may
   * be null then — the native module keeps the credential, so confirming with
   * an empty code still works.
   */
  autoVerified: boolean;
  autoCode: string | null;
}

type AutoVerifiedListener = (verification: PhoneVerification) => void;

const autoVerifiedListeners = new Set<AutoVerifiedListener>();
let pendingAutoVerification: PhoneVerification | null = null;

/**
 * Subscribes to delayed Android SMS auto-verification events that arrive after
 * `sendPhoneCode` has already resolved on `sent` and navigated to the OTP screen.
 */
export function subscribeAutoVerified(listener: AutoVerifiedListener): () => void {
  autoVerifiedListeners.add(listener);
  if (pendingAutoVerification) {
    const buffered = pendingAutoVerification;
    pendingAutoVerification = null;
    listener(buffered);
  }
  return () => {
    autoVerifiedListeners.delete(listener);
  };
}

/**
 * Sends (or, with forceResend, re-sends) the SMS code via Firebase Phone Auth.
 * Resolves immediately once the code is sent so the UI can open the OTP screen,
 * and notifies listeners if Android auto-retrieves the SMS afterwards.
 */
export function sendPhoneCode(phoneE164: string, forceResend = false): Promise<PhoneVerification> {
  pendingAutoVerification = null;

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      fn();
    };

    verifyPhoneNumber(getAuth(), phoneE164, forceResend).on(
      'state_changed',
      (snapshot) => {
        if (snapshot.state === 'sent' || snapshot.state === 'timeout') {
          finish(() =>
            resolve({
              verificationId: snapshot.verificationId,
              autoVerified: false,
              autoCode: null,
            }),
          );
        } else if (snapshot.state === 'verified') {
          const payload: PhoneVerification = {
            verificationId: snapshot.verificationId,
            autoVerified: true,
            autoCode: snapshot.code ?? null,
          };
          if (!settled) {
            finish(() => resolve(payload));
          } else if (autoVerifiedListeners.size > 0) {
            autoVerifiedListeners.forEach((cb) => cb(payload));
          } else {
            pendingAutoVerification = payload;
          }
        } else if (snapshot.state === 'error') {
          finish(() => reject(snapshot.error ?? new Error('Phone verification failed.')));
        }
      },
      (err) => {
        finish(() => reject(err));
      },
    );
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
  return FIREBASE_ERRORS[code] ?? 'Verification failed. Please try again.';
}
