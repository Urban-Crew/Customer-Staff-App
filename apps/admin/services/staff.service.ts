import { apiClient } from '../lib/apiClient';

export interface StaffDocumentItem {
  id: string;
  docType: string;
  s3Key: string;
  verificationStatus: string;
  createdAt: string;
}

export interface CrewProfile {
  id: string;
  userId: string;
  phone?: string;
  fullName: string;
  category: string;
  kycStatus: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';
  reliabilityScore: number;
  isOnDuty: boolean;
  ratingAvg: number;
  ratingCount: number;
  deviceBinding?: {
    deviceId: string;
    deviceModel?: string | null;
    isLocked: boolean;
  } | null;
  documents: StaffDocumentItem[];
  serviceSkills: Array<{
    id: string;
    service: { id: string; name: string; slug: string };
  }>;
}

export interface BroadcastOffer {
  id: string;
  bookingCode: string;
  state: string;
  isSurge: boolean;
  distanceMeters?: number | null;
  paymentMethod: 'COD' | 'ONLINE';
  grandTotal: number;
  estimatedPayout: number;
  areaText: string;
  scheduledStartAt?: string | null;
  createdAt: string;
  items: Array<{
    id: string;
    categoryNameSnapshot: string;
    serviceNameSnapshot: string;
    variantNameSnapshot: string;
    quantity: number;
  }>;
}

export interface StaffJob {
  id: string;
  bookingCode: string;
  state: string;
  paymentMethod: 'COD' | 'ONLINE';
  paymentStatus: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
  identityUnlocked: boolean;
  grandTotal: number;
  estimatedPayout?: number;
  arrivedAt?: string | null;
  dutyStartedAt?: string | null;
  scheduledStartAt?: string | null;
  createdAt: string;
  customer?: {
    name: string;
    phone?: string | null;
  } | null;
  address?: {
    areaText?: string;
    flatNo?: string;
    landmark?: string | null;
    formattedAddress: string;
    latitude?: number | null;
    longitude?: number | null;
  } | null;
  items: Array<{
    id: string;
    serviceNameSnapshot: string;
    variantNameSnapshot: string;
    quantity: number;
  }>;
}

export interface StaffEarningsResponse {
  staffId: string;
  fullName: string;
  totalEarned: number;
  onHold: number;
  availablePayable: number;
  settledTotal: number;
  penaltyTotal: number;
  accruals: Array<{
    id: string;
    bookingId: string;
    bookingCode: string;
    shiftDate: string;
    dailyEarnings: number;
    holdReleaseAt: string;
    isSettled: boolean;
  }>;
  recentEntries: Array<{
    id: string;
    entryType: string;
    description: string;
    bookingCode?: string | null;
    accountName: string;
    debit: number;
    credit: number;
    postedAt: string;
  }>;
}

export async function getCrewProfile(): Promise<CrewProfile> {
  const { data } = await apiClient.get<CrewProfile>('/api/v1/crew/profile');
  return data;
}

export async function toggleDuty(): Promise<{ id: string; isOnDuty: boolean; fullName: string }> {
  const { data } = await apiClient.patch<{ id: string; isOnDuty: boolean; fullName: string }>(
    '/api/v1/crew/duty/toggle',
  );
  return data;
}

export async function uploadKycDocs(
  documents: Array<{ docType: string; s3Key: string }>,
): Promise<{ success: boolean; kycStatus: string; uploadedCount: number }> {
  const { data } = await apiClient.post<{
    success: boolean;
    kycStatus: string;
    uploadedCount: number;
  }>('/api/v1/crew/kyc/upload', { documents });
  return data;
}

export async function getOpenBroadcasts(): Promise<BroadcastOffer[]> {
  const { data } = await apiClient.get<BroadcastOffer[]>('/api/v1/matching/broadcasts');
  return data;
}

export async function getMyJobs(): Promise<StaffJob[]> {
  const { data } = await apiClient.get<StaffJob[]>('/api/v1/matching/my-jobs');
  return data;
}

export async function getJobDetail(bookingId: string): Promise<StaffJob> {
  const { data } = await apiClient.get<StaffJob>(`/api/v1/bookings/${bookingId}`);
  return data;
}

export async function acceptOffer(
  bookingId: string,
): Promise<{ success: boolean; message: string; bookingId?: string; state?: string }> {
  const { data } = await apiClient.post<{
    success: boolean;
    message: string;
    bookingId?: string;
    state?: string;
  }>(`/api/v1/matching/offers/${bookingId}/accept`);
  return data;
}

export async function markEnRoute(bookingId: string) {
  const { data } = await apiClient.post(`/api/v1/bookings/${bookingId}/en-route`);
  return data;
}

export async function markArrived(bookingId: string) {
  const { data } = await apiClient.post(`/api/v1/bookings/${bookingId}/arrive`);
  return data;
}

export async function completeJob(bookingId: string) {
  const { data } = await apiClient.post(`/api/v1/bookings/${bookingId}/complete`);
  return data;
}

export async function pingLocation(latitude: number, longitude: number) {
  const { data } = await apiClient.post('/api/v1/geo/ping', { latitude, longitude });
  return data;
}

export async function checkArrivalGeofence(
  bookingId: string,
  latitude: number,
  longitude: number,
): Promise<{ arrived: boolean; distanceMeters: number; message: string }> {
  const { data } = await apiClient.post<{
    arrived: boolean;
    distanceMeters: number;
    message: string;
  }>('/api/v1/geo/arrival-check', { bookingId, latitude, longitude });
  return data;
}

export async function verifyStartOtp(
  bookingId: string,
  otp: string,
): Promise<{
  success: boolean;
  bookingId: string;
  state: string;
  identityUnlocked?: boolean;
  requiresPayment?: boolean;
  startedAt?: string;
  message: string;
}> {
  const { data } = await apiClient.post<{
    success: boolean;
    bookingId: string;
    state: string;
    identityUnlocked?: boolean;
    requiresPayment?: boolean;
    startedAt?: string;
    message: string;
  }>(`/api/v1/duty/${bookingId}/verify-start-otp`, { otp });
  return data;
}

export async function verifyLeaveOtp(
  bookingId: string,
  otp: string,
): Promise<{
  success: boolean;
  bookingId: string;
  status: string;
  dailyEarnings: number;
  message: string;
}> {
  const { data } = await apiClient.post<{
    success: boolean;
    bookingId: string;
    status: string;
    dailyEarnings: number;
    message: string;
  }>(`/api/v1/duty/${bookingId}/verify-leave-otp`, { otp });
  return data;
}

export async function collectCod(bookingId: string, notes?: string) {
  const { data } = await apiClient.post(`/api/v1/payments/${bookingId}/collect-cod`, {
    notes,
  });
  return data;
}

export interface RouteDirections {
  distanceMeters: number;
  distanceText: string;
  durationSeconds: number;
  durationText: string;
  polyline: Array<{ latitude: number; longitude: number }>;
  source: 'google_directions' | 'estimate';
}

export async function getRouteDirections(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number,
): Promise<RouteDirections> {
  const { data } = await apiClient.get<RouteDirections>('/api/v1/geo/directions', {
    params: { originLat, originLng, destLat, destLng },
  });
  return data;
}

export async function getMyEarnings(): Promise<StaffEarningsResponse> {
  const { data } = await apiClient.get<StaffEarningsResponse>('/api/v1/ledger/my-earnings');
  return data;
}
