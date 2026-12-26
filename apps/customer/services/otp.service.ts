import { useMutation } from '@tanstack/react-query';
import type { VerifyOtpResponse } from '@ub/shared-types';
import { apiClient } from '../lib/apiClient';
import { confirmPhoneCode } from '../lib/firebasePhoneAuth';

/**
 * Phone login: Firebase verifies the SMS code on-device, then the backend
 * exchanges the Firebase ID token for our JWT session (and provisions the
 * customer on first login). See POST /api/v1/auth/client/firebase-login.
 */
export async function firebaseLogin(idToken: string): Promise<VerifyOtpResponse> {
  const { data } = await apiClient.post<VerifyOtpResponse>('/api/v1/auth/client/firebase-login', {
    idToken,
  });
  return data;
}

async function verifyCode({ verificationId, code }: { verificationId: string; code: string }) {
  return firebaseLogin(await confirmPhoneCode(verificationId, code));
}

export function useVerifyOtp() {
  return useMutation({ mutationFn: verifyCode });
}
