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
  latitude: number;
  longitude: number;
}

/**
 * Maps the backend's flat place into the app's ResolvedAddress. The API only
 * sends the formatted address + coordinates, so the short line, city, PIN and
 * country are derived from Google's "street, area, City, State PIN, Country"
 * formatted address (best effort — empty when a part isn't present).
 */
export function toResolvedAddress(place: ResolvedPlaceResponse): ResolvedAddress {
  const parts = place.formattedAddress
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  // 6-digit PIN not glued to a '.' or other digits (so "25.612700" coordinates don't match).
  const postalCode = place.formattedAddress.match(/(?:^|[^\d.])(\d{6})(?![\d.])/)?.[1] ?? '';
  return {
    formattedAddress: place.formattedAddress,
    shortLine: parts.slice(0, 2).join(', ') || place.formattedAddress,
    city: parts.length >= 3 ? parts[parts.length - 3] : '',
    postalCode,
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
