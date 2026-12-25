import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bike,
  Calendar,
  ClipboardList,
  Clock,
  MapPin,
  PackageCheck,
  ShoppingBag,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBakeryData } from '../context/BakeryDataContext';
import { BakeryOrder, OrderItem } from '../types/bakery';
import { BakeryImage } from '../components/BakeryImage';
import { ItemCustomizationSummary } from '../components/ItemCustomizationSummary';
import { formatDateTime, formatPKR, formatReadableError, toDateObject } from '../utils/formatters';
import { sanitizeCustomization } from '../utils/itemCustomization';
import { calculateOrderEta } from '../utils/orderEta';
import { formatDiscountLabel } from '../utils/orderPricing';
import {
  getCanonicalStatusLabel,
  getFriendlyStatusMessage,
  getOrderStageIndex,
  isCounterPickupAddress,
  isOrderActiveQueue,
} from '../utils/orderTracking';

export const CustomerOrdersPage: React.FC = () => {
  const { firebaseUser, isPreviewMode } = useAuth();
  const { orders, products, riders, mapsConfigured, cancelCustomerOrder, dataLoading } = useBakeryData();
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const activeQueueCount = useMemo(
    () => orders.filter((o) => isOrderActiveQueue(o.status)).length,
    [orders]
  );

  const availableRiderCount = useMemo(
    () => riders.filter((r) => r.active && r.available).length,
    [riders]
  );

  const sortedOrders = useMemo(() => {
    const owned = isPreviewMode || !firebaseUser?.uid
      ? orders
      : orders.filter(
          (o) => o.ownerId === firebaseUser.uid || o.customerId === firebaseUser.uid
        );
    return [...owned].sort(
      (a, b) => toDateObject(b.createdAt).getTime() - toDateObject(a.createdAt).getTime()
    );
  }, [orders, firebaseUser?.uid, isPreviewMode]);

  const resolveItemImage = (item: OrderItem, order: BakeryOrder): string | undefined => {
    if (item.imageUrl) return item.imageUrl;
    const matched = products.find(
      (p) =>
        (item.productId && p.id === item.productId) ||
        (p.name || '').toLowerCase() === (item.name || '').toLowerCase()
    );
    if (matched?.imageUrl) return matched.imageUrl;
    if (order.isCustomCake && order.customCake?.referenceImageUrl) {
      return order.customCake.referenceImageUrl;
    }
    return undefined;
  };

  const statusTextColor = (status: string) => {
    const canonical = getCanonicalStatusLabel(status);
    if (canonical === 'Delivered' || canonical === 'Ready for Pickup') {
      return 'text-[#16A34A]';
    }
    if (canonical === 'Cancelled') return 'text-[#DC2626]';
    return 'text-[#C58B55]';
  };

  const handleCancel = async (orderId: string) => {
    if (cancellingId) return;
    setCancelError(null);
    setCancellingId(orderId);
    try {
      await cancelCustomerOrder(orderId);
    } catch (err) {
      setCancelError(formatReadableError(err, 'Unable to cancel this order right now.'));
    } finally {
      setCancellingId(null);
    }
  };

  if (dataLoading) {
    return (
      <div className="space-y-4">
        {[1, 2].map((i) => (
          <div key={i} className="h-44 rounded-2xl bg-white border border-[#EADCCB] animate-pulse" />
        ))}
      </div>
    );
  }

  if (sortedOrders.length === 0) {
    return (
      <div className="max-w-lg mx-auto bg-white border border-[#EADCCB] rounded-2xl p-10 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-[#FFF8EF] border border-[#EADCCB] text-[#C58B55] flex items-center justify-center mx-auto">
          <ClipboardList className="w-6 h-6" />
        </div>
        <h2 className="font-display text-xl font-semibold text-[#513729]">No Orders Yet</h2>
        <p className="text-xs text-[#513729]/70 leading-relaxed">
          You haven&apos;t placed any bakery orders yet. Explore our fresh cakes, cupcakes, pastries, cookies, and bread to place your first order.
        </p>
        <Link
          to="/home"
          className="inline-flex items-center gap-2 mt-2 px-5 py-2.5 rounded-xl bg-[#513729] text-white text-xs font-semibold hover:bg-[#3e291e] transition-colors"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          Browse Bakery Menu
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {cancelError && (
        <div role="alert" className="p-3 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#DC2626]">
          {cancelError}
        </div>
      )}
      {sortedOrders.map((order) => {
        const stageIdx = getOrderStageIndex(order.status);
        const canCancel = stageIdx === 0;
        const statusLabel = getCanonicalStatusLabel(order.status);
        const isCounterPickup = Boolean(
          order.isCounterPickup || isCounterPickupAddress(order.deliveryAddress)
        );
        const isWaitingForRider =
          statusLabel === 'Ready for Pickup' &&
          !isCounterPickup &&
          (Boolean(order.awaitingRider) || !order.assignedRiderId);
        const friendlyMessage = getFriendlyStatusMessage(order.status, {
          awaitingRider: isWaitingForRider,
          isCounterPickup,
          assignedRiderName: order.assignedRiderName,
        });
        const eta = calculateOrderEta({
          order,
          activeBakeryQueueCount: activeQueueCount,
          availableRiderCount,
          mapsConfigured,
        });
        const orderItems = Array.isArray(order.items) ? order.items : [];

        return (
          <article
            key={order.id}
            className="bg-white border border-[#EADCCB] rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EADCCB]/80 pb-4">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <PackageCheck className="w-4 h-4 text-[#C58B55]" />
                  <h3 className="font-display text-base font-semibold text-[#513729]">
                    Order #{order.orderCode}
                  </h3>
                  {isWaitingForRider && (
                    <span className="px-2 py-0.5 rounded-full bg-[#D97706]/15 text-[#92400E] text-[10px] font-semibold">
                      Waiting for Rider
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#513729]/65 mt-1 flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#C58B55]" />
                    Placed {order.orderDate}
                  </span>
                  {statusLabel !== 'Cancelled' && statusLabel !== 'Delivered' && (
                    <span className="inline-flex items-center gap-1 text-[#513729] font-medium">
                      <Clock className="w-3.5 h-3.5 text-[#C58B55]" />
                      Est. {eta.arrivalRangeLabel}
                    </span>
                  )}
                </p>
              </div>

              <div className="text-left sm:text-right">
                <span className={`text-xs font-bold ${statusTextColor(order.status)}`}>
                  {statusLabel}
                </span>
                <p className="text-[11px] text-[#513729]/65 mt-0.5">
                  Payment: {order.paymentStatus}
                  {order.paymentMethod ? ` · ${order.paymentMethod}` : ''}
                </p>
                <p className="text-[11px] text-[#513729]/55 mt-0.5 font-mono-num">
                  Updated {formatDateTime(order.updatedAt || order.createdAt)}
                </p>
              </div>
            </div>

            <div className="text-xs text-[#513729]/85 bg-[#FFF8EF] border border-[#EADCCB]/70 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <span>{friendlyMessage}</span>
              {order.assignedRiderName && (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#513729]">
                  <Bike className="w-3.5 h-3.5 text-[#C58B55]" />
                  Rider: {order.assignedRiderName}
                </span>
              )}
            </div>

            <div className="divide-y divide-[#EADCCB]/60">
              {orderItems.map((item, idx) => {
                const cleanCustom = sanitizeCustomization(item.customization);
                return (
                  <div key={`${order.id}_${idx}`} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <BakeryImage
                        src={resolveItemImage(item, order)}
                        alt={item.name}
                        className="w-11 h-11 rounded-xl border border-[#EADCCB] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="text-[#513729] font-medium block truncate">
                          {item.name}
                        </span>
                        <span className="text-[#513729]/60 font-mono-num">
                          Qty: {item.quantity} · {formatPKR(Number(item.unitPrice) || 0)} each
                        </span>
                        <ItemCustomizationSummary
                          customization={cleanCustom}
                          unitPrice={item.unitPrice}
                          baseUnitPrice={item.baseUnitPrice}
                          variant="customer"
                        />
                      </div>
                    </div>
                    <span className="font-mono-num text-[#513729] font-semibold shrink-0">
                      {formatPKR((Number(item.unitPrice) || 0) * (Number(item.quantity) || 1))}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-[#EADCCB] flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#513729]/75 space-y-1 min-w-0">
                {order.deliveryAddress && (
                  <p className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#C58B55] shrink-0" />
                    <span className="truncate max-w-xs sm:max-w-md">{order.deliveryAddress}</span>
                  </p>
                )}
                {order.specialInstructions && (
                  <p className="text-[11px] text-[#513729]/65">Note: {order.specialInstructions}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 ml-auto">
                <div className="text-right mr-1">
                  {(order.discountAmount || 0) > 0 && (
                    <span className="text-[10px] text-[#16A34A] font-medium block">
                      {formatDiscountLabel(order.discountRate)} (-{formatPKR(order.discountAmount || 0)})
                    </span>
                  )}
                  <span className="text-[11px] text-[#513729]/65 block">Order Total</span>
                  <span className="font-mono-num text-base font-bold text-[#513729]">
                    {formatPKR(order.totalAmount)}
                  </span>
                </div>

                {canCancel && (
                  <button
                    type="button"
                    disabled={cancellingId === order.id}
                    onClick={() => handleCancel(order.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DC2626]/30 text-xs font-medium text-[#DC2626] hover:bg-[#DC2626]/10 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    {cancellingId === order.id ? 'Cancelling...' : 'Cancel'}
                  </button>
                )}

                <Link
                  to={`/track-order/${order.id}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C58B55] text-white text-xs font-semibold hover:bg-[#b57a44] transition-colors shadow-xs whitespace-nowrap"
                >
                  <span>Track My Order</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
};
