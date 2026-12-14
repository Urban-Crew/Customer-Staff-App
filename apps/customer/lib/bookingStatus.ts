export interface BookingStatusBadge {
  label: string;
  bg: string;
  text: string;
}

const STATUS_MAP: Record<string, BookingStatusBadge> = {
  DRAFT: { label: 'Draft', bg: '#f1f5f9', text: '#475569' },
  PENDING_PAYMENT: { label: 'Payment Pending', bg: '#fef3c7', text: '#92400e' },
  SCHEDULED: { label: 'Scheduled', bg: '#e0f2fe', text: '#0369a1' },
  BROADCASTING: { label: 'Finding a Caregiver', bg: '#e0f2fe', text: '#0369a1' },
  NO_SUPPLY: { label: 'Checking Availability', bg: '#fef3c7', text: '#92400e' },
  ASSIGNED: { label: 'Caregiver Assigned', bg: '#dcfce7', text: '#15803d' },
  EN_ROUTE: { label: 'On the Way', bg: '#e0f2fe', text: '#0369a1' },
  ARRIVED: { label: 'Arrived at Doorstep', bg: '#ccfbf1', text: '#0f766e' },
  ACTIVE: { label: 'Service in Progress', bg: '#e0e7ff', text: '#4338ca' },
  COMPLETED: { label: 'Completed', bg: '#f1f5f9', text: '#475569' },
  SETTLED: { label: 'Completed', bg: '#f1f5f9', text: '#475569' },
  CANCELLED: { label: 'Cancelled', bg: '#fee2e2', text: '#b91c1c' },
};

/** Maps internal booking state enums to customer-friendly labels and badge colors. */
export function getCustomerBookingStatus(state: string): BookingStatusBadge {
  if (STATUS_MAP[state]) {
    return STATUS_MAP[state];
  }
  const readable = state
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
  return { label: readable, bg: '#f1f5f9', text: '#475569' };
}
