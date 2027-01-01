import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SavedAttendee } from '@ub/shared-types';
import { useAuthStore } from '../lib/store/authStore';
import { listAttendees, saveAttendee } from '../services/attendee.service';

function useAttendeeKey() {
  const userId = useAuthStore((s) => s.user?.id);
  return ['customer-attendees', userId] as const;
}

export function useAttendees() {
  const queryKey = useAttendeeKey();
  return useQuery({ queryKey, queryFn: listAttendees, enabled: !!queryKey[1] });
}

export function useSaveAttendee() {
  const queryKey = useAttendeeKey();
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveAttendee,
    onSuccess: async (saved) => {
      await client.cancelQueries({ queryKey });
      client.setQueryData<SavedAttendee[]>(queryKey, (current = []) => [
        saved,
        ...current.filter((item) => item.id !== saved.id),
      ]);
      void client.invalidateQueries({ queryKey });
    },
  });
}
