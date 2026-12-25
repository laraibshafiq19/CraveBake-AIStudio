import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  ArrowLeft,
  Bike,
  Calendar,
  Check,
  CheckCircle2,
  ChefHat,
  ClipboardCheck,
  Clock,
  CreditCard,
  History,
  Info,
  KeyRound,
  LocateFixed,
  MapPin,
  Package,
  PackageCheck,
  Phone,
  ShieldCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBakeryData } from '../context/BakeryDataContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { BakeryOrder, OrderItem } from '../types/bakery';
import { BakeryImage } from '../components/BakeryImage';
import { ItemCustomizationSummary } from '../components/ItemCustomizationSummary';
import { formatDateTime, formatPKR, formatReadableError } from '../utils/formatters';
import { sanitizeCustomization } from '../utils/itemCustomization';
import { calculateOrderEta } from '../utils/orderEta';
import { formatDiscountLabel } from '../utils/orderPricing';
import {
  getCanonicalStatusLabel,
  getFriendlyStatusMessage,
  getOrderStageIndex,
  isCounterPickupAddress,
  isOrderActiveQueue,
  ORDER_TRACKING_STAGES,
} from '../utils/orderTracking';

const STAGE_ICONS = [
  ClipboardCheck,
  CheckCircle2,
  ChefHat,
  PackageCheck,
  Bike,
  Truck,
  Package,
];

export const CustomerOrderTrackingPage: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const { firebaseUser, isPreviewMode } = useAuth();
  const {
    orders,
    orderSecrets,
    products,
    riders,
    mapsConfigured,
    cancelCustomerOrder,
  } = useBakeryData();

  const [liveOrder, setLiveOrder] = useState<BakeryOrder | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [notFoundOrDenied, setNotFoundOrDenied] = useState<boolean>(false);
  const [cancelling, setCancelling] = useState<boolean>(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => {
    if (!isPreviewMode) return;
    if (!orderId) {
      setNotFoundOrDenied(true);
      setLoading(false);
      return;
    }
    const matched = orders.find((o) => o.id === orderId) || null;
    setLiveOrder(matched);
    setNotFoundOrDenied(!matched);
    setLoading(false);
  }, [orderId, isPreviewMode, orders]);

  useEffect(() => {
    if (isPreviewMode) return;
    if (!orderId) {
      setNotFoundOrDenied(true);
      setLoading(false);
      return;
    }
    if (!firebaseUser?.emailVerified) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setNotFoundOrDenied(false);

    const orderRef = doc(db, 'orders', orderId);
    const unsub = onSnapshot(
      orderRef,
      (snap) => {
        if (!snap.exists()) {
          setLiveOrder(null);
          setNotFoundOrDenied(true);
          setLoading(false);
          return;
        }
        const data = snap.data() as Omit<BakeryOrder, 'id'>;
        // Strictly ensure logged-in customer can only view their own order
        const isOwned =
          data.ownerId === firebaseUser.uid ||
          data.customerId === firebaseUser.uid;
        if (!isOwned) {
          setLiveOrder(null);
          setNotFoundOrDenied(true);
          setLoading(false);
          return;
        }
        setLiveOrder({ id: snap.id, ...data });
        setNotFoundOrDenied(false);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        const code = (err as { code?: string })?.code || '';
        if (code === 'permission-denied') {
          setNotFoundOrDenied(true);
          return;
        }
        handleFirestoreError(err, OperationType.GET, `orders/${orderId}`);
      }
    );

    return () => unsub();
  }, [orderId, firebaseUser?.uid, firebaseUser?.emailVerified, isPreviewMode]);

  const activeQueueCount = useMemo(
    () => orders.filter((o) => isOrderActiveQueue(o.status)).length,
    [orders]
  );

  const availableRiderCount = useMemo(
    () => riders.filter((r) => r.active && r.available).length,
    [riders]
  );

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

  const handleCancelOrder = async () => {
    if (!liveOrder || cancelling) return;
    setCancelError(null);
    setCancelling(true);
    try {
      await cancelCustomerOrder(liveOrder.id);
    } catch (err) {
      setCancelError(formatReadableError(err, 'Unable to cancel this order right now.'));
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5 max-w-5xl mx-auto">
        <div className="h-10 w-44 rounded-xl bg-white border border-[#EADCCB] animate-pulse" />
        <div className="h-56 rounded-2xl bg-white border border-[#EADCCB] animate-pulse" />
        <div className="h-64 rounded-2xl bg-white border border-[#EADCCB] animate-pulse" />
      </div>
    );
  }

  if (notFoundOrDenied || !liveOrder) {
    return (
      <div className="max-w-lg mx-auto bg-white border border-[#EADCCB] rounded-2xl p-10 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-[#FFF8EF] border border-[#EADCCB] text-[#C58B55] flex items-center justify-center mx-auto">
          <Package className="w-6 h-6" />
        </div>
        <h2 className="font-display text-xl font-semibold text-[#513729]">Order Not Found</h2>
        <p className="text-xs text-[#513729]/70 leading-relaxed">
          We could not find that order under your customer account. Please return to My Orders to view your orders.
        </p>
        <Link
          to="/my-orders"
          className="inline-flex items-center gap-2 mt-2 px-5 py-2.5 rounded-xl bg-[#513729] text-white text-xs font-semibold hover:bg-[#3e291e] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to My Orders
        </Link>
      </div>
    );
  }

  const stageIndex = getOrderStageIndex(liveOrder.status);
  const lastStageIdx = ORDER_TRACKING_STAGES.length - 1; // 6
  const isCancelled = liveOrder.status === 'Cancelled' || stageIndex === -1;
  const statusLabel = getCanonicalStatusLabel(liveOrder.status);
  const isCounterPickup = Boolean(
    liveOrder.isCounterPickup || isCounterPickupAddress(liveOrder.deliveryAddress)
  );
  const isWaitingForRider =
    statusLabel === 'Ready for Pickup' &&
    !isCounterPickup &&
    (Boolean(liveOrder.awaitingRider) || !liveOrder.assignedRiderId);
  const friendlyMessage = getFriendlyStatusMessage(liveOrder.status, {
    awaitingRider: isWaitingForRider,
    isCounterPickup,
    assignedRiderName: liveOrder.assignedRiderName,
  });
  const lastUpdatedLabel = formatDateTime(liveOrder.updatedAt || liveOrder.createdAt);
  const orderItems = Array.isArray(liveOrder.items) ? liveOrder.items : [];
  const totalQuantity = orderItems.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
  const canCancel = stageIndex === 0 && !isCancelled;
  const progressPercent = isCancelled ? 0 : Math.max(0, Math.min(100, (stageIndex / lastStageIdx) * 100));

  const eta = calculateOrderEta({
    order: liveOrder,
    activeBakeryQueueCount: activeQueueCount,
    availableRiderCount,
    mapsConfigured,
  });
  const secret = orderSecrets[liveOrder.id];
  const trackingEvents = Array.isArray(liveOrder.trackingHistory)
    ? [...liveOrder.trackingHistory].reverse()
    : [];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top Back Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/my-orders"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#EADCCB] text-xs font-semibold text-[#513729] hover:border-[#C58B55] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#C58B55]" />
          Back to My Orders
        </Link>

        {canCancel && (
          <button
            type="button"
            disabled={cancelling}
            onClick={handleCancelOrder}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DC2626]/30 bg-white text-xs font-semibold text-[#DC2626] hover:bg-[#DC2626]/10 transition-colors cursor-pointer disabled:opacity-50"
          >
            <XCircle className="w-3.5 h-3.5" />
            {cancelling ? 'Cancelling Order...' : 'Cancel Order'}
          </button>
        )}
      </div>

      {cancelError && (
        <div role="alert" className="p-3 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#DC2626]">
          {cancelError}
        </div>
      )}

      {/* Live Status Banner + 7-Stage Tracking Timeline */}
      <section className="bg-white border border-[#EADCCB] rounded-2xl p-5 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EADCCB] pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#C58B55]">
                Order ID · <span className="font-mono-num">{liveOrder.orderCode}</span>
              </p>
              {isWaitingForRider && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#D97706]/15 text-[#92400E] text-[11px] font-semibold">
                  Waiting for Rider
                </span>
              )}
              {isCounterPickup && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#513729]/10 text-[#513729] text-[11px] font-semibold">
                  Counter Pickup
                </span>
              )}
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#513729]">
              {statusLabel}
            </h2>
            <p className="text-sm text-[#513729]/80">{friendlyMessage}</p>
          </div>

          <div className="bg-[#FFF8EF] border border-[#EADCCB] rounded-xl px-4 py-3 text-left sm:text-right shrink-0">
            <p className="text-[11px] text-[#513729]/65">Latest Real-Time Update</p>
            <p className="text-xs font-semibold text-[#513729] font-mono-num mt-0.5 inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#C58B55]" />
              {lastUpdatedLabel}
            </p>
          </div>
        </div>

        {/* Waiting for Rider Notice */}
        {isWaitingForRider && (
          <div className="rounded-xl bg-[#D97706]/10 border border-[#D97706]/30 p-3.5 text-xs text-[#92400E] flex items-start gap-2.5">
            <Bike className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
            <span>
              Your treats are freshly packed at CRAVEBAKE. Our dispatch system is waiting for the next free delivery rider and will assign one automatically.
            </span>
          </div>
        )}

        {/* Visual 7-Stage Order Tracking Timeline */}
        {isCancelled ? (
          <div className="rounded-2xl bg-[#DC2626]/5 border border-[#DC2626]/25 p-5 flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-[#DC2626] text-white flex items-center justify-center shrink-0">
              <XCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-base font-semibold text-[#DC2626]">
                Order Cancelled
              </h3>
              <p className="text-xs text-[#513729]/80 leading-relaxed">
                This order was cancelled on <span className="font-mono-num font-medium">{lastUpdatedLabel}</span>.
                If you placed this order by mistake or would like to reorder, you can browse our fresh bakery menu anytime.
              </p>
              <Link
                to="/home"
                className="inline-flex items-center gap-1.5 mt-2 text-xs font-semibold text-[#C58B55] hover:underline"
              >
                Browse Bakery Menu
              </Link>
            </div>
          </div>
        ) : (
          <div>
            {/* Desktop Horizontal Progress Tracker (7 Stages) */}
            <div className="hidden md:block pt-2 pb-1">
              <div className="relative">
                {/* Base Connector Track */}
                <div
                  aria-hidden="true"
                  className="absolute top-5 left-[7.143%] right-[7.143%] h-1 rounded-full bg-[#E5E7EB]"
                />
                {/* Completed Progress Fill */}
                <div
                  aria-hidden="true"
                  className="absolute top-5 left-[7.143%] h-1 rounded-full bg-[#16A34A] transition-all duration-300"
                  style={{ width: `calc(${progressPercent}% * 0.8571)` }}
                />

                <ol className="relative grid grid-cols-7 gap-1.5">
                  {ORDER_TRACKING_STAGES.map((stage, idx) => {
                    const isCompleted = idx < stageIndex || stageIndex === lastStageIdx;
                    const isCurrent = idx === stageIndex && stageIndex < lastStageIdx;
                    const StageIcon = STAGE_ICONS[idx] || Package;

                    return (
                      <li key={stage.key} className="flex flex-col items-center text-center px-1">
                        <div
                          className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition-all duration-200 z-10 ${
                            isCompleted
                              ? 'bg-[#16A34A] border-[#16A34A] text-white shadow-xs'
                              : isCurrent
                                ? 'bg-[#C58B55] border-[#C58B55] text-white ring-4 ring-[#C58B55]/25 shadow-sm'
                                : 'bg-[#F3F4F6] border-[#D1D5DB] text-[#9CA3AF]'
                          }`}
                        >
                          {isCompleted ? (
                            <Check className="w-5 h-5 stroke-[2.5]" />
                          ) : (
                            <StageIcon className="w-4 h-4" />
                          )}
                        </div>
                        <p
                          className={`mt-2.5 text-[11px] leading-tight ${
                            isCompleted
                              ? 'font-semibold text-[#16A34A]'
                              : isCurrent
                                ? 'font-bold text-[#C58B55]'
                                : 'font-medium text-[#9CA3AF]'
                          }`}
                        >
                          {stage.label}
                        </p>
                        <p className="mt-1 text-[10px] text-[#513729]/60 leading-snug">
                          {isCompleted ? 'Completed' : isCurrent ? 'In Progress' : 'Upcoming'}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>

            {/* Mobile Vertical Progress Timeline */}
            <ol className="md:hidden space-y-0">
              {ORDER_TRACKING_STAGES.map((stage, idx) => {
                const isCompleted = idx < stageIndex || stageIndex === lastStageIdx;
                const isCurrent = idx === stageIndex && stageIndex < lastStageIdx;
                const isLast = idx === lastStageIdx;
                const StageIcon = STAGE_ICONS[idx] || Package;

                return (
                  <li key={stage.key} className="flex items-stretch gap-3.5">
                    <div className="flex flex-col items-center">
                      <div
                        className={`w-9 h-9 rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-200 ${
                          isCompleted
                            ? 'bg-[#16A34A] border-[#16A34A] text-white'
                            : isCurrent
                              ? 'bg-[#C58B55] border-[#C58B55] text-white ring-4 ring-[#C58B55]/25'
                              : 'bg-[#F3F4F6] border-[#D1D5DB] text-[#9CA3AF]'
                        }`}
                      >
                        {isCompleted ? (
                          <Check className="w-4 h-4 stroke-[2.5]" />
                        ) : (
                          <StageIcon className="w-4 h-4" />
                        )}
                      </div>
                      {!isLast && (
                        <div
                          aria-hidden="true"
                          className={`w-0.5 flex-1 my-1 min-h-[24px] ${
                            idx < stageIndex ? 'bg-[#16A34A]' : 'bg-[#E5E7EB]'
                          }`}
                        />
                      )}
                    </div>

                    <div className="pb-5 min-w-0 flex-1 pt-1">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`text-sm ${
                            isCompleted
                              ? 'font-semibold text-[#16A34A]'
                              : isCurrent
                                ? 'font-bold text-[#C58B55]'
                                : 'font-medium text-[#9CA3AF]'
                          }`}
                        >
                          {stage.stepNumber}. {stage.label}
                        </p>
                        <span
                          className={`text-[11px] font-medium ${
                            isCompleted
                              ? 'text-[#16A34A]'
                              : isCurrent
                                ? 'text-[#C58B55]'
                                : 'text-[#9CA3AF]'
                          }`}
                        >
                          {isCompleted ? 'Completed' : isCurrent ? 'Current' : 'Upcoming'}
                        </span>
                      </div>
                      <p className="text-xs text-[#513729]/65 mt-0.5">{stage.detail}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </section>

      {/* Dynamic ETA, Private Delivery OTP & Assigned Rider Row */}
      {!isCancelled && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Live ETA Card */}
          <div className="bg-white border border-[#EADCCB] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#513729] inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#C58B55]" />
                Estimated Arrival
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#FFF8EF] border border-[#EADCCB] text-[10px] font-semibold text-[#513729]">
                {statusLabel === 'Delivered' ? 'Completed' : 'Dynamic ETA'}
              </span>
            </div>

            <p className="font-display text-lg font-semibold text-[#513729]">
              {eta.arrivalRangeLabel}
            </p>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-[#FFF8EF] border border-[#EADCCB]/80">
                <span className="text-[10px] text-[#513729]/60 block">Kitchen Prep</span>
                <span className="font-mono-num font-semibold text-[#513729]">{eta.prepRangeLabel}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FFF8EF] border border-[#EADCCB]/80">
                <span className="text-[10px] text-[#513729]/60 block">Transit Estimate</span>
                <span className="font-mono-num font-semibold text-[#513729]">
                  {isCounterPickup
                    ? 'Counter Pickup'
                    : eta.deliveryMinutes === 0
                      ? 'Delivered'
                      : `~${eta.deliveryMinutes} mins`}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-[#513729]/65 flex items-start gap-1.5 leading-snug">
              <Info className="w-3.5 h-3.5 text-[#C58B55] shrink-0 mt-0.5" />
              <span>{eta.sourceLabel}</span>
            </p>
          </div>

          {/* Private 4-Digit Delivery Verification OTP Card */}
          <div className="bg-white border border-[#EADCCB] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#513729] inline-flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-[#C58B55]" />
                {isCounterPickup ? 'Counter Pickup OTP' : 'Delivery Verification OTP'}
              </span>
              {liveOrder.otpVerified || statusLabel === 'Delivered' ? (
                <span className="px-2 py-0.5 rounded-full bg-[#16A34A]/15 text-[#16A34A] text-[10px] font-semibold inline-flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  Verified
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-[#C58B55]/15 text-[#9A5F2C] text-[10px] font-semibold">
                  Private Code
                </span>
              )}
            </div>

            {liveOrder.otpVerified || statusLabel === 'Delivered' ? (
              <div className="p-3.5 rounded-xl bg-[#16A34A]/10 border border-[#16A34A]/25 text-xs text-[#16A34A] space-y-1">
                <p className="font-semibold">Handover Verified</p>
                <p className="text-[11px] opacity-85">
                  Your delivery verification OTP was confirmed when handing over your order.
                </p>
              </div>
            ) : secret?.otpCode ? (
              <>
                <div className="py-3 px-4 rounded-xl bg-[#513729] text-[#FFF8EF] text-center">
                  <span className="text-[10px] uppercase tracking-widest text-[#EADCCB]/75 block mb-1">
                    Share Only Upon Arrival
                  </span>
                  <span className="font-mono-num text-3xl font-bold tracking-[0.35em]">
                    {secret.otpCode}
                  </span>
                </div>
                <p className="text-[11px] text-[#513729]/70 leading-snug">
                  {isCounterPickup
                    ? 'Show this 4-digit OTP to CRAVEBAKE counter staff when collecting your order.'
                    : 'Share this 4-digit OTP with your delivery rider only when your order arrives at your door.'}
                </p>
              </>
            ) : (
              <p className="text-xs text-[#513729]/65 py-2">
                Verification OTP is private to the ordering customer account.
              </p>
            )}
          </div>

          {/* Assigned Rider & Live GPS Card */}
          <div className="bg-white border border-[#EADCCB] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#513729] inline-flex items-center gap-1.5">
                <Bike className="w-4 h-4 text-[#C58B55]" />
                {isCounterPickup ? 'Pickup Location' : 'Assigned Delivery Rider'}
              </span>
              {liveOrder.riderLocation && (
                <span className="px-2 py-0.5 rounded-full bg-[#16A34A]/15 text-[#16A34A] text-[10px] font-semibold inline-flex items-center gap-1">
                  <LocateFixed className="w-3 h-3" />
                  GPS Active
                </span>
              )}
            </div>

            {isCounterPickup ? (
              <div className="p-3.5 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] text-xs space-y-1">
                <p className="font-semibold text-[#513729]">CRAVEBAKE Flagship Counter</p>
                <p className="text-[#513729]/75">
                  No rider needed — collect directly at the bakery counter when Ready for Pickup.
                </p>
              </div>
            ) : liveOrder.assignedRiderName ? (
              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] space-y-1">
                  <p className="font-semibold text-sm text-[#513729]">{liveOrder.assignedRiderName}</p>
                  {liveOrder.assignedRiderPhone && (
                    <a
                      href={`tel:${liveOrder.assignedRiderPhone}`}
                      className="inline-flex items-center gap-1.5 font-mono-num text-[#C58B55] hover:underline"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      {liveOrder.assignedRiderPhone}
                    </a>
                  )}
                  {Boolean(liveOrder.riderAssignedAt) && (
                    <p className="text-[11px] text-[#513729]/60 font-mono-num">
                      Assigned {formatDateTime(liveOrder.riderAssignedAt)}
                    </p>
                  )}
                </div>

                {liveOrder.riderLocation ? (
                  <div className="p-2.5 rounded-xl bg-[#16A34A]/10 border border-[#16A34A]/25 text-[11px] text-[#16A34A] space-y-0.5">
                    <p className="font-semibold font-mono-num">
                      GPS: {liveOrder.riderLocation.lat}, {liveOrder.riderLocation.lng}
                    </p>
                    <p className="opacity-85">
                      Updated {formatDateTime(liveOrder.riderLocation.updatedAt)}
                      {eta.distanceKm !== null ? ` · ~${eta.distanceKm} km reference` : ''}
                    </p>
                  </div>
                ) : (
                  <p className="text-[11px] text-[#513729]/65">
                    Live GPS coordinates will appear here if your rider enables GPS sharing while en route.
                  </p>
                )}
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] text-xs text-[#513729]/75 space-y-1">
                <p className="font-semibold text-[#513729]">
                  {isWaitingForRider ? 'Waiting for Next Free Rider' : 'Rider Dispatched Automatically When Ready'}
                </p>
                <p className="text-[11px]">
                  As soon as kitchen staff mark your order Ready, our system assigns the least-loaded available rider.
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Key Order Metadata Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#EADCCB] rounded-2xl p-4 space-y-1">
          <span className="text-[11px] text-[#513729]/60 inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#C58B55]" />
            Order Date
          </span>
          <p className="font-mono-num text-sm font-semibold text-[#513729]">
            {liveOrder.orderDate || formatDateTime(liveOrder.createdAt)}
          </p>
        </div>

        <div className="bg-white border border-[#EADCCB] rounded-2xl p-4 space-y-1">
          <span className="text-[11px] text-[#513729]/60 inline-flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5 text-[#C58B55]" />
            Scheduled Date
          </span>
          <p className="font-mono-num text-sm font-semibold text-[#513729]">
            {liveOrder.deliveryDate || 'Same Day'}
          </p>
        </div>

        <div className="bg-white border border-[#EADCCB] rounded-2xl p-4 space-y-1">
          <span className="text-[11px] text-[#513729]/60 inline-flex items-center gap-1.5">
            <CreditCard className="w-3.5 h-3.5 text-[#C58B55]" />
            Payment Status
          </span>
          <p
            className={`text-sm font-semibold ${
              liveOrder.paymentStatus === 'Paid'
                ? 'text-[#16A34A]'
                : liveOrder.paymentStatus === 'Partial'
                  ? 'text-[#D97706]'
                  : 'text-[#513729]'
            }`}
          >
            {liveOrder.paymentStatus}
            {liveOrder.paymentMethod ? ` · ${liveOrder.paymentMethod}` : ''}
          </p>
        </div>

        <div className="bg-white border border-[#EADCCB] rounded-2xl p-4 space-y-1">
          <span className="text-[11px] text-[#513729]/60 inline-flex items-center gap-1.5">
            <PackageCheck className="w-3.5 h-3.5 text-[#C58B55]" />
            Total Price ({totalQuantity} item{totalQuantity === 1 ? '' : 's'})
          </span>
          <p className="font-mono-num text-base font-bold text-[#513729]">
            {formatPKR(liveOrder.totalAmount)}
          </p>
        </div>
      </section>

      {/* Ordered Products Breakdown */}
      <section className="bg-white border border-[#EADCCB] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EADCCB] flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-[#513729]">
              Ordered Items
            </h3>
            <p className="text-xs text-[#513729]/65">
              Items included in Order #{liveOrder.orderCode}
            </p>
          </div>
          <span className="font-mono-num text-xs font-semibold text-[#513729]/75">
            {totalQuantity} unit(s)
          </span>
        </div>

        <div className="divide-y divide-[#EADCCB]">
          {orderItems.map((item, idx) => {
            const img = resolveItemImage(item, liveOrder);
            const qty = Number(item.quantity) || 1;
            const unitPrice = Number(item.unitPrice) || 0;
            const cleanCustom = sanitizeCustomization(item.customization);
            return (
              <div key={`${liveOrder.id}_item_${idx}`} className="p-4 sm:p-5 flex items-start gap-4">
                <BakeryImage
                  src={img}
                  alt={item.name}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl border border-[#EADCCB] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <h4 className="font-display text-sm sm:text-base font-semibold text-[#513729] truncate">
                    {item.name}
                  </h4>
                  <p className="text-xs text-[#513729]/70 mt-0.5 font-mono-num">
                    Quantity: {qty} · Unit Price: {formatPKR(unitPrice)}
                  </p>
                  <ItemCustomizationSummary
                    customization={cleanCustom}
                    unitPrice={unitPrice}
                    baseUnitPrice={item.baseUnitPrice}
                    variant="customer"
                  />
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[11px] text-[#513729]/60 block">Subtotal</span>
                  <span className="font-mono-num text-sm sm:text-base font-bold text-[#513729]">
                    {formatPKR(unitPrice * qty)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {liveOrder.isCustomCake && liveOrder.customCake && (
          <div className="px-5 py-3.5 bg-[#FFF8EF]/50 border-t border-[#EADCCB] text-xs text-[#513729] space-y-1">
            <p className="font-semibold">Custom Cake Specification</p>
            <p><span className="text-[#513729]/65">Size:</span> {liveOrder.customCake.size} · <span className="text-[#513729]/65">Flavour:</span> {liveOrder.customCake.flavor}</p>
            {liveOrder.customCake.creamType && (
              <p><span className="text-[#513729]/65">Cream:</span> {liveOrder.customCake.creamType}</p>
            )}
            {liveOrder.customCake.design && (
              <p><span className="text-[#513729]/65">Design:</span> {liveOrder.customCake.design}</p>
            )}
            {liveOrder.customCake.toppings && liveOrder.customCake.toppings.length > 0 && (
              <p><span className="text-[#513729]/65">Toppings:</span> {liveOrder.customCake.toppings.join(', ')}</p>
            )}
            {liveOrder.customCake.message && (
              <p><span className="text-[#513729]/65">Text on Cake:</span> &ldquo;{liveOrder.customCake.message}&rdquo;</p>
            )}
          </div>
        )}

        <div className="px-5 py-4 bg-[#FFF8EF]/70 border-t border-[#EADCCB] flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="space-y-1 text-[#513729]/80">
            {liveOrder.deliveryAddress && (
              <p className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#C58B55] shrink-0" />
                <span>{liveOrder.deliveryAddress}</span>
              </p>
            )}
            {liveOrder.customerPhone && (
              <p className="inline-flex items-center gap-1.5 sm:ml-4">
                <Phone className="w-3.5 h-3.5 text-[#C58B55] shrink-0" />
                <span className="font-mono-num">{liveOrder.customerPhone}</span>
              </p>
            )}
            {liveOrder.specialInstructions && (
              <p className="text-[11px] text-[#513729]/65">
                Note: {liveOrder.specialInstructions}
              </p>
            )}
          </div>

          <div className="ml-auto text-right">
            {(liveOrder.discountAmount || 0) > 0 && (
              <span className="text-[11px] text-[#16A34A] font-medium block">
                {formatDiscountLabel(liveOrder.discountRate)}: - {formatPKR(liveOrder.discountAmount || 0)}
              </span>
            )}
            <span className="text-[11px] text-[#513729]/65 block">Order Total</span>
            <span className="font-mono-num text-lg font-bold text-[#513729]">
              {formatPKR(liveOrder.totalAmount)}
            </span>
          </div>
        </div>
      </section>

      {/* Real-Time Tracking Event Log */}
      {trackingEvents.length > 0 && (
        <section className="bg-white border border-[#EADCCB] rounded-2xl p-5 space-y-3">
          <h3 className="font-display text-base font-semibold text-[#513729] inline-flex items-center gap-2">
            <History className="w-4 h-4 text-[#C58B55]" />
            Tracking Activity History
          </h3>
          <div className="divide-y divide-[#EADCCB]/80">
            {trackingEvents.map((ev, idx) => (
              <div key={`${ev.timestamp}_${idx}`} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-semibold text-[#513729]">{ev.status}</span>
                  <span className="text-[#513729]/75 ml-2">{ev.note}</span>
                </div>
                <span className="font-mono-num text-[11px] text-[#513729]/60">
                  {formatDateTime(ev.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
