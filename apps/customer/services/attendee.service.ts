import type { AttendeeDetails, SavedAttendee } from '@ub/shared-types';
import { apiClient } from '../lib/apiClient';

const endpoint = '/api/v1/customer/attendees';

export async function listAttendees() {
  const { data } = await apiClient.get<SavedAttendee[]>(endpoint);
  return data;
}

export async function saveAttendee({ id, ...details }: AttendeeDetails & { id?: string }) {
  const { data } = id
    ? await apiClient.patch<SavedAttendee>(`${endpoint}/${id}`, details)
    : await apiClient.post<SavedAttendee>(endpoint, details);
  return data;
}

export function attendeeLabel(attendee: AttendeeDetails) {
  return `${attendee.name} · ${attendee.customRelation || attendee.relation}`;
}
