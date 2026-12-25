import { OrderStatus } from '../types/bakery';

export interface TrackingStage {
  key:
    | 'Order Placed'
    | 'Order Confirmed'
    | 'Preparing'
    | 'Ready for Pickup'
    | 'Rider Assigned'
    | 'Out for Delivery'
    | 'Delivered';
  stepNumber: number;
  label: string;
  friendlyMessage: string;
  detail: string;
}

export const ORDER_TRACKING_STAGES: TrackingStage[] = [
  {
    key: 'Order Placed',
    stepNumber: 1,
    label: 'Order Placed',
    friendlyMessage: 'Your order has been received! Tracking started automatically.',
    detail: 'Order logged in CRAVEBAKE system',
  },
  {
    key: 'Order Confirmed',
    stepNumber: 2,
    label: 'Order Confirmed',
    friendlyMessage: 'Your order and payment/COD details are confirmed for the kitchen queue.',
    detail: 'Confirmed for baking schedule',
  },
  {
    key: 'Preparing',
    stepNumber: 3,
    label: 'Preparing',
    friendlyMessage: 'Our bakers are actively preparing and packing your order!',
    detail: 'Freshly baking & decorating in kitchen',
  },
  {
    key: 'Ready for Pickup',
    stepNumber: 4,
    label: 'Ready for Pickup',
    friendlyMessage: 'Fresh out of the oven! Packed and ready for rider handoff or counter pickup.',
    detail: 'Packed & awaiting dispatch',
  },
  {
    key: 'Rider Assigned',
    stepNumber: 5,
    label: 'Rider Assigned',
    friendlyMessage: 'A CRAVEBAKE delivery rider has been assigned and is heading to pick up your order.',
    detail: 'Delivery rider matched automatically',
  },
  {
    key: 'Out for Delivery',
    stepNumber: 6,
    label: 'Out for Delivery',
    friendlyMessage: 'Your rider has collected your order and is on the way to your address!',
    detail: 'Rider en route to your address',
  },
  {
    key: 'Delivered',
    stepNumber: 7,
    label: 'Delivered',
    friendlyMessage: 'OTP verified! Your order has been delivered. Enjoy your CRAVEBAKE treats!',
    detail: 'Completed & verified with delivery OTP',
  },
];

export const ORDER_STATUS_FILTER_OPTIONS: OrderStatus[] = [
  'Order Placed',
  'Order Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Rider Assigned',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

export function getOrderStageIndex(status?: string): number {
  switch (status) {
    case 'New':
    case 'Pending':
    case 'Order Placed':
      return 0;
    case 'Confirmed':
    case 'Order Confirmed':
      return 1;
    case 'Processing':
    case 'Preparing':
      return 2;
    case 'Ready':
    case 'Ready for Pickup':
      return 3;
    case 'Rider Assigned':
      return 4;
    case 'Out for Delivery':
      return 5;
    case 'Delivered':
      return 6;
    case 'Cancelled':
      return -1;
    default:
      return 0;
  }
}

export function getCanonicalStatusLabel(status?: string): string {
  if (status === 'Cancelled') return 'Cancelled';
  const idx = getOrderStageIndex(status);
  return ORDER_TRACKING_STAGES[idx]?.label || 'Order Placed';
}

export function getFriendlyStatusMessage(
  status?: string,
  options?: { awaitingRider?: boolean; isCounterPickup?: boolean; assignedRiderName?: string }
): string {
  if (status === 'Cancelled') {
    return 'This order has been cancelled. Contact our bakery if you need help placing a new one.';
  }
  const canonical = getCanonicalStatusLabel(status);
  if (canonical === 'Ready for Pickup') {
    if (options?.isCounterPickup) {
      return 'Your order is freshly packed and ready for counter pickup at CRAVEBAKE!';
    }
    if (options?.awaitingRider) {
      return 'Your order is freshly packed! Waiting for an available delivery rider to be assigned.';
    }
  }
  if (canonical === 'Rider Assigned' && options?.assignedRiderName) {
    return `Rider ${options.assignedRiderName} has been assigned and is picking up your order from the bakery.`;
  }
  const idx = getOrderStageIndex(status);
  return ORDER_TRACKING_STAGES[idx]?.friendlyMessage || ORDER_TRACKING_STAGES[0].friendlyMessage;
}

export function isOrderActiveQueue(status?: string): boolean {
  return Boolean(status) && status !== 'Delivered' && status !== 'Cancelled';
}

export function isCounterPickupAddress(address?: string): boolean {
  const clean = (address || '').trim().toLowerCase();
  return clean === 'pickup' || clean.includes('counter pickup') || clean.includes('self pickup');
}

export function generateDeliveryOtpCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}
