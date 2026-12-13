import { apiClient } from '../lib/apiClient';

export interface BookingReviewSnapshot {
  id: string;
  rating: number;
  staffRating?: number | null;
  comment?: string | null;
}

export interface BookingDetails {
  id: string;
  bookingCode?: string;
  state: string;
  paymentMethod?: string;
  paymentStatus?: string;
  identityUnlocked?: boolean;
  arrivedAt?: string | null;
  dutyStartedAt?: string | null;
  scheduledStartAt?: string | null;
  itemsSubtotal?: number;
  discount?: number;
  tax?: number;
  platformFee?: number;
  grandTotal?: number;
  totalCost?: number;
  currency?: string;
  category?: string;
  serviceName?: string;
  scheduledFor?: string;
  createdAt?: string;
  assignedCrew?: {
    id: string;
    name: string;
    phone: string;
    rating?: string;
  } | null;
  address?: {
    flatNo?: string;
    areaText?: string;
    landmark?: string | null;
    formattedAddress: string;
    lat?: number;
    lng?: number;
  } | null;
  dutySession?: {
    id: string;
    startedAt: string;
    shiftDaysAccrued: number;
    isAuthorizedLeave: boolean;
  } | null;
  startOtp?: string | null;
  endOtp?: string | null;
  endOtpExpiresInSeconds?: number | null;
  items?: Array<{
    id: string;
    serviceId?: string;
    serviceNameSnapshot: string;
    variantNameSnapshot: string;
    quantity: number;
    unitPriceMinor: number | string;
    lineTotalMinor: number | string;
    status?: string;
    review?: BookingReviewSnapshot | null;
  }>;
}

export async function getBooking(id: string): Promise<BookingDetails> {
  const { data } = await apiClient.get<BookingDetails>(`/api/v1/bookings/${id}`);
  return data;
}

export async function getMyBookings(): Promise<BookingDetails[]> {
  try {
    const { data } = await apiClient.get<BookingDetails[]>('/api/v1/bookings');
    return data;
  } catch {
    return [];
  }
}

export async function startDuty(bookingId: string) {
  const { data } = await apiClient.post<{
    bookingId: string;
    state: string;
    startedAt?: string;
    requiresPayment?: boolean;
  }>(`/api/v1/bookings/${bookingId}/start-duty`);
  return data;
}

export async function declineCrew(bookingId: string, reason: string) {
  const { data } = await apiClient.post<{
    bookingId: string;
    state: string;
    reason: string;
  }>(`/api/v1/bookings/${bookingId}/decline`, { reason });
  return data;
}

export async function cancelBooking(bookingId: string, reason?: string) {
  const { data } = await apiClient.post<{
    bookingId: string;
    state: string;
  }>(`/api/v1/bookings/${bookingId}/cancel`, { reason });
  return data;
}

export async function generateStartOtp(bookingId: string) {
  const { data } = await apiClient.post<{
    bookingId: string;
    startOtp: string;
    expiresInSeconds: number;
  }>(`/api/v1/duty/${bookingId}/generate-start-otp`);
  return data;
}

export async function generateLeaveOtp(bookingId: string) {
  const { data } = await apiClient.post<{
    bookingId: string;
    leaveOtp: string;
    expiresInSeconds: number;
  }>(`/api/v1/duty/${bookingId}/generate-leave-otp`);
  return data;
}
