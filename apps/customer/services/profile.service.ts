import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CustomerProfile, UpdateProfileRequest } from '@ub/shared-types';
import { apiClient } from '../lib/apiClient';
import { useAuthStore } from '../lib/store/authStore';

/** Hide legacy generated names without changing existing customer records. */
export const PLACEHOLDER_NAME = 'Customer';

export function realName(fullName: string | null | undefined): string {
  const name = fullName?.trim() ?? '';
  if (name === PLACEHOLDER_NAME || name === 'Care Patient' || /^Patient \(\d{4}\)$/.test(name)) {
    return '';
  }
  return name;
}

const PROFILE_KEY = ['customer-profile'];

export async function getProfile(): Promise<CustomerProfile | null> {
  const { data } = await apiClient.get<CustomerProfile | null>('/api/v1/customer/profile');
  return data;
}

export async function requestEmailCode(email: string) {
  const { data } = await apiClient.post<{ expiresIn: number; resendAfter: number }>(
    '/api/v1/customer/profile/email-otp',
    { email },
    { timeout: 30000 },
  );
  return data;
}

export async function updateProfile(body: UpdateProfileRequest): Promise<CustomerProfile> {
  const { data } = await apiClient.patch<CustomerProfile>('/api/v1/customer/profile', body);
  return data;
}

export function useProfile(enabled = true) {
  return useQuery({ queryKey: PROFILE_KEY, queryFn: getProfile, enabled });
}

/** Saves the patch, then mirrors the result into the cached query and the persisted auth user. */
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const updateUser = useAuthStore((s) => s.updateUser);
  return useMutation({
    mutationFn: updateProfile,
    onSuccess: async (profile) => {
      queryClient.setQueryData(PROFILE_KEY, (prev: CustomerProfile | null | undefined) => ({
        ...prev,
        ...profile,
      }));
      await updateUser({ name: realName(profile.fullName) || null, email: profile.email });
    },
  });
}
