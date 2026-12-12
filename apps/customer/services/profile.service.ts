import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CustomerProfile, UpdateProfileRequest } from '@ub/shared-types';
import { apiClient } from '../lib/apiClient';
import { useAuthStore } from '../lib/store/authStore';

/** Name the backend gives every auto-provisioned customer — treat it as "no name yet". */
export const PLACEHOLDER_NAME = 'Customer';

export function realName(fullName: string | null | undefined): string {
  const name = fullName?.trim() ?? '';
  return name === PLACEHOLDER_NAME ? '' : name;
}

const PROFILE_KEY = ['customer-profile'];

export async function getProfile(): Promise<CustomerProfile> {
  const { data } = await apiClient.get<CustomerProfile>('/api/v1/customer/profile');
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
      queryClient.setQueryData(PROFILE_KEY, (prev: CustomerProfile | undefined) => ({
        ...prev,
        ...profile,
      }));
      await updateUser({ name: realName(profile.fullName) || null, email: profile.email });
    },
  });
}
