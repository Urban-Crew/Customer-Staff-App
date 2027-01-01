import { AxiosError } from '@ub/api-client';
import type {
  PlaceAutocompleteRequest,
  PlaceAutocompleteResponse,
  PlaceDetailsRequest,
  ResolvedAddress,
  ReverseGeocodeRequest,
} from '@ub/shared-types';
import { apiClient } from '../lib/apiClient';

export async function searchPlaces(
  params: PlaceAutocompleteRequest,
): Promise<PlaceAutocompleteResponse> {
  const { data } = await apiClient.get<PlaceAutocompleteResponse>(
    '/api/v1/geo/places/autocomplete',
    { params },
  );
  return data;
}

/** What GET /geo/places/details and /geo/reverse-geocode actually return (flat). */
interface ResolvedPlaceResponse {
  placeId?: string;
  formattedAddress: string;
  city?: string;
  state?: string;
  postalCode?: string;
  latitude: number;
  longitude: number;
}

// Older responses may only include the formatted address and coordinates.
export function toResolvedAddress(place: ResolvedPlaceResponse): ResolvedAddress {
  const parts = place.formattedAddress
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  // Match a trailing Indian PIN in a component such as "Bihar 800001", never a GPS decimal.
  const region = parts.find((part) => /(?:^|\s)[1-9]\d{5}$/.test(part));
  const postalCode = region?.slice(-6) ?? '';
  return {
    formattedAddress: place.formattedAddress,
    shortLine: parts.slice(0, 2).join(', ') || place.formattedAddress,
    city: place.city ?? (parts.length >= 3 ? parts[parts.length - 3] : ''),
    state: place.state ?? region?.slice(0, -6).trim() ?? '',
    postalCode: place.postalCode ?? postalCode,
    country: parts.length >= 2 ? parts[parts.length - 1] : '',
    coordinates: { latitude: place.latitude, longitude: place.longitude },
  };
}

export async function getPlaceDetails(params: PlaceDetailsRequest): Promise<ResolvedAddress> {
  const { data } = await apiClient.get<ResolvedPlaceResponse>('/api/v1/geo/places/details', {
    params,
  });
  return toResolvedAddress(data);
}

export async function reverseGeocode(params: ReverseGeocodeRequest): Promise<ResolvedAddress> {
  const { data } = await apiClient.get<ResolvedPlaceResponse>('/api/v1/geo/reverse-geocode', {
    params,
  });
  return toResolvedAddress(data);
}

export function describeLocationError(err: unknown): string {
  if (err instanceof AxiosError) {
    const message = (err.response?.data as { message?: string | string[] } | undefined)?.message;
    if (typeof message === 'string') return message;
    if (Array.isArray(message) && message.length > 0) return message[0];
  }
  return "Couldn't fetch that address. Please try again.";
}
