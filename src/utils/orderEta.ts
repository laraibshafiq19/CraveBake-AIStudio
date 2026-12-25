import { BakeryOrder, RiderLocation } from '../types/bakery';
import { toDateObject } from './formatters';
import { getOrderStageIndex, isCounterPickupAddress } from './orderTracking';

// Flagship bakery coordinates (MM Alam Road, Gulberg III, Lahore)
export const BAKERY_COORDINATES = {
  lat: 31.5125,
  lng: 74.3512,
};

export interface OrderEtaEstimate {
  prepMinutes: number;
  prepRangeLabel: string;
  deliveryMinutes: number;
  totalMinutesMin: number;
  totalMinutesMax: number;
  arrivalRangeLabel: string;
  estimatedReadyAtIso: string;
  estimatedArrivalStartIso: string;
  estimatedArrivalEndIso: string;
  sourceLabel: string;
  distanceKm: number | null;
}

export function haversineDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function estimateAddressZoneMinutes(address?: string): number {
  const clean = (address || '').trim().toLowerCase();
  if (!clean || isCounterPickupAddress(clean)) return 0;
  if (clean.includes('gulberg') || clean.includes('liberty') || clean.includes('model town')) {
    return 18;
  }
  if (clean.includes('dha') || clean.includes('cavalry') || clean.includes('garden town') || clean.includes('shadman')) {
    return 25;
  }
  if (clean.includes('johar town') || clean.includes('askari') || clean.includes('cantt') || clean.includes('wapda')) {
    return 32;
  }
  if (clean.includes('bahria') || clean.includes('valencia') || clean.includes('lake city')) {
    return 42;
  }
  return 28;
}

function computeComplexityPrepMinutes(order: Pick<BakeryOrder, 'items' | 'isCustomCake' | 'customCake'>): number {
  const items = Array.isArray(order.items) ? order.items : [];
  const totalQty = items.reduce((sum, i) => sum + Math.max(1, Number(i.quantity) || 1), 0);

  let basePrep = 14;
  if (order.isCustomCake && order.customCake) {
    const sizeText = (order.customCake.size || '').toLowerCase();
    const designText = (order.customCake.design || '').toLowerCase();
    basePrep = 55;
    if (sizeText.includes('3-tier') || sizeText.includes('6 lb') || sizeText.includes('5 lb')) {
      basePrep += 35;
    } else if (sizeText.includes('2-tier') || sizeText.includes('3 lb') || sizeText.includes('4 lb')) {
      basePrep += 20;
    }
    if (designText.includes('fondant') || designText.includes('floral')) {
      basePrep += 15;
    }
  } else {
    for (const item of items) {
      const n = (item.name || '').toLowerCase();
      const qty = Math.max(1, Number(item.quantity) || 1);
      const custom = item.customization;
      if (n.includes('cake') || n.includes('tres leches') || n.includes('cheesecake') || custom?.categoryType === 'cake') {
        basePrep += 12 + qty * 4;
        if (custom) {
          basePrep += 12;
          const sizeLower = (custom.portionSize || '').toLowerCase();
          if (sizeLower.includes('4 lb') || sizeLower.includes('3 lb') || sizeLower.includes('tier')) {
            basePrep += 15;
          }
          if ((custom.cakeDesign || '').toLowerCase().includes('custom') || (custom.creamType || '').toLowerCase().includes('fondant')) {
            basePrep += 15;
          }
          if (Array.isArray(custom.toppings) && custom.toppings.length > 0) {
            basePrep += Math.min(12, custom.toppings.length * 3);
          }
        }
      } else if (n.includes('mithai box') || n.includes('assorted')) {
        basePrep += 8 + qty * 3 + (custom ? 5 : 0);
      } else if (n.includes('gulab') || n.includes('jalebi') || n.includes('halwa')) {
        basePrep += 6 + qty * 2 + (custom ? 4 : 0);
      } else {
        basePrep += Math.min(18, qty * 2) + (custom ? 4 : 0);
      }
    }
  }

  return Math.min(180, Math.max(15, basePrep + Math.min(25, totalQty * 1.5)));
}

function formatTimeShort(d: Date): string {
  return d.toLocaleTimeString('en-PK', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function calculateOrderEta(params: {
  order: Pick<
    BakeryOrder,
    | 'items'
    | 'isCustomCake'
    | 'customCake'
    | 'deliveryAddress'
    | 'isCounterPickup'
    | 'status'
    | 'awaitingRider'
    | 'assignedRiderId'
    | 'riderLocation'
    | 'deliveryCoordinates'
    | 'prepStartedAt'
    | 'readyAt'
    | 'outForDeliveryAt'
    | 'createdAt'
  >;
  activeBakeryQueueCount: number;
  availableRiderCount: number;
  now?: Date;
  mapsConfigured?: boolean;
}): OrderEtaEstimate {
  const { order, activeBakeryQueueCount, availableRiderCount, mapsConfigured = false } = params;
  const now = params.now || new Date();
  const stageIdx = getOrderStageIndex(order.status);
  const counterPickup = Boolean(order.isCounterPickup || isCounterPickupAddress(order.deliveryAddress));

  const basePrep = computeComplexityPrepMinutes(order);
  const queuePenalty = Math.min(40, Math.max(0, activeBakeryQueueCount) * 5);
  const totalPrep = Math.round(basePrep + queuePenalty);

  // Remaining prep based on actual kitchen progress
  let remainingPrepMin = totalPrep;
  if (stageIdx >= 3) {
    remainingPrepMin = 0;
  } else if (stageIdx === 2 && order.prepStartedAt) {
    const started = toDateObject(order.prepStartedAt);
    const elapsedMin = Math.max(0, (now.getTime() - started.getTime()) / 60000);
    remainingPrepMin = Math.max(5, Math.round(totalPrep - elapsedMin));
  }

  // Distance & transit estimation
  let distanceKm: number | null = null;
  let transitMinutes = counterPickup ? 0 : estimateAddressZoneMinutes(order.deliveryAddress);
  let sourceLabel = counterPickup
    ? 'Counter pickup — no delivery transit required'
    : 'Approximate bakery & area estimate (GPS/Maps routing not active)';

  const activeGps: RiderLocation | undefined = order.riderLocation;
  if (!counterPickup && activeGps && typeof activeGps.lat === 'number' && typeof activeGps.lng === 'number') {
    const target = order.deliveryCoordinates || BAKERY_COORDINATES;
    distanceKm = Number(haversineDistanceKm(activeGps, target).toFixed(1));
    if (order.deliveryCoordinates) {
      // Average urban scooter speed ~22 km/h => ~2.75 min/km + 5 min buffer
      transitMinutes = Math.max(6, Math.round(distanceKm * 2.75 + 5));
      sourceLabel = mapsConfigured
        ? 'Updated with live rider GPS & Maps route configuration'
        : 'Approximate distance estimate from live rider GPS (Maps traffic API not configured)';
    } else {
      sourceLabel = 'Live rider GPS active (delivery destination coordinates approximate)';
    }
  } else if (!counterPickup && mapsConfigured) {
    sourceLabel = 'Approximate zone estimate (awaiting live rider GPS signal)';
  }

  // If Out for Delivery, count elapsed transit time since rider pickup
  if (!counterPickup && stageIdx === 5 && order.outForDeliveryAt) {
    const outAt = toDateObject(order.outForDeliveryAt);
    const elapsedTransit = Math.max(0, (now.getTime() - outAt.getTime()) / 60000);
    if (!order.deliveryCoordinates) {
      transitMinutes = Math.max(6, Math.round(transitMinutes - elapsedTransit));
    }
  }

  if (stageIdx === 6) {
    transitMinutes = 0;
    remainingPrepMin = 0;
  }

  // Rider dispatch buffer when no rider is free or awaiting rider
  let riderWaitMinutes = 0;
  if (!counterPickup && stageIdx < 4) {
    if (order.awaitingRider || availableRiderCount === 0) {
      riderWaitMinutes = 15;
    } else if (!order.assignedRiderId) {
      riderWaitMinutes = 5;
    }
  } else if (!counterPickup && stageIdx === 4) {
    // Rider Assigned, heading to bakery counter to collect
    riderWaitMinutes = 6;
  }

  const minRemaining = Math.max(
    stageIdx === 6 ? 0 : 5,
    remainingPrepMin + transitMinutes + Math.max(0, riderWaitMinutes - 2)
  );
  const maxRemaining = Math.max(
    minRemaining + (stageIdx >= 5 ? 8 : 15),
    minRemaining + (counterPickup ? 10 : 15)
  );

  const readyAt = new Date(now.getTime() + remainingPrepMin * 60000);
  const startAt = new Date(now.getTime() + minRemaining * 60000);
  const endAt = new Date(now.getTime() + maxRemaining * 60000);

  const prepLow = Math.max(5, Math.round(remainingPrepMin * 0.9));
  const prepHigh = Math.max(prepLow + 5, Math.round(remainingPrepMin * 1.15));

  return {
    prepMinutes: remainingPrepMin,
    prepRangeLabel: remainingPrepMin === 0 ? 'Prepared & Ready' : `${prepLow}–${prepHigh} mins`,
    deliveryMinutes: transitMinutes + riderWaitMinutes,
    totalMinutesMin: minRemaining,
    totalMinutesMax: maxRemaining,
    arrivalRangeLabel:
      stageIdx === 6
        ? 'Delivered'
        : `${formatTimeShort(startAt)} – ${formatTimeShort(endAt)} (~${minRemaining}–${maxRemaining} mins)`,
    estimatedReadyAtIso: readyAt.toISOString(),
    estimatedArrivalStartIso: startAt.toISOString(),
    estimatedArrivalEndIso: endAt.toISOString(),
    sourceLabel,
    distanceKm,
  };
}
