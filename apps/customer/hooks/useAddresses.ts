import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../lib/store/authStore';
import { listAddresses } from '../services/address.service';

export function useAddresses(enabled = true) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: ['customer-addresses'],
    queryFn: listAddresses,
    enabled: enabled && isAuthenticated,
  });
}
