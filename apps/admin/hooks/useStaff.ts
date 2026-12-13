import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  acceptOffer,
  checkArrivalGeofence,
  collectCod,
  completeJob,
  getCrewProfile,
  getJobDetail,
  getMyEarnings,
  getMyJobs,
  getOpenBroadcasts,
  getRouteDirections,
  markArrived,
  markEnRoute,
  pingLocation,
  toggleDuty,
  uploadKycDocs,
  verifyLeaveOtp,
  verifyStartOtp,
} from '../services/staff.service';

export const CREW_PROFILE_KEY = ['crew', 'profile'] as const;
export const BROADCASTS_KEY = ['crew', 'broadcasts'] as const;
export const MY_JOBS_KEY = ['crew', 'jobs'] as const;
export const EARNINGS_KEY = ['crew', 'earnings'] as const;

export function useCrewProfile() {
  return useQuery({
    queryKey: CREW_PROFILE_KEY,
    queryFn: getCrewProfile,
    staleTime: 30 * 1000,
  });
}

export function useToggleDuty() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: toggleDuty,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CREW_PROFILE_KEY });
      queryClient.invalidateQueries({ queryKey: BROADCASTS_KEY });
    },
  });
}

export function useUploadKycDocs() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: uploadKycDocs,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CREW_PROFILE_KEY });
    },
  });
}

export function useOpenBroadcasts(enabled = true) {
  return useQuery({
    queryKey: BROADCASTS_KEY,
    queryFn: getOpenBroadcasts,
    enabled,
    refetchInterval: enabled ? 8000 : false,
  });
}

export function useMyJobs() {
  return useQuery({
    queryKey: MY_JOBS_KEY,
    queryFn: getMyJobs,
    staleTime: 15 * 1000,
    refetchOnWindowFocus: true,
  });
}

export function useJobDetail(bookingId: string) {
  return useQuery({
    queryKey: ['crew', 'job', bookingId],
    queryFn: () => getJobDetail(bookingId),
    enabled: !!bookingId,
    refetchInterval: (query) => {
      const state = query.state.data?.state;
      if (
        state === 'ASSIGNED' ||
        state === 'EN_ROUTE' ||
        state === 'ARRIVED' ||
        state === 'ACTIVE'
      ) {
        return 5000;
      }
      return false;
    },
  });
}

export function useAcceptOffer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: acceptOffer,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: BROADCASTS_KEY });
      queryClient.invalidateQueries({ queryKey: MY_JOBS_KEY });
    },
  });
}

function useInvalidateJob(bookingId: string) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: MY_JOBS_KEY });
    queryClient.invalidateQueries({ queryKey: ['crew', 'job', bookingId] });
    queryClient.invalidateQueries({ queryKey: EARNINGS_KEY });
  };
}

export function useMarkEnRoute(bookingId: string) {
  const invalidate = useInvalidateJob(bookingId);
  return useMutation({
    mutationFn: () => markEnRoute(bookingId),
    onSuccess: invalidate,
  });
}

export function useCheckArrival(bookingId: string) {
  const invalidate = useInvalidateJob(bookingId);
  return useMutation({
    mutationFn: ({ latitude, longitude }: { latitude: number; longitude: number }) =>
      checkArrivalGeofence(bookingId, latitude, longitude),
    onSuccess: invalidate,
  });
}

export function useMarkArrived(bookingId: string) {
  const invalidate = useInvalidateJob(bookingId);
  return useMutation({
    mutationFn: () => markArrived(bookingId),
    onSuccess: invalidate,
  });
}

export function useVerifyStartOtp(bookingId: string) {
  const invalidate = useInvalidateJob(bookingId);
  return useMutation({
    mutationFn: (otp: string) => verifyStartOtp(bookingId, otp),
    onSuccess: invalidate,
  });
}

export function useVerifyLeaveOtp(bookingId: string) {
  const invalidate = useInvalidateJob(bookingId);
  return useMutation({
    mutationFn: (otp: string) => verifyLeaveOtp(bookingId, otp),
    onSuccess: invalidate,
  });
}

export function useCompleteJob(bookingId: string) {
  const invalidate = useInvalidateJob(bookingId);
  return useMutation({
    mutationFn: () => completeJob(bookingId),
    onSuccess: invalidate,
  });
}

export function useCollectCod(bookingId: string) {
  const invalidate = useInvalidateJob(bookingId);
  return useMutation({
    mutationFn: (notes?: string) => collectCod(bookingId, notes),
    onSuccess: invalidate,
  });
}

export function usePingLocation() {
  return useMutation({
    mutationFn: ({ latitude, longitude }: { latitude: number; longitude: number }) =>
      pingLocation(latitude, longitude),
  });
}

export function useMyEarnings() {
  return useQuery({
    queryKey: EARNINGS_KEY,
    queryFn: getMyEarnings,
    staleTime: 30 * 1000,
  });
}

export function useRouteDirections(
  origin?: { latitude: number; longitude: number } | null,
  dest?: { latitude: number; longitude: number } | null,
  enabled = true,
) {
  return useQuery({
    queryKey: [
      'crew',
      'directions',
      origin ? Number(origin.latitude.toFixed(4)) : null,
      origin ? Number(origin.longitude.toFixed(4)) : null,
      dest?.latitude ?? null,
      dest?.longitude ?? null,
    ],
    queryFn: () =>
      getRouteDirections(origin!.latitude, origin!.longitude, dest!.latitude, dest!.longitude),
    enabled: Boolean(enabled && origin && dest),
    staleTime: 15 * 1000,
    refetchInterval: enabled ? 20 * 1000 : false,
  });
}
