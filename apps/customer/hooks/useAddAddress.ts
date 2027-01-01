import { useMutation, useQueryClient } from '@tanstack/react-query';
import { addAddress } from '../services/address.service';

export function useAddAddress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addAddress,
    onSuccess: ({ addresses }) => {
      queryClient.setQueryData(['customer-addresses'], addresses);
    },
  });
}
