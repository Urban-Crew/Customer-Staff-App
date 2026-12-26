import { getApps, initializeApp } from 'firebase/app';
import {
  initializeAuth,
  inMemoryPersistence,
  PhoneAuthProvider,
  RecaptchaVerifier,
  signInWithCredential,
  signOut,
} from 'firebase/auth';
import type { PhoneVerification } from './phoneAuthShared';
export type { PhoneVerification } from './phoneAuthShared';
export { describeFirebaseAuthError } from './phoneAuthShared';

function browserAuth() {
  const apiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY;
  const appId = process.env.EXPO_PUBLIC_FIREBASE_APP_ID;
  if (!apiKey || !appId) {
    throw Object.assign(new Error('Missing Firebase web configuration'), {
      code: 'auth/web-config-missing',
    });
  }
  const name = 'customer-phone';
  const app =
    getApps().find((item) => item.name === name) ??
    initializeApp(
      { apiKey, appId, projectId: 'ubcrew1', authDomain: 'ubcrew1.firebaseapp.com' },
      name,
    );
  // Only the session returned by our backend should persist across reloads.
  return initializeAuth(app, { persistence: inMemoryPersistence });
}

export async function sendPhoneCode(
  phoneE164: string,
  _forceResend = false,
): Promise<PhoneVerification> {
  const auth = browserAuth();
  const container = document.createElement('div');
  document.body.appendChild(container);
  let verifier: RecaptchaVerifier | undefined;
  try {
    verifier = new RecaptchaVerifier(auth, container, { size: 'invisible' });
    const verificationId = await new PhoneAuthProvider(auth).verifyPhoneNumber(phoneE164, verifier);
    return { verificationId, autoCode: Promise.resolve(null) };
  } finally {
    verifier?.clear();
    container.remove();
  }
}

export async function confirmPhoneCode(verificationId: string, code: string): Promise<string> {
  const auth = browserAuth();
  const credential = PhoneAuthProvider.credential(verificationId, code);
  const { user } = await signInWithCredential(auth, credential);
  try {
    return await user.getIdToken(true);
  } finally {
    await signOut(auth);
  }
}
