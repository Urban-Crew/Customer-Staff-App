// react-native-razorpay ships its JS entry without type declarations.
declare module 'react-native-razorpay' {
  export interface RazorpayCheckoutOptions {
    key: string;
    amount: number | string;
    currency?: string;
    name?: string;
    description?: string;
    image?: string;
    order_id?: string;
    prefill?: { name?: string; email?: string; contact?: string };
    notes?: Record<string, string>;
    theme?: { color?: string; hide_topbar?: boolean };
    readonly?: { email?: boolean; contact?: boolean; name?: boolean };
    timeout?: number;
    [key: string]: unknown;
  }

  export interface RazorpaySuccessData {
    razorpay_payment_id: string;
    razorpay_order_id?: string;
    razorpay_signature?: string;
  }

  /** Rejection payload; shape varies a little between the Android and iOS SDKs. */
  export interface RazorpayErrorData {
    code?: number;
    description?: string;
    error?: {
      code?: string;
      description?: string;
      reason?: string;
      source?: string;
      step?: string;
    };
    [key: string]: unknown;
  }

  const RazorpayCheckout: {
    open(options: RazorpayCheckoutOptions): Promise<RazorpaySuccessData>;
  };
  export default RazorpayCheckout;
}
