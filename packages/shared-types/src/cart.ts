export type CartStatus = 'ACTIVE' | 'CONVERTED' | 'ABANDONED';
export type PaymentMethod = 'COD' | 'ONLINE';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface CartPricing {
  itemsSubtotal: number;
  addonsTotal: number;
  discount: number;
  tax: number;
  platformFee: number;
  /** Lines + GST that make up platformFee. Optional for older backends. */
  platformFeeBreakdown?: PlatformFeeBreakdown;
  grandTotal: number;
}

export interface PlatformFeeBreakdown {
  lines: { label: string; amount: number }[];
  gst: number;
  /** GST rate applied to the fees, e.g. 18. */
  gstRatePct?: number;
  total: number;
}

export interface CartCoupon {
  code: string;
  title: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
}

export interface CartItemOption {
  groupId: string;
  groupLabel: string;
  optionId: string;
  optionLabel: string;
}

export interface CartItemAddon {
  addonId: string;
  addonName: string;
  price: number;
  quantity: number;
}

export interface CartItem {
  id: string;
  serviceId: string;
  serviceName: string;
  categoryName: string;
  thumbnailUrl?: string | null;
  variantId: string;
  variantName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  scheduledFor?: string | null;
  notes?: string | null;
  options: CartItemOption[];
  addons: CartItemAddon[];
}

export interface Cart {
  id: string;
  status: CartStatus;
  currency: string;
  itemCount: number;
  pricing: CartPricing;
  coupon: CartCoupon | null;
  items: CartItem[];
  scheduledFor?: string | null;
  updatedAt: string;
}

export interface CartOptionSelection {
  groupId: string;
  optionId: string;
  quantity?: number;
}

export interface CartAddonSelection {
  addonId: string;
  quantity?: number;
}

export interface AddToCartPayload {
  serviceId: string;
  variantId: string;
  quantity?: number;
  scheduledFor?: string;
  notes?: string;
  options?: CartOptionSelection[];
  addons?: CartAddonSelection[];
}

export interface UpdateCartItemPayload {
  quantity?: number;
  scheduledFor?: string;
  notes?: string;
}

export interface ApplyCouponPayload {
  code: string;
}

export const ATTENDEE_RELATIONS = [
  'Mother',
  'Father',
  'Son',
  'Daughter',
  'Guardian',
  'Other',
] as const;

export interface AttendeeDetails {
  name: string;
  countryCode: string;
  mobile: string;
  relation: (typeof ATTENDEE_RELATIONS)[number];
  customRelation: string | null;
}

export interface SavedAttendee extends AttendeeDetails {
  id: string;
}

export interface CartCheckoutPayload {
  attendeeId: string;
  addressId: string;
  notes?: string;
  paymentMethod?: PaymentMethod;
}
