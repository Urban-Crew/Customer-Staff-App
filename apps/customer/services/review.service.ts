import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../lib/apiClient';
import { BOOKINGS_QUERY_KEY } from '../hooks/useBookings';

export interface ServiceReviewItem {
  id: string;
  rating: number;
  staffRating?: number | null;
  comment?: string | null;
  tags: string[];
  adminResponse?: string | null;
  customerName: string;
  createdAt: string;
}

export interface CreateReviewPayload {
  bookingItemId: string;
  rating: number;
  staffRating?: number;
  comment?: string;
  tags?: string[];
}

export async function getServiceReviews(serviceId: string): Promise<ServiceReviewItem[]> {
  const { data } = await apiClient.get<ServiceReviewItem[]>(`/api/v1/reviews/service/${serviceId}`);
  return data;
}

export async function submitReview(payload: CreateReviewPayload) {
  const { data } = await apiClient.post('/api/v1/reviews', payload);
  return data;
}

export function useServiceReviews(serviceId?: string) {
  return useQuery({
    queryKey: ['service-reviews', serviceId],
    queryFn: () => getServiceReviews(serviceId!),
    enabled: !!serviceId,
    staleTime: 60 * 1000,
  });
}

export function useSubmitReview(bookingId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: submitReview,
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: BOOKINGS_QUERY_KEY });
      if (bookingId) {
        queryClient.invalidateQueries({ queryKey: ['booking', bookingId] });
      }
      queryClient.invalidateQueries({ queryKey: ['services'] });
      queryClient.invalidateQueries({ queryKey: ['service-reviews'] });
      void vars;
    },
  });
}
