import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  cancelBooking,
  declineCrew,
  generateLeaveOtp,
  generateStartOtp,
  getBooking,
  getMyBookings,
  startDuty,
  type BookingDetails,
} from '../services/booking.service';

export const BOOKINGS_QUERY_KEY = ['bookings'] as const;

export function useMyBookings() {
  return useQuery<BookingDetails[]>({
    queryKey: BOOKINGS_QUERY_KEY,
    queryFn: getMyBookings,
    staleTime: 15 * 1000,
    refetchOnWindowFocus: true,
  });
}

export function useBookingDetails(bookingId: string) {
  return useQuery<BookingDetails>({
    queryKey: ['booking', bookingId],
    queryFn: () => getBooking(bookingId),
    enabled: !!bookingId,
    refetchInterval: (query) => {
      const state = query.state.data?.state;
      if (
        state === 'BROADCASTING' ||
        state === 'SURGE_BROADCAST' ||
        state === 'PENDING_PAYMENT' ||
        state === 'ASSIGNED' ||
        state === 'EN_ROUTE' ||
        state === 'ARRIVED'
      ) {
        return 5000;
      }
      if (state === 'ACTIVE') {
        return 8000;
      }
      return false;
    },
  });
}

function useInvalidateBooking(bookingId: string) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: BOOKINGS_QUERY_KEY });
    queryClient.invalidateQueries({ queryKey: ['booking', bookingId] });
  };
}

export function useStartDuty(bookingId: string) {
  const invalidate = useInvalidateBooking(bookingId);
  return useMutation({
    mutationFn: () => startDuty(bookingId),
    onSuccess: invalidate,
  });
}

export function useDeclineCrew(bookingId: string) {
  const invalidate = useInvalidateBooking(bookingId);
  return useMutation({
    mutationFn: (reason: string) => declineCrew(bookingId, reason),
    onSuccess: invalidate,
  });
}

export function useCancelBooking(bookingId: string) {
  const invalidate = useInvalidateBooking(bookingId);
  return useMutation({
    mutationFn: (reason?: string) => cancelBooking(bookingId, reason),
    onSuccess: invalidate,
  });
}

export function useGenerateStartOtp(bookingId: string) {
  const invalidate = useInvalidateBooking(bookingId);
  return useMutation({
    mutationFn: () => generateStartOtp(bookingId),
    onSuccess: invalidate,
  });
}

export function useGenerateLeaveOtp(bookingId: string) {
  const invalidate = useInvalidateBooking(bookingId);
  return useMutation({
    mutationFn: () => generateLeaveOtp(bookingId),
    onSuccess: invalidate,
  });
}
