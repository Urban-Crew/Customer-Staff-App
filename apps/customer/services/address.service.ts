import type { CreateAddressRequest, SavedAddress } from '@ub/shared-types';
import { apiClient } from '../lib/apiClient';

export function formatDeliveryAddress(address: SavedAddress) {
  const region = [address.state, address.postalCode].filter(Boolean).join(' ');
  return [address.flatNo, address.areaText, address.landmark, region].filter(Boolean).join(', ');
}

function hasAddressDetails(address: SavedAddress) {
  return !!(address.flatNo?.trim() && address.areaText?.trim() && address.landmark?.trim());
}

export async function listAddresses(): Promise<SavedAddress[]> {
  const { data } = await apiClient.get<SavedAddress[]>('/api/v1/customer/addresses');
  return data.filter(hasAddressDetails);
}

export async function addAddress(body: CreateAddressRequest) {
  const { data } = await apiClient.post<{ addressId: string; addresses: SavedAddress[] }>(
    '/api/v1/customer/addresses',
    body,
  );
  const addresses = data.addresses.filter(hasAddressDetails);
  const saved = addresses.find((address) => address.id === data.addressId);
  if (!saved) throw new Error('Could not confirm the saved address.');
  return { saved, addresses };
}
