import {
  getAuth,
  getIdToken,
  PhoneAuthProvider,
  signInWithCredential,
  signOut,
  verifyPhoneNumber,
} from '@react-native-firebase/auth';

import type { PhoneVerification } from './phoneAuthShared';
export type { PhoneVerification } from './phoneAuthShared';
export { describeFirebaseAuthError } from './phoneAuthShared';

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
