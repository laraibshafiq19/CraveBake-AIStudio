export const SIGN_IN_DISCOUNT_PERCENT = 6;
export const ORDER_DISCOUNT_THRESHOLD_PKR = 2000;
export const ORDER_AUTO_DISCOUNT_PERCENT = 5;

export interface OrderPricingOptions {
  isSignedIn?: boolean;
}

export interface OrderPricingBreakdown {
  subtotal: number;
  isSignedIn: boolean;
  qualifiesForSignInDiscount: boolean;
  signInDiscountRate: number;
  signInDiscountAmount: number;
  qualifiesForDiscount: boolean;
  thresholdDiscountRate: number;
  thresholdDiscountAmount: number;
  discountRate: number;
  discountAmount: number;
  discountedSubtotal: number;
  taxRate: number;
  taxAmount: number;
  grandTotal: number;
  remainingForDiscount: number;
}

export function calculateOrderPricing(
  subtotalInput: number,
  taxRateInput = 0,
  options?: OrderPricingOptions
): OrderPricingBreakdown {
  const subtotal = Math.max(0, Math.round(Number(subtotalInput) || 0));
  const taxRate = Math.max(0, Number(taxRateInput) || 0);
  const isSignedIn = Boolean(options?.isSignedIn);

  const qualifiesForSignInDiscount = isSignedIn && subtotal > 0;
  const signInDiscountRate = qualifiesForSignInDiscount ? SIGN_IN_DISCOUNT_PERCENT : 0;

  const qualifiesForDiscount = subtotal >= ORDER_DISCOUNT_THRESHOLD_PKR;
  const thresholdDiscountRate = qualifiesForDiscount ? ORDER_AUTO_DISCOUNT_PERCENT : 0;

  const discountRate = signInDiscountRate + thresholdDiscountRate;
  const discountAmount =
    discountRate > 0
      ? Math.min(subtotal, Math.round((subtotal * discountRate) / 100))
      : 0;

  const signInDiscountAmount = qualifiesForSignInDiscount
    ? qualifiesForDiscount
      ? Math.round((subtotal * signInDiscountRate) / 100)
      : discountAmount
    : 0;
  const thresholdDiscountAmount = qualifiesForDiscount
    ? Math.max(0, discountAmount - signInDiscountAmount)
    : 0;

  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const taxAmount = Math.round((discountedSubtotal * taxRate) / 100);
  const grandTotal = discountedSubtotal + taxAmount;
  const remainingForDiscount = qualifiesForDiscount
    ? 0
    : Math.max(0, ORDER_DISCOUNT_THRESHOLD_PKR - subtotal);

  return {
    subtotal,
    isSignedIn,
    qualifiesForSignInDiscount,
    signInDiscountRate,
    signInDiscountAmount,
    qualifiesForDiscount,
    thresholdDiscountRate,
    thresholdDiscountAmount,
    discountRate,
    discountAmount,
    discountedSubtotal,
    taxRate,
    taxAmount,
    grandTotal,
    remainingForDiscount,
  };
}

export function formatDiscountLabel(discountRate?: number): string {
  const rate = Math.round(Number(discountRate) || 0);
  if (rate === SIGN_IN_DISCOUNT_PERCENT + ORDER_AUTO_DISCOUNT_PERCENT) {
    return `${SIGN_IN_DISCOUNT_PERCENT}% Sign-In + ${ORDER_AUTO_DISCOUNT_PERCENT}% Rs. ${ORDER_DISCOUNT_THRESHOLD_PKR.toLocaleString()}+ Discount`;
  }
  if (rate === SIGN_IN_DISCOUNT_PERCENT) {
    return `${SIGN_IN_DISCOUNT_PERCENT}% Sign-In Member Discount`;
  }
  if (rate === ORDER_AUTO_DISCOUNT_PERCENT) {
    return `${ORDER_AUTO_DISCOUNT_PERCENT}% Order Discount (Rs. ${ORDER_DISCOUNT_THRESHOLD_PKR.toLocaleString()}+)`;
  }
  return `${rate}% Order Discount`;
}
