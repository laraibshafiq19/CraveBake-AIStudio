import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bike,
  Cake,
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  KeyRound,
  MapPin,
  PackageCheck,
  Phone,
  RefreshCw,
  ShoppingBag,
} from 'lucide-react';
import { useBakeryData } from '../context/BakeryDataContext';
import { BakeryOrder, OrderStatus } from '../types/bakery';
import { formatDateTime, formatPKRDecimal, formatReadableError, toDateObject } from '../utils/formatters';
import { sanitizeCustomization } from '../utils/itemCustomization';
import { ItemCustomizationSummary } from '../components/ItemCustomizationSummary';
import { calculateOrderEta } from '../utils/orderEta';
import {
  getCanonicalStatusLabel,
  isCounterPickupAddress,
  isOrderActiveQueue,
} from '../utils/orderTracking';

type KitchenFilterTab =
  | 'Active'
  | 'Order Placed'
  | 'Order Confirmed'
  | 'Preparing'
  | 'Ready for Pickup';

const KITCHEN_TABS: KitchenFilterTab[] = [
  'Active',
  'Order Placed',
  'Order Confirmed',
  'Preparing',
  'Ready for Pickup',
];

export const StaffKitchenPage: React.FC = () => {
  const {
    orders,
    riders,
    mapsConfigured,
    confirmOrder,
    startOrderPreparation,
    markOrderReady,
    retryRiderAssignment,
    verifyDeliveryOtpAndComplete,
  } = useBakeryData();

  const [activeTab, setActiveTab] = useState<KitchenFilterTab>('Active');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [pickupOtps, setPickupOtps] = useState<Record<string, string>>({});
  const [orderErrors, setOrderErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const activeQueueCount = useMemo(
    () => orders.filter((o) => isOrderActiveQueue(o.status)).length,
    [orders]
  );

  const availableRiders = useMemo(
    () => riders.filter((r) => r.active && r.available),
    [riders]
  );

  const queueCounts = useMemo(() => {
    const counts: Record<KitchenFilterTab, number> = {
      Active: 0,
      'Order Placed': 0,
      'Order Confirmed': 0,
      Preparing: 0,
      'Ready for Pickup': 0,
    };
    for (const ord of orders) {
      const canonical = getCanonicalStatusLabel(ord.status);
      if (
        canonical === 'Order Placed' ||
        canonical === 'Order Confirmed' ||
        canonical === 'Preparing' ||
        canonical === 'Ready for Pickup'
      ) {
        counts.Active += 1;
        counts[canonical] += 1;
      }
    }
    return counts;
  }, [orders]);

  const waitingForRiderOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          getCanonicalStatusLabel(o.status) === 'Ready for Pickup' &&
          !o.isCounterPickup &&
          !isCounterPickupAddress(o.deliveryAddress) &&
          (o.awaitingRider || !o.assignedRiderId)
      ),
    [orders]
  );

  const displayedOrders = useMemo(() => {
    return [...orders]
      .filter((ord) => {
        const canonical = getCanonicalStatusLabel(ord.status);
        if (activeTab === 'Active') {
          return (
            canonical === 'Order Placed' ||
            canonical === 'Order Confirmed' ||
            canonical === 'Preparing' ||
            canonical === 'Ready for Pickup'
          );
        }
        return canonical === activeTab;
      })
      .sort((a, b) => toDateObject(a.createdAt).getTime() - toDateObject(b.createdAt).getTime());
  }, [orders, activeTab]);

  const runAction = async (orderId: string, fn: () => Promise<void>, successMessage?: string) => {
    setBusyOrderId(orderId);
    setNotice(null);
    setOrderErrors((prev) => {
      const next = { ...prev };
      delete next[orderId];
      return next;
    });
    try {
      await fn();
      if (successMessage) setNotice(successMessage);
    } catch (err) {
      setOrderErrors((prev) => ({
        ...prev,
        [orderId]: formatReadableError(err, 'Action failed. Please try again.'),
      }));
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleRetryRider = async (ord: BakeryOrder) => {
    setBusyOrderId(ord.id);
    setNotice(null);
    setOrderErrors((prev) => {
      const next = { ...prev };
      delete next[ord.id];
      return next;
    });
    try {
      const assigned = await retryRiderAssignment(ord.id);
      if (assigned) {
        setNotice(`Order ${ord.orderCode} automatically assigned to an available rider.`);
      } else {
        setOrderErrors((prev) => ({
          ...prev,
          [ord.id]: 'No delivery riders are currently available. Order remains queued for dispatch.',
        }));
      }
    } catch (err) {
      setOrderErrors((prev) => ({
        ...prev,
        [ord.id]: formatReadableError(err, 'Unable to assign rider right now.'),
      }));
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleCounterPickupOtp = async (ord: BakeryOrder) => {
    const code = (pickupOtps[ord.id] || '').trim();
    await runAction(
      ord.id,
      async () => {
        await verifyDeliveryOtpAndComplete(ord.id, code);
        setPickupOtps((prev) => {
          const next = { ...prev };
          delete next[ord.id];
          return next;
        });
      },
      `Counter pickup verified and Order ${ord.orderCode} marked Delivered.`
    );
  };

  const stageBadgeStyle = (status: OrderStatus | string) => {
    const c = getCanonicalStatusLabel(status);
    if (c === 'Order Placed') return 'bg-[#D97706]/15 text-[#D97706]';
    if (c === 'Order Confirmed') return 'bg-[#2563EB]/15 text-[#2563EB]';
    if (c === 'Preparing') return 'bg-[#C58B55]/20 text-[#9A5F2C]';
    if (c === 'Ready for Pickup') return 'bg-[#16A34A]/15 text-[#16A34A]';
    return 'bg-[#513729]/10 text-[#513729]';
  };

  return (
    <div className="space-y-5">
      {/* Header & Active Rider Pool Summary */}
      <div className="bg-white border border-[#EADCCB] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#513729] text-[#FFF8EF] flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5 text-[#C58B55]" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-[#513729]">
                Bakery Kitchen &amp; Dispatch Queue
              </h2>
              <p className="text-xs text-[#513729]/65">
                Confirm incoming orders, manage preparation, and mark ready to trigger automatic rider dispatch
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-3 py-1.5 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] text-[#513729] font-medium inline-flex items-center gap-1.5">
              <ChefHat className="w-3.5 h-3.5 text-[#C58B55]" />
              {queueCounts.Active} Active Kitchen Order{queueCounts.Active === 1 ? '' : 's'}
            </span>
            <span
              className={`px-3 py-1.5 rounded-xl border font-medium inline-flex items-center gap-1.5 ${
                availableRiders.length > 0
                  ? 'bg-[#16A34A]/10 border-[#16A34A]/25 text-[#16A34A]'
                  : 'bg-[#D97706]/10 border-[#D97706]/25 text-[#D97706]'
              }`}
            >
              <Bike className="w-3.5 h-3.5" />
              {availableRiders.length} of {riders.filter((r) => r.active).length} Rider
              {riders.filter((r) => r.active).length === 1 ? '' : 's'} Available
            </span>
          </div>
        </div>

        {/* Rider Pool Strip */}
        {riders.length > 0 && (
          <div className="pt-3 border-t border-[#EADCCB] flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#513729]/55 mr-1">
              Rider Pool:
            </span>
            {riders.map((rider) => (
              <div
                key={rider.uid}
                className={`px-3 py-1.5 rounded-xl border inline-flex items-center gap-2 ${
                  !rider.active
                    ? 'bg-gray-50 border-gray-200 text-gray-500'
                    : rider.available
                      ? 'bg-[#FFF8EF] border-[#EADCCB] text-[#513729]'
                      : 'bg-[#D97706]/10 border-[#D97706]/25 text-[#92400E]'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    !rider.active ? 'bg-gray-400' : rider.available ? 'bg-[#16A34A]' : 'bg-[#D97706]'
                  }`}
                />
                <span className="font-medium">{rider.displayName}</span>
                <span className="font-mono-num text-[11px] opacity-75">
                  ({rider.activeOrderCount} active)
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Waiting for Rider Alert Banner */}
      {waitingForRiderOrders.length > 0 && (
        <div
          role="alert"
          className="bg-[#D97706]/10 border border-[#D97706]/35 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[#92400E]">
                {waitingForRiderOrders.length} Ready Order{waitingForRiderOrders.length === 1 ? '' : 's'} Waiting for Rider
              </p>
              <p className="text-xs text-[#92400E]/85">
                No free delivery riders were available when packed. Retry auto-assignment once a rider becomes available.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('Ready for Pickup')}
            className="px-3.5 py-2 rounded-xl bg-[#D97706] text-white text-xs font-semibold hover:bg-[#b45309] cursor-pointer"
          >
            View Waiting Orders
          </button>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="bg-[#16A34A]/10 border border-[#16A34A]/25 rounded-2xl px-4 py-3 text-xs font-medium text-[#16A34A] flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Stage Filter Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {KITCHEN_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-2 ${
              activeTab === tab
                ? 'bg-[#513729] text-white'
                : 'bg-white border border-[#EADCCB] text-[#513729] hover:border-[#C58B55]'
            }`}
          >
            <span>{tab === 'Active' ? 'All Kitchen Active' : tab}</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono-num font-bold ${
                activeTab === tab ? 'bg-white/20 text-white' : 'bg-[#FFF8EF] text-[#513729]'
              }`}
            >
              {queueCounts[tab]}
            </span>
          </button>
        ))}
      </div>

      {/* Kitchen Orders Grid */}
      {displayedOrders.length === 0 ? (
        <div className="bg-white border border-[#EADCCB] rounded-2xl p-10 text-center space-y-2">
          <PackageCheck className="w-8 h-8 text-[#C58B55] mx-auto" />
          <h3 className="font-display text-base font-semibold text-[#513729]">
            Kitchen Queue Clear
          </h3>
          <p className="text-xs text-[#513729]/65 max-w-md mx-auto">
            No orders are currently in the &ldquo;{activeTab}&rdquo; stage. New customer or custom orders will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {displayedOrders.map((ord) => {
            const canonical = getCanonicalStatusLabel(ord.status);
            const counterPickup = Boolean(
              ord.isCounterPickup || isCounterPickupAddress(ord.deliveryAddress)
            );
            const isBusy = busyOrderId === ord.id;
            const errMsg = orderErrors[ord.id];
            const eta = calculateOrderEta({
              order: ord,
              activeBakeryQueueCount: activeQueueCount,
              availableRiderCount: availableRiders.length,
              mapsConfigured,
            });
            const items = Array.isArray(ord.items) ? ord.items : [];
            const hasCustomizedItems = items.some((i) =>
              Boolean(sanitizeCustomization(i.customization))
            );

            return (
              <article
                key={ord.id}
                className="bg-white border border-[#EADCCB] rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-xs"
              >
                <div className="space-y-3">
                  {/* Card Top Bar */}
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EADCCB]/80 pb-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono-num text-sm font-bold text-[#513729]">
                          {ord.orderCode}
                        </span>
                        {ord.isCustomCake ? (
                          <span className="px-2 py-0.5 rounded-full bg-[#C58B55]/15 text-[#9A5F2C] text-[10px] font-semibold inline-flex items-center gap-1">
                            <Cake className="w-3 h-3" />
                            Custom Cake
                          </span>
                        ) : hasCustomizedItems ? (
                          <span className="px-2 py-0.5 rounded-full bg-[#C58B55]/15 text-[#9A5F2C] text-[10px] font-semibold">
                            Customized Order
                          </span>
                        ) : null}
                        {counterPickup && (
                          <span className="px-2 py-0.5 rounded-full bg-[#513729]/10 text-[#513729] text-[10px] font-semibold inline-flex items-center gap-1">
                            <ShoppingBag className="w-3 h-3" />
                            Counter Pickup
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-[#513729] mt-1">
                        {ord.customerName}
                        {ord.customerPhone && (
                          <span className="font-mono-num font-normal text-[#513729]/65 ml-2 inline-flex items-center gap-1">
                            <Phone className="w-3 h-3 text-[#C58B55]" />
                            {ord.customerPhone}
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="text-right space-y-1">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold ${stageBadgeStyle(
                          ord.status
                        )}`}
                      >
                        {canonical}
                      </span>
                      <p className="text-[11px] text-[#513729]/60 font-mono-num">
                        {ord.paymentStatus} · {formatPKRDecimal(ord.totalAmount)}
                      </p>
                    </div>
                  </div>

                  {/* Items & Custom Cake Details */}
                  <div className="bg-[#FFF8EF] border border-[#EADCCB]/80 rounded-xl p-3 space-y-2 text-xs">
                    {items.map((item, idx) => {
                      const cleanCustom = sanitizeCustomization(item.customization);
                      return (
                        <div key={`${ord.id}_k_${idx}`} className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#513729] font-medium">
                              <span className="font-mono-num font-bold text-[#C58B55] mr-1.5">
                                {item.quantity}×
                              </span>
                              {item.name}
                            </span>
                            <span className="font-mono-num text-[#513729]/70 shrink-0">
                              {formatPKRDecimal((item.unitPrice || 0) * (item.quantity || 1))}
                            </span>
                          </div>
                          <ItemCustomizationSummary
                            customization={cleanCustom}
                            unitPrice={item.unitPrice}
                            baseUnitPrice={item.baseUnitPrice}
                            variant="kitchen"
                          />
                        </div>
                      );
                    })}

                    {ord.isCustomCake && ord.customCake && (
                      <div className="pt-2 border-t border-[#EADCCB] text-[11px] text-[#513729]/80 space-y-0.5">
                        <p>
                          <strong>Spec:</strong> {ord.customCake.size} · {ord.customCake.flavor}
                        </p>
                        {ord.customCake.creamType && (
                          <p>
                            <strong>Cream:</strong> {ord.customCake.creamType}
                          </p>
                        )}
                        {ord.customCake.design && (
                          <p>
                            <strong>Design:</strong> {ord.customCake.design}
                          </p>
                        )}
                        {ord.customCake.toppings && ord.customCake.toppings.length > 0 && (
                          <p>
                            <strong>Toppings:</strong> {ord.customCake.toppings.join(', ')}
                          </p>
                        )}
                        {ord.customCake.message && (
                          <p>
                            <strong>Message:</strong> &ldquo;{ord.customCake.message}&rdquo;
                          </p>
                        )}
                      </div>
                    )}

                    {ord.specialInstructions && (
                      <p className="pt-2 border-t border-[#EADCCB] text-[11px] text-[#9A5F2C] font-medium">
                        Note: {ord.specialInstructions}
                      </p>
                    )}
                  </div>

                  {/* Address, Timestamps & Prep ETA */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#513729]/75">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <MapPin className="w-3.5 h-3.5 text-[#C58B55] shrink-0" />
                      <span className="truncate max-w-[260px]">
                        {ord.deliveryAddress || 'Counter Pickup'}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono-num shrink-0">
                      <Clock className="w-3.5 h-3.5 text-[#C58B55]" />
                      Prep ETA: {eta.prepRangeLabel}
                    </span>
                  </div>

                  <p className="text-[11px] text-[#513729]/55 font-mono-num">
                    Due {ord.deliveryDate || 'Today'} · Logged {formatDateTime(ord.createdAt)}
                  </p>
                </div>

                {/* Error Notice */}
                {errMsg && (
                  <div className="p-2.5 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#DC2626]">
                    {errMsg}
                  </div>
                )}

                {/* Event-Driven Stage Actions */}
                <div className="pt-3 border-t border-[#EADCCB] space-y-2.5">
                  {canonical === 'Order Placed' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        runAction(
                          ord.id,
                          () => confirmOrder(ord.id),
                          `Order ${ord.orderCode} confirmed for the kitchen queue.`
                        )
                      }
                      className="w-full py-2.5 px-4 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1d4ed8] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {isBusy ? 'Confirming...' : 'Confirm Order & Queue for Baking'}
                    </button>
                  )}

                  {canonical === 'Order Confirmed' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        runAction(
                          ord.id,
                          () => startOrderPreparation(ord.id),
                          `Preparation started for Order ${ord.orderCode}.`
                        )
                      }
                      className="w-full py-2.5 px-4 rounded-xl bg-[#C58B55] text-white text-xs font-semibold hover:bg-[#b07946] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <ChefHat className="w-4 h-4" />
                      {isBusy ? 'Starting...' : 'Start Preparing'}
                    </button>
                  )}

                  {canonical === 'Preparing' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        runAction(
                          ord.id,
                          () => markOrderReady(ord.id),
                          counterPickup
                            ? `Order ${ord.orderCode} is Ready for Counter Pickup.`
                            : `Order ${ord.orderCode} marked Ready — automatic rider dispatch triggered.`
                        )
                      }
                      className="w-full py-2.5 px-4 rounded-xl bg-[#16A34A] text-white text-xs font-semibold hover:bg-[#15803d] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <PackageCheck className="w-4 h-4" />
                      {isBusy
                        ? 'Marking Ready...'
                        : counterPickup
                          ? 'Mark Ready for Counter Pickup'
                          : 'Mark as Ready & Auto-Assign Rider'}
                    </button>
                  )}

                  {canonical === 'Ready for Pickup' && counterPickup && (
                    <div className="p-3 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] space-y-2">
                      <p className="text-[11px] font-semibold text-[#513729] inline-flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-[#C58B55]" />
                        Verify Customer Counter Pickup OTP
                      </p>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={pickupOtps[ord.id] || ''}
                          onChange={(e) =>
                            setPickupOtps((prev) => ({
                              ...prev,
                              [ord.id]: e.target.value.replace(/\D/g, ''),
                            }))
                          }
                          placeholder="Enter 4-digit OTP"
                          className="flex-1 px-3 py-2 rounded-xl border border-[#EADCCB] bg-white font-mono-num text-xs text-[#513729] focus:outline-none focus:border-[#C58B55]"
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleCounterPickupOtp(ord)}
                          className="px-3.5 py-2 rounded-xl bg-[#513729] text-white text-xs font-semibold hover:bg-[#3f2a1f] disabled:opacity-60 cursor-pointer shrink-0"
                        >
                          {isBusy ? 'Verifying...' : 'Verify & Collect'}
                        </button>
                      </div>
                    </div>
                  )}

                  {canonical === 'Ready for Pickup' && !counterPickup && (
                    <div className="p-3 rounded-xl bg-[#D97706]/10 border border-[#D97706]/30 flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs text-[#92400E]">
                        <p className="font-semibold">Waiting for Rider</p>
                        <p className="text-[11px] opacity-85">
                          No free rider at pack time. Retry auto-assign when a rider is free.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRetryRider(ord)}
                        className="px-3 py-2 rounded-xl bg-[#D97706] text-white text-xs font-semibold hover:bg-[#b45309] disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                        {isBusy ? 'Assigning...' : 'Retry Auto-Assign'}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
