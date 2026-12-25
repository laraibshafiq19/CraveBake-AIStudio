import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bike,
  CheckCircle2,
  Clock,
  KeyRound,
  LocateFixed,
  MapPin,
  Navigation,
  Package,
  Phone,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBakeryData } from '../context/BakeryDataContext';
import { BakeryOrder } from '../types/bakery';
import { formatDateTime, formatPKRDecimal, formatReadableError, toDateObject } from '../utils/formatters';
import { sanitizeCustomization } from '../utils/itemCustomization';
import { ItemCustomizationSummary } from '../components/ItemCustomizationSummary';
import { calculateOrderEta } from '../utils/orderEta';
import { getCanonicalStatusLabel, isOrderActiveQueue } from '../utils/orderTracking';

export const RiderDeliveriesPage: React.FC = () => {
  const { profile, isRider, updateRiderAvailability } = useAuth();
  const {
    orders,
    riders,
    mapsConfigured,
    startOrderDelivery,
    updateOrderRiderLocation,
    verifyDeliveryOtpAndComplete,
  } = useBakeryData();

  const [availabilityBusy, setAvailabilityBusy] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [orderErrors, setOrderErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [gpsOrderId, setGpsOrderId] = useState<string | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const isAvailable = profile?.riderAvailable !== false;

  const stopGpsWatch = () => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setGpsOrderId(null);
  };

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const scopedOrders = useMemo(() => {
    const base = isRider && profile?.uid
      ? orders.filter((o) => o.assignedRiderId === profile.uid)
      : orders.filter((o) => Boolean(o.assignedRiderId));
    return [...base].sort(
      (a, b) => toDateObject(b.updatedAt || b.createdAt).getTime() - toDateObject(a.updatedAt || a.createdAt).getTime()
    );
  }, [orders, isRider, profile?.uid]);

  const assignedPickups = useMemo(
    () => scopedOrders.filter((o) => getCanonicalStatusLabel(o.status) === 'Rider Assigned'),
    [scopedOrders]
  );

  const enRouteDeliveries = useMemo(
    () => scopedOrders.filter((o) => getCanonicalStatusLabel(o.status) === 'Out for Delivery'),
    [scopedOrders]
  );

  const completedDeliveries = useMemo(
    () => scopedOrders.filter((o) => getCanonicalStatusLabel(o.status) === 'Delivered'),
    [scopedOrders]
  );

  const activeQueueCount = useMemo(
    () => orders.filter((o) => isOrderActiveQueue(o.status)).length,
    [orders]
  );

  const handleToggleAvailability = async () => {
    if (availabilityBusy) return;
    setAvailabilityBusy(true);
    setNotice(null);
    try {
      await updateRiderAvailability(!isAvailable);
      setNotice(
        !isAvailable
          ? 'You are now marked Available for automatic delivery dispatch.'
          : 'You are now marked Busy / Off Duty and paused from new auto-assignments.'
      );
    } catch (err) {
      setGpsError(formatReadableError(err, 'Unable to update rider availability.'));
    } finally {
      setAvailabilityBusy(false);
    }
  };

  const handleStartDelivery = async (ord: BakeryOrder) => {
    setBusyOrderId(ord.id);
    setNotice(null);
    setOrderErrors((prev) => {
      const next = { ...prev };
      delete next[ord.id];
      return next;
    });
    try {
      await startOrderDelivery(ord.id);
      setNotice(`Order ${ord.orderCode} is now Out for Delivery.`);
    } catch (err) {
      setOrderErrors((prev) => ({
        ...prev,
        [ord.id]: formatReadableError(err, 'Could not start delivery.'),
      }));
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleToggleGps = (ord: BakeryOrder) => {
    setGpsError(null);
    if (gpsOrderId === ord.id) {
      stopGpsWatch();
      setNotice(`Stopped GPS sharing for Order ${ord.orderCode}.`);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError(
        'Browser geolocation is not supported on this device. Delivery tracking continues via status updates and OTP.'
      );
      return;
    }

    stopGpsWatch();
    setGpsOrderId(ord.id);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setGpsError(null);
        void updateOrderRiderLocation(ord.id, {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracy: Math.round(pos.coords.accuracy),
          updatedAt: new Date().toISOString(),
        });
      },
      (geoErr) => {
        stopGpsWatch();
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setGpsError(
            'Location permission denied in your browser. Enable location access to share live rider coordinates.'
          );
        } else {
          setGpsError(
            geoErr.message || 'Unable to acquire device GPS signal right now.'
          );
        }
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    );
  };

  const handleVerifyOtp = async (e: React.FormEvent, ord: BakeryOrder) => {
    e.preventDefault();
    const code = (otpInputs[ord.id] || '').trim();
    setBusyOrderId(ord.id);
    setNotice(null);
    setOrderErrors((prev) => {
      const next = { ...prev };
      delete next[ord.id];
      return next;
    });
    try {
      await verifyDeliveryOtpAndComplete(ord.id, code);
      if (gpsOrderId === ord.id) {
        stopGpsWatch();
      }
      setOtpInputs((prev) => {
        const next = { ...prev };
        delete next[ord.id];
        return next;
      });
      setNotice(`Delivery OTP verified! Order ${ord.orderCode} completed.`);
    } catch (err) {
      setOrderErrors((prev) => ({
        ...prev,
        [ord.id]: formatReadableError(
          err,
          'Invalid delivery OTP. Please confirm the 4-digit code with the customer.'
        ),
      }));
    } finally {
      setBusyOrderId(null);
    }
  };

  const renderOrderSummary = (ord: BakeryOrder) => {
    const items = Array.isArray(ord.items) ? ord.items : [];
    const eta = calculateOrderEta({
      order: ord,
      activeBakeryQueueCount: activeQueueCount,
      availableRiderCount: riders.filter((r) => r.active && r.available).length,
      mapsConfigured,
    });

    return (
      <>
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EADCCB]/80 pb-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono-num text-sm font-bold text-[#513729]">
                {ord.orderCode}
              </span>
              {!isRider && ord.assignedRiderName && (
                <span className="px-2 py-0.5 rounded-full bg-[#513729]/10 text-[#513729] text-[10px] font-semibold">
                  Rider: {ord.assignedRiderName}
                </span>
              )}
            </div>
            <p className="text-xs font-semibold text-[#513729] mt-1">{ord.customerName}</p>
            {ord.customerPhone && (
              <a
                href={`tel:${ord.customerPhone}`}
                className="inline-flex items-center gap-1 text-xs font-mono-num text-[#C58B55] hover:underline mt-0.5"
              >
                <Phone className="w-3 h-3" />
                {ord.customerPhone}
              </a>
            )}
          </div>

          <div className="text-right">
            <span className="font-mono-num text-sm font-bold text-[#513729] block">
              {formatPKRDecimal(ord.totalAmount)}
            </span>
            <span className="text-[11px] text-[#513729]/65">
              {ord.paymentStatus}
              {ord.paymentMethod ? ` · ${ord.paymentMethod}` : ''}
            </span>
          </div>
        </div>

        <div className="bg-[#FFF8EF] border border-[#EADCCB]/80 rounded-xl p-3 space-y-2 text-xs">
          <div className="flex items-start gap-2 text-[#513729]">
            <MapPin className="w-4 h-4 text-[#C58B55] shrink-0 mt-0.5" />
            <span>{ord.deliveryAddress || 'Address not provided'}</span>
          </div>
          <div className="pt-2 border-t border-[#EADCCB]/70 space-y-1.5">
            {items.map((item, idx) => {
              const cleanCustom = sanitizeCustomization(item.customization);
              return (
                <div key={`${ord.id}_r_${idx}`}>
                  <p className="text-[#513729]/85">
                    <span className="font-mono-num font-semibold text-[#C58B55] mr-1.5">
                      {item.quantity}×
                    </span>
                    {item.name}
                  </p>
                  <ItemCustomizationSummary
                    customization={cleanCustom}
                    unitPrice={item.unitPrice}
                    baseUnitPrice={item.baseUnitPrice}
                    variant="customer"
                  />
                </div>
              );
            })}
          </div>
          {ord.specialInstructions && (
            <p className="pt-1.5 border-t border-[#EADCCB]/70 text-[11px] text-[#9A5F2C]">
              Note: {ord.specialInstructions}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#513729]/70">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-[#C58B55]" />
            ETA: {eta.arrivalRangeLabel}
          </span>
          {ord.riderLocation && (
            <span className="inline-flex items-center gap-1 font-mono-num text-[#16A34A]">
              <LocateFixed className="w-3.5 h-3.5" />
              {ord.riderLocation.lat}, {ord.riderLocation.lng}
            </span>
          )}
        </div>
      </>
    );
  };

  return (
    <div className="space-y-6">
      {/* Rider Availability & Summary Header */}
      <section className="bg-white border border-[#EADCCB] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#513729] text-[#FFF8EF] flex items-center justify-center shrink-0">
            <Bike className="w-5 h-5 text-[#C58B55]" />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold text-[#513729]">
              {isRider ? 'My Delivery Console' : 'Rider Deliveries Monitor'}
            </h2>
            <p className="text-xs text-[#513729]/65">
              {assignedPickups.length} awaiting pickup · {enRouteDeliveries.length} out for delivery ·{' '}
              {completedDeliveries.length} completed
            </p>
          </div>
        </div>

        {isRider && (
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 ${
                isAvailable
                  ? 'bg-[#16A34A]/15 text-[#16A34A]'
                  : 'bg-[#D97706]/15 text-[#D97706]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isAvailable ? 'bg-[#16A34A]' : 'bg-[#D97706]'
                }`}
              />
              {isAvailable ? 'Available for Dispatch' : 'Busy / Off Duty'}
            </span>

            <button
              type="button"
              disabled={availabilityBusy}
              onClick={handleToggleAvailability}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                isAvailable
                  ? 'bg-[#FFF8EF] border border-[#EADCCB] text-[#513729] hover:border-[#C58B55]'
                  : 'bg-[#16A34A] text-white hover:bg-[#15803d]'
              }`}
            >
              {availabilityBusy
                ? 'Updating...'
                : isAvailable
                  ? 'Switch to Busy / Off Duty'
                  : 'Go Available for Dispatch'}
            </button>
          </div>
        )}
      </section>

      {notice && (
        <div
          role="status"
          className="bg-[#16A34A]/10 border border-[#16A34A]/25 rounded-2xl px-4 py-3 text-xs font-medium text-[#16A34A] flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {gpsError && (
        <div
          role="alert"
          className="bg-[#D97706]/10 border border-[#D97706]/30 rounded-2xl px-4 py-3 text-xs text-[#92400E] flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
          <span>{gpsError}</span>
        </div>
      )}

      {/* Section 1: Out for Delivery (Active En-Route + OTP Completion) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-[#513729] inline-flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#C58B55]" />
            Out for Delivery ({enRouteDeliveries.length})
          </h3>
          {!mapsConfigured && (
            <span className="text-[11px] text-[#513729]/60">
              Maps routing not configured — live browser GPS coordinates still update ETA when shared
            </span>
          )}
        </div>

        {enRouteDeliveries.length === 0 ? (
          <div className="bg-white border border-[#EADCCB] rounded-2xl p-6 text-center text-xs text-[#513729]/65">
            No deliveries are currently en route.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {enRouteDeliveries.map((ord) => {
              const isBusy = busyOrderId === ord.id;
              const isSharingGps = gpsOrderId === ord.id;
              const errMsg = orderErrors[ord.id];
              return (
                <article
                  key={ord.id}
                  className="bg-white border-2 border-[#C58B55]/50 rounded-2xl p-5 space-y-4 shadow-xs"
                >
                  {renderOrderSummary(ord)}

                  {errMsg && (
                    <div className="p-2.5 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#DC2626]">
                      {errMsg}
                    </div>
                  )}

                  {/* Real Browser GPS Sharing */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EADCCB]">
                    <button
                      type="button"
                      onClick={() => handleToggleGps(ord)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        isSharingGps
                          ? 'bg-[#16A34A]/15 border border-[#16A34A]/30 text-[#16A34A]'
                          : 'bg-[#FFF8EF] border border-[#EADCCB] text-[#513729] hover:border-[#C58B55]'
                      }`}
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      {isSharingGps ? 'Sharing Live GPS (Stop)' : 'Share Live GPS'}
                    </button>
                    <span className="text-[11px] text-[#513729]/60">
                      {ord.riderLocation
                        ? `Last GPS: ${formatDateTime(ord.riderLocation.updatedAt)}`
                        : 'GPS not shared yet'}
                    </span>
                  </div>

                  {/* Delivery OTP Verification Form */}
                  <form
                    onSubmit={(e) => handleVerifyOtp(e, ord)}
                    className="p-3.5 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] space-y-2.5"
                  >
                    <label
                      htmlFor={`otp-${ord.id}`}
                      className="text-xs font-semibold text-[#513729] inline-flex items-center gap-1.5"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[#C58B55]" />
                      Customer Delivery OTP Verification
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id={`otp-${ord.id}`}
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={otpInputs[ord.id] || ''}
                        onChange={(e) =>
                          setOtpInputs((prev) => ({
                            ...prev,
                            [ord.id]: e.target.value.replace(/\D/g, ''),
                          }))
                        }
                        placeholder="Enter 4-digit OTP"
                        className="flex-1 px-3 py-2 rounded-xl border border-[#EADCCB] bg-white font-mono-num text-sm text-[#513729] tracking-widest focus:outline-none focus:border-[#C58B55]"
                      />
                      <button
                        type="submit"
                        disabled={isBusy}
                        className="px-4 py-2 rounded-xl bg-[#16A34A] text-white text-xs font-semibold hover:bg-[#15803d] disabled:opacity-60 transition-colors cursor-pointer shrink-0"
                      >
                        {isBusy ? 'Verifying...' : 'Verify OTP & Mark Delivered'}
                      </button>
                    </div>
                  </form>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: Assigned Pickups Ready at Bakery */}
      <section className="space-y-3">
        <h3 className="font-display text-base font-semibold text-[#513729] inline-flex items-center gap-2">
          <Package className="w-4 h-4 text-[#C58B55]" />
          Assigned Pickups Ready at Bakery ({assignedPickups.length})
        </h3>

        {assignedPickups.length === 0 ? (
          <div className="bg-white border border-[#EADCCB] rounded-2xl p-6 text-center text-xs text-[#513729]/65">
            No orders currently waiting for rider pickup.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {assignedPickups.map((ord) => {
              const isBusy = busyOrderId === ord.id;
              const errMsg = orderErrors[ord.id];
              return (
                <article
                  key={ord.id}
                  className="bg-white border border-[#EADCCB] rounded-2xl p-5 space-y-4 shadow-xs"
                >
                  {renderOrderSummary(ord)}

                  {errMsg && (
                    <div className="p-2.5 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#DC2626]">
                      {errMsg}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleStartDelivery(ord)}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#513729] text-white text-xs font-semibold hover:bg-[#3f2a1f] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Bike className="w-4 h-4 text-[#C58B55]" />
                    {isBusy ? 'Starting Delivery...' : 'Start Delivery (Picked Up from Bakery)'}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: Completed Deliveries */}
      <section className="space-y-3">
        <h3 className="font-display text-base font-semibold text-[#513729] inline-flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
          Completed Deliveries ({completedDeliveries.length})
        </h3>

        {completedDeliveries.length === 0 ? (
          <div className="bg-white border border-[#EADCCB] rounded-2xl p-6 text-center text-xs text-[#513729]/65">
            Completed OTP-verified deliveries will appear here.
          </div>
        ) : (
          <div className="bg-white border border-[#EADCCB] rounded-2xl divide-y divide-[#EADCCB]">
            {completedDeliveries.map((ord) => (
              <div key={ord.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-[#513729]">
                    <span className="font-mono-num mr-2">{ord.orderCode}</span>
                    {ord.customerName}
                  </p>
                  <p className="text-[#513729]/65 mt-0.5">{ord.deliveryAddress}</p>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#16A34A]/15 text-[#16A34A] text-[11px] font-semibold">
                    <CheckCircle2 className="w-3 h-3" />
                    Delivered · OTP Verified
                  </span>
                  <p className="font-mono-num text-[11px] text-[#513729]/60 mt-1">
                    {formatDateTime(ord.deliveredAt || ord.updatedAt)} · {formatPKRDecimal(ord.totalAmount)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
