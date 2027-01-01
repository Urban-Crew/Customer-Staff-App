import { useMutation } from '@tanstack/react-query';
import type { PlaceDetailsRequest } from '@ub/shared-types';
import { getCurrentCoordinates } from '../lib/location';
import { getPlaceDetails, reverseGeocode } from '../services/location.service';

export function useResolvePlace() {
  return useMutation({
    mutationFn: async (place: PlaceDetailsRequest | 'current') => {
      if (place !== 'current') return getPlaceDetails(place);
      const coordinates = await getCurrentCoordinates();
      const address = await reverseGeocode({
        lat: coordinates.latitude,
        lng: coordinates.longitude,
      });
      return { ...address, coordinates };
    },
  });
}
