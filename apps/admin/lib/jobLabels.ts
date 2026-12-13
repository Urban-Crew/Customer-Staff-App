/**
 * Standard Urban Company Partner–style display helpers for job states,
 * schedules, and customer labels. Keeps UI copy consistent and free of internal enum jargon.
 */

export interface StatusMeta {
  label: string;
  bg: string;
  fg: string;
}

const STATUS_META: Record<string, StatusMeta> = {
  ASSIGNED: { label: 'Confirmed', bg: '#F3F4F6', fg: '#14141A' },
  EN_ROUTE: { label: 'On the way', bg: '#DBEAFE', fg: '#1D4ED8' },
  ARRIVED: { label: 'Reached', bg: '#DCFCE7', fg: '#15803D' },
  ACTIVE: { label: 'In Progress', bg: '#FEF3C7', fg: '#B45309' },
  COMPLETED: { label: 'Completed', bg: '#DCFCE7', fg: '#15803D' },
  CANCELLED: { label: 'Cancelled', bg: '#FEE2E2', fg: '#B91C1C' },
  CANCELLED_BY_CUSTOMER: { label: 'Cancelled', bg: '#FEE2E2', fg: '#B91C1C' },
  ABANDONED: { label: 'Expired', bg: '#F3F4F6', fg: '#6E6E76' },
  SURGE_BROADCAST: { label: 'Reassigned', bg: '#FEF3C7', fg: '#B45309' },
};

export const JOB_STAGE_STEPS = [
  { key: 'ASSIGNED', label: 'Confirmed' },
  { key: 'EN_ROUTE', label: 'On the way' },
  { key: 'ARRIVED', label: 'Reached' },
  { key: 'ACTIVE', label: 'In Progress' },
  { key: 'COMPLETED', label: 'Completed' },
] as const;

export function getJobStatusMeta(state?: string): StatusMeta {
  if (!state) return { label: 'Pending', bg: '#F3F4F6', fg: '#6E6E76' };
  return (
    STATUS_META[state] ?? {
      label: state.replace(/_/g, ' '),
      bg: '#F3F4F6',
      fg: '#14141A',
    }
  );
}

export function formatPaymentMode(method?: string): string {
  if (method === 'COD') return 'Cash on Delivery';
  if (method === 'ONLINE') return 'Paid Online';
  return method || 'Payment';
}

export function formatScheduledLabel(iso?: string | null): string {
  if (!iso) return 'Immediate Start';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Scheduled';

  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const time = date.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  if (isToday) return `Today, ${time}`;
  const day = date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return `${day}, ${time}`;
}

export function formatCustomerDisplayName(rawName?: string | null, unlocked?: boolean): string {
  if (!unlocked || !rawName || rawName === 'Verified Patient') {
    return unlocked ? rawName || 'Customer' : 'Customer';
  }
  return rawName;
}
