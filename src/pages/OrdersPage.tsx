import React, { useMemo, useState } from 'react';
import {
  Cake,
  CheckCircle2,
  ChefHat,
  Clock,
  MapPin,
  PackageCheck,
  Plus,
  RefreshCw,
  ShieldCheck,
  Tag,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import { useBakeryData } from '../context/BakeryDataContext';
import { useAuth } from '../context/AuthContext';
import { uploadImageToFirebaseStorage } from '../lib/firebase';
import { BakeryOrder, OrderPaymentStatus, OrderStatus } from '../types/bakery';
import {
  formatDateTime,
  formatPKRDecimal,
  formatReadableError,
  toDateObject,
  toISODate,
} from '../utils/formatters';
import { BakeryImage } from '../components/BakeryImage';
import { ItemCustomizationSummary } from '../components/ItemCustomizationSummary';
import { calculateOrderEta } from '../utils/orderEta';
import { formatCustomizationTags, sanitizeCustomization } from '../utils/itemCustomization';
import { calculateOrderPricing, formatDiscountLabel, ORDER_DISCOUNT_THRESHOLD_PKR } from '../utils/orderPricing';
import {
  getCanonicalStatusLabel,
  getOrderStageIndex,
  isCounterPickupAddress,
  isOrderActiveQueue,
  ORDER_STATUS_FILTER_OPTIONS,
} from '../utils/orderTracking';

const STATUS_TABS: Array<'All' | OrderStatus> = [
  'All',
  'Order Placed',
  'Order Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Rider Assigned',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

export const OrdersPage: React.FC = () => {
  const {
    orders,
    products,
    riders,
    mapsConfigured,
    saveOrder,
    confirmOrder,
    startOrderPreparation,
    markOrderReady,
    updateOrderStatus,
    markOrderPaid,
    retryRiderAssignment,
    deleteOrder,
  } = useBakeryData();
  const { isPreviewMode, isAdmin } = useAuth();
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [statusTab, setStatusTab] = useState<'All' | OrderStatus>('All');
  const [selectedOrder, setSelectedOrder] = useState<BakeryOrder | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Order Form State
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(toISODate(new Date(Date.now() + 86400000)));
  const [isCounterPickup, setIsCounterPickup] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [isCustomCake, setIsCustomCake] = useState(true);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [totalAmount, setTotalAmount] = useState('5500');
  const [advancePaid, setAdvancePaid] = useState('2000');
  const [specialInstructions, setSpecialInstructions] = useState('');

  // Custom Cake Fields
  const [cakeSize, setCakeSize] = useState('3 lb (2-Tier)');
  const [cakeFlavor, setCakeFlavor] = useState('Belgian Chocolate Truffle');
  const [cakeCreamType, setCakeCreamType] = useState('Swiss Meringue Buttercream');
  const [cakeDesign, setCakeDesign] = useState('Cream buttercream with floral piping');
  const [cakeToppingsText, setCakeToppingsText] = useState('');
  const [cakeMessage, setCakeMessage] = useState('');
  const [referenceImageUrl, setReferenceImageUrl] = useState('');

  const filtered = useMemo(() => {
    return [...orders]
      .sort((a, b) => toDateObject(b.createdAt).getTime() - toDateObject(a.createdAt).getTime())
      .filter((o) => {
        if (statusTab === 'All') return true;
        return getCanonicalStatusLabel(o.status) === statusTab;
      });
  }, [orders, statusTab]);

  const modalRawSubtotal = Math.max(0, Number(totalAmount) || 0);
  const modalPricing = calculateOrderPricing(modalRawSubtotal, 0);

  const openNewOrderModal = (customCakeMode: boolean) => {
    setModalError(null);
    setCustomerName('');
    setCustomerPhone('');
    setDeliveryDate(toISODate(new Date(Date.now() + 86400000)));
    setIsCounterPickup(false);
    setDeliveryAddress('');
    setIsCustomCake(customCakeMode);
    setSelectedProductId(products[0]?.id || '');
    setQuantity('1');
    setTotalAmount(customCakeMode ? '6500' : String(products[0]?.sellingPrice || 1500));
    setAdvancePaid('0');
    setSpecialInstructions('');
    setCakeSize('3 lb (2-Tier)');
    setCakeFlavor('Belgian Chocolate Truffle');
    setCakeCreamType('Swiss Meringue Buttercream');
    setCakeDesign('');
    setCakeToppingsText('');
    setCakeMessage('');
    setReferenceImageUrl('');
    setModalOpen(true);
  };

  const handleRefImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setModalError(null);
    if (isPreviewMode) {
      const reader = new FileReader();
      reader.onload = () => setReferenceImageUrl(String(reader.result || '').slice(0, 999));
      reader.readAsDataURL(file);
      return;
    }
    setUploading(true);
    try {
      const url = await uploadImageToFirebaseStorage(file, 'custom-cakes');
      setReferenceImageUrl(url);
    } catch (err) {
      setModalError(formatReadableError(err, 'Failed to upload reference image.'));
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    const cleanName = customerName.trim();
    const cleanPhone = customerPhone.trim();
    const cleanAddress = isCounterPickup ? 'Counter Pickup' : deliveryAddress.trim();

    if (cleanName.length < 1) {
      setModalError('Please enter customer name.');
      return;
    }
    if (cleanPhone.length < 5) {
      setModalError('Please enter a valid customer phone number (at least 5 characters).');
      return;
    }
    if (!isCounterPickup && cleanAddress.length < 4) {
      setModalError('Please enter a delivery address or select Counter Pickup.');
      return;
    }

    setSaving(true);
    try {
      const qty = Math.max(1, Number(quantity) || 1);
      const rawSubtotal = Math.max(0, Number(totalAmount) || 0);
      const pricing = calculateOrderPricing(rawSubtotal, 0);
      const finalTotal = pricing.grandTotal;
      const adv = Math.max(0, Number(advancePaid) || 0);
      const paymentStatus: OrderPaymentStatus = adv >= finalTotal && finalTotal > 0 ? 'Paid' : adv > 0 ? 'Partial' : 'Unpaid';
      const prod = products.find((p) => p.id === selectedProductId);
      const uniqueSuffix = Date.now().toString(36).toUpperCase().slice(-4);

      const parsedToppings = cakeToppingsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10);

      await saveOrder({
        orderCode: `ORD-${new Date().getFullYear()}-${uniqueSuffix}`,
        customerName: cleanName,
        customerPhone: cleanPhone,
        deliveryAddress: cleanAddress,
        isCounterPickup,
        items: isCustomCake
          ? [
              {
                name: `Custom Cake (${cakeSize} · ${cakeFlavor})`,
                quantity: 1,
                unitPrice: rawSubtotal,
                customization: {
                  categoryType: 'cake',
                  portionSize: cakeSize,
                  flavorOrFilling: cakeFlavor,
                  creamType: cakeCreamType,
                  cakeDesign,
                  ...(parsedToppings.length > 0 ? { toppings: parsedToppings } : {}),
                  ...(cakeMessage.trim() ? { customMessage: cakeMessage.trim() } : {}),
                  ...(specialInstructions.trim() ? { specialNote: specialInstructions.trim() } : {}),
                },
              },
            ]
          : [{ productId: prod?.id, name: prod?.name || 'Bakery Order', quantity: qty, unitPrice: rawSubtotal / qty }],
        subtotal: pricing.subtotal,
        discountRate: pricing.discountRate,
        discountAmount: pricing.discountAmount,
        totalAmount: finalTotal,
        advancePaid: adv,
        orderDate: toISODate(),
        deliveryDate,
        status: 'Order Placed',
        paymentStatus,
        specialInstructions,
        isCustomCake,
        ...(isCustomCake
          ? {
              customCake: {
                size: cakeSize,
                flavor: cakeFlavor,
                ...(cakeCreamType.trim() ? { creamType: cakeCreamType.trim() } : {}),
                design: cakeDesign,
                ...(parsedToppings.length > 0 ? { toppings: parsedToppings } : {}),
                message: cakeMessage,
                referenceImageUrl,
              },
            }
          : {}),
      });
      setModalOpen(false);
    } catch (err) {
      setModalError(formatReadableError(err, 'Unable to create order. Please verify the entered details.'));
    } finally {
      setSaving(false);
    }
  };

  const activeQueueCount = useMemo(
    () => orders.filter((o) => isOrderActiveQueue(o.status)).length,
    [orders]
  );
  const availableRiderCount = useMemo(
    () => riders.filter((r) => r.active && r.available).length,
    [riders]
  );

  const statusBadgeStyle = (ord: BakeryOrder) => {
    const canonical = getCanonicalStatusLabel(ord.status);
    if (canonical === 'Cancelled') return 'bg-[#DC2626]/10 text-[#DC2626] border-[#DC2626]/25';
    if (canonical === 'Delivered') return 'bg-[#16A34A]/10 text-[#16A34A] border-[#16A34A]/25';
    if (canonical === 'Ready for Pickup' && ord.awaitingRider && !ord.isCounterPickup) {
      return 'bg-[#D97706]/15 text-[#B45309] border-[#D97706]/30';
    }
    const idx = getOrderStageIndex(ord.status);
    if (idx >= 3) return 'bg-[#16A34A]/10 text-[#16A34A] border-[#16A34A]/25';
    if (idx >= 1) return 'bg-[#C58B55]/15 text-[#8A5A2B] border-[#C58B55]/30';
    return 'bg-[#FFF8EF] text-[#513729] border-[#EADCCB]';
  };

  const canEditOrderStatus = (ord: BakeryOrder) => {
    if (isAdmin || isPreviewMode) return true;
    const canonical = getCanonicalStatusLabel(ord.status);
    return canonical !== 'Delivered' && canonical !== 'Cancelled';
  };

  const isStatusOptionDisabled = (optionStatus: OrderStatus) => {
    if (isAdmin || isPreviewMode) return false;
    return optionStatus === 'Out for Delivery' || optionStatus === 'Delivered';
  };

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setStatusError(null);
    setUpdatingStatusId(orderId);
    try {
      await updateOrderStatus(orderId, nextStatus);
    } catch (err) {
      setStatusError(
        formatReadableError(err, 'Failed to update order status. Please try again.')
      );
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleQuickStageAction = async (
    orderId: string,
    fn: (id: string) => Promise<void>,
    fallbackMessage: string
  ) => {
    setStatusError(null);
    setUpdatingStatusId(orderId);
    try {
      await fn(orderId);
    } catch (err) {
      setStatusError(formatReadableError(err, fallbackMessage));
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    setStatusError(null);
    try {
      await deleteOrder(orderId);
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(null);
      }
    } catch (err) {
      setStatusError(formatReadableError(err, 'Unable to delete this order.'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#EADCCB] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusTab(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                statusTab === tab
                  ? 'bg-[#513729] text-white'
                  : 'bg-[#FFF8EF] text-[#513729]/80 border border-[#EADCCB] hover:bg-[#EADCCB]/40'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openNewOrderModal(false)}
            className="px-3.5 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF] text-[#513729] text-xs font-medium hover:bg-[#EADCCB]/40 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Standard Order
          </button>
          <button
            type="button"
            onClick={() => openNewOrderModal(true)}
            className="px-3.5 py-2 rounded-xl bg-[#C58B55] text-white text-xs font-medium hover:bg-[#b07946] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Cake className="w-3.5 h-3.5" />
            Custom Cake Order
          </button>
        </div>
      </div>

      {statusError && (
        <div className="bg-[#DC2626]/10 border border-[#DC2626]/25 text-[#DC2626] rounded-xl px-4 py-2.5 text-xs flex items-center justify-between gap-3">
          <span>{statusError}</span>
          <button
            type="button"
            onClick={() => setStatusError(null)}
            className="text-[#DC2626] hover:opacity-75 cursor-pointer"
            aria-label="Dismiss status error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="bg-white border border-[#EADCCB] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#EADCCB] bg-[#FFF8EF]/60 text-xs text-[#513729]/70">
                <th className="py-3 px-4 font-medium">Order ID</th>
                <th className="py-3 px-4 font-medium">Customer</th>
                <th className="py-3 px-4 font-medium">Items</th>
                <th className="py-3 px-4 font-medium">Delivery Date</th>
                <th className="py-3 px-4 font-medium">Payment</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Total (PKR)</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EADCCB]/70 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#513729]/60">
                    No orders in this status queue.
                  </td>
                </tr>
              ) : (
                filtered.map((ord) => {
                  const ordItems = Array.isArray(ord.items) ? ord.items : [];
                  const hasCustomizedItems = ordItems.some((i) =>
                    Boolean(sanitizeCustomization(i.customization))
                  );
                  const allRequestedChanges = ordItems.flatMap(
                    (i) => sanitizeCustomization(i.customization)?.requestedChanges || []
                  );
                  const previewCustomTags = [
                    ...allRequestedChanges.map((change) => `Added: ${change}`),
                    ...ordItems.flatMap((i) => formatCustomizationTags(i.customization)),
                  ].slice(0, 3);
                  return (
                    <tr key={ord.id} className="hover:bg-[#FFF8EF]/50">
                      <td className="py-3 px-4 font-mono-num font-semibold text-[#513729]">
                        {ord.orderCode}
                        {ord.isCustomCake ? (
                          <span className="block text-[10px] text-[#C58B55] font-sans font-medium">
                            Custom Cake
                          </span>
                        ) : hasCustomizedItems ? (
                          <span className="block text-[10px] text-[#9A5F2C] font-sans font-medium">
                            Customized
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#513729]">{ord.customerName}</p>
                        <p className="text-[11px] text-[#513729]/65 font-mono-num">{ord.customerPhone}</p>
                      </td>
                      <td className="py-3 px-4 text-[#513729]/80 max-w-xs">
                        <p className="truncate">
                          {ordItems.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                        </p>
                        {previewCustomTags.length > 0 && (
                          <p className="text-[10px] text-[#9A5F2C] font-medium truncate mt-0.5">
                            {previewCustomTags.join(' · ')}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono-num text-[#513729]/80">{ord.deliveryDate}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-medium ${
                            ord.paymentStatus === 'Paid'
                              ? 'text-[#16A34A]'
                              : ord.paymentStatus === 'Partial'
                                ? 'text-[#D97706]'
                                : 'text-[#DC2626]'
                          }`}
                        >
                          {ord.paymentStatus}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          <select
                            aria-label={`Change status for order ${ord.orderCode}`}
                            value={getCanonicalStatusLabel(ord.status)}
                            disabled={updatingStatusId === ord.id || !canEditOrderStatus(ord)}
                            onChange={(e) => handleStatusChange(ord.id, e.target.value as OrderStatus)}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#C58B55]/40 disabled:opacity-60 disabled:cursor-not-allowed ${statusBadgeStyle(ord)}`}
                          >
                            {ORDER_STATUS_FILTER_OPTIONS.map((statusOption) => (
                              <option
                                key={statusOption}
                                value={statusOption}
                                disabled={isStatusOptionDisabled(statusOption)}
                                className="bg-white text-[#513729]"
                              >
                                {statusOption}
                              </option>
                            ))}
                          </select>
                          {updatingStatusId === ord.id && (
                            <span className="block text-[10px] text-[#513729]/65">Updating...</span>
                          )}
                          {getCanonicalStatusLabel(ord.status) === 'Ready for Pickup' &&
                            ord.awaitingRider &&
                            !ord.isCounterPickup &&
                            !isCounterPickupAddress(ord.deliveryAddress) && (
                              <span className="block text-[10px] font-semibold text-[#B45309]">
                                Waiting for Rider
                              </span>
                            )}
                          {ord.assignedRiderName && (
                            <span className="block text-[10px] text-[#513729]/70 truncate max-w-[140px]">
                              Rider: {ord.assignedRiderName}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#513729]">
                        {formatPKRDecimal(ord.totalAmount)}
                        {(ord.discountAmount || 0) > 0 && (
                          <span className="block text-[10px] font-normal text-[#16A34A]">
                            -{ord.discountRate || 5}% off
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setStatusError(null);
                            setSelectedOrder(ord);
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-[#EADCCB] text-[#513729] hover:bg-[#FFF8EF] cursor-pointer"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteOrder(ord.id)}
                          className="p-1.5 rounded-lg border border-[#DC2626]/30 text-[#DC2626] hover:bg-[#DC2626]/5 cursor-pointer"
                          aria-label="Delete order"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Details Drawer */}
      {selectedOrder && (() => {
        const liveOrder = orders.find((o) => o.id === selectedOrder.id) || selectedOrder;
        const canonicalStatus = getCanonicalStatusLabel(liveOrder.status);
        const liveItems = Array.isArray(liveOrder.items) ? liveOrder.items : [];
        const liveEta = calculateOrderEta({
          order: liveOrder,
          activeBakeryQueueCount: activeQueueCount,
          availableRiderCount,
          mapsConfigured,
        });
        const counterPickup = Boolean(
          liveOrder.isCounterPickup || isCounterPickupAddress(liveOrder.deliveryAddress)
        );
        const waitingForRider =
          canonicalStatus === 'Ready for Pickup' &&
          Boolean(liveOrder.awaitingRider) &&
          !counterPickup;

        return (
          <div className="fixed inset-0 z-50 bg-[#513729]/50 flex items-center justify-center p-4">
            <div className="bg-white border border-[#EADCCB] rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#EADCCB]">
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#513729]">{liveOrder.orderCode}</h3>
                  <p className="text-xs text-[#513729]/65">
                    Ordered {liveOrder.orderDate} · Delivery {liveOrder.deliveryDate}
                  </p>
                </div>
                <button type="button" onClick={() => setSelectedOrder(null)} className="p-1 text-[#513729]/60 cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {statusError && (
                <div className="bg-[#DC2626]/10 border border-[#DC2626]/25 text-[#DC2626] rounded-xl px-3.5 py-2.5 text-xs flex items-center justify-between gap-2">
                  <span>{statusError}</span>
                  <button
                    type="button"
                    onClick={() => setStatusError(null)}
                    className="text-[#DC2626] hover:opacity-75 cursor-pointer"
                    aria-label="Dismiss status error"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="p-3 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-1">
                    <span className="text-[11px] text-[#513729]/65 block">Order Status</span>
                    <select
                      aria-label={`Update status for order ${liveOrder.orderCode}`}
                      value={canonicalStatus}
                      disabled={updatingStatusId === liveOrder.id || !canEditOrderStatus(liveOrder)}
                      onChange={(e) => handleStatusChange(liveOrder.id, e.target.value as OrderStatus)}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#C58B55]/40 disabled:opacity-60 disabled:cursor-not-allowed ${statusBadgeStyle(liveOrder)}`}
                    >
                      {ORDER_STATUS_FILTER_OPTIONS.map((statusOption) => (
                        <option
                          key={statusOption}
                          value={statusOption}
                          disabled={isStatusOptionDisabled(statusOption)}
                          className="bg-white text-[#513729]"
                        >
                          {statusOption}
                        </option>
                      ))}
                    </select>
                    {waitingForRider && (
                      <span className="block text-[11px] font-semibold text-[#B45309] mt-1">
                        Waiting for Rider — no rider currently free
                      </span>
                    )}
                  </div>

                  {/* Quick One-Click Confirmation / Preparation / Ready Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    {canonicalStatus === 'Order Placed' && (
                      <button
                        type="button"
                        disabled={updatingStatusId === liveOrder.id}
                        onClick={() =>
                          handleQuickStageAction(
                            liveOrder.id,
                            confirmOrder,
                            'Failed to confirm order.'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-medium hover:bg-[#1d4ed8] disabled:opacity-60 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Confirm Order
                      </button>
                    )}
                    {canonicalStatus === 'Order Confirmed' && (
                      <button
                        type="button"
                        disabled={updatingStatusId === liveOrder.id}
                        onClick={() =>
                          handleQuickStageAction(
                            liveOrder.id,
                            startOrderPreparation,
                            'Failed to start order preparation.'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C58B55] text-white text-xs font-medium hover:bg-[#b07946] disabled:opacity-60 cursor-pointer"
                      >
                        <ChefHat className="w-3.5 h-3.5" />
                        Start Preparing
                      </button>
                    )}
                    {canonicalStatus === 'Preparing' && (
                      <button
                        type="button"
                        disabled={updatingStatusId === liveOrder.id}
                        onClick={() =>
                          handleQuickStageAction(
                            liveOrder.id,
                            markOrderReady,
                            'Failed to mark prepared order ready.'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#16A34A] text-white text-xs font-medium hover:bg-[#15803d] disabled:opacity-60 cursor-pointer"
                      >
                        <PackageCheck className="w-3.5 h-3.5" />
                        {counterPickup ? 'Mark Prepared & Ready' : 'Mark Prepared & Assign Rider'}
                      </button>
                    )}
                    {waitingForRider && (
                      <button
                        type="button"
                        disabled={retryingId === liveOrder.id}
                        onClick={async () => {
                          setStatusError(null);
                          setRetryingId(liveOrder.id);
                          try {
                            const assigned = await retryRiderAssignment(liveOrder.id);
                            if (!assigned) {
                              setStatusError('No delivery riders are currently available. Order remains queued for dispatch.');
                            }
                          } catch (err) {
                            setStatusError(
                              formatReadableError(err, 'Unable to assign rider right now.')
                            );
                          } finally {
                            setRetryingId(null);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C58B55] text-white text-xs font-medium hover:bg-[#b07946] disabled:opacity-60 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        {retryingId === liveOrder.id ? 'Checking...' : 'Retry Auto-Assign'}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[#513729]/60 block">Customer</span>
                  <span className="font-semibold text-[#513729]">{liveOrder.customerName}</span>
                </div>
                <div>
                  <span className="text-[#513729]/60 block">Phone</span>
                  <span className="font-mono-num text-[#513729]">{liveOrder.customerPhone}</span>
                </div>
                <div>
                  <span className="text-[#513729]/60 block">Total Amount</span>
                  <span className="font-mono-num font-semibold text-[#513729]">
                    {formatPKRDecimal(liveOrder.totalAmount)}
                  </span>
                  {(liveOrder.discountAmount || 0) > 0 && (
                    <span className="block text-[11px] text-[#16A34A] font-medium">
                      {formatDiscountLabel(liveOrder.discountRate)} (-{formatPKRDecimal(liveOrder.discountAmount || 0)})
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-[#513729]/60 block">Advance Paid</span>
                  <span className="font-mono-num font-semibold text-[#16A34A]">{formatPKRDecimal(liveOrder.advancePaid)}</span>
                </div>
              </div>

              {/* Ordered Items & Customizations */}
              <div className="p-3.5 rounded-xl bg-[#FFF8EF]/60 border border-[#EADCCB] space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-[#513729]">Ordered Items &amp; Customer Customizations ({liveItems.length})</p>
                  {liveItems.some((i) => Boolean(sanitizeCustomization(i.customization))) && (
                    <span className="px-2 py-0.5 rounded-md bg-[#C58B55]/15 text-[#9A5F2C] text-[10px] font-semibold">
                      Customized
                    </span>
                  )}
                </div>
                <div className="divide-y divide-[#EADCCB]/70">
                  {liveItems.map((item, idx) => {
                    const cleanCustom = sanitizeCustomization(item.customization);
                    return (
                      <div key={`${liveOrder.id}_d_${idx}`} className="py-2 first:pt-0 last:pb-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[#513729]">
                            <span className="font-mono-num text-[#C58B55] mr-1.5">{item.quantity}×</span>
                            {item.name}
                          </span>
                          <span className="font-mono-num font-semibold text-[#513729] shrink-0">
                            {formatPKRDecimal((Number(item.unitPrice) || 0) * (Number(item.quantity) || 1))}
                          </span>
                        </div>
                        <ItemCustomizationSummary
                          customization={cleanCustom}
                          unitPrice={item.unitPrice}
                          baseUnitPrice={item.baseUnitPrice}
                          variant="admin"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {liveOrder.deliveryAddress && (
                <div className="flex items-start gap-2 text-xs p-3 rounded-xl bg-[#FFF8EF]/60 border border-[#EADCCB]">
                  <MapPin className="w-3.5 h-3.5 text-[#C58B55] mt-0.5 shrink-0" />
                  <div>
                    <span className="text-[#513729]/60 block">Delivery / Pickup</span>
                    <span className="text-[#513729] font-medium">{liveOrder.deliveryAddress}</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#FFF8EF]/60 border border-[#EADCCB]">
                  <span className="inline-flex items-center gap-1 text-[#513729]/65 mb-1">
                    <Clock className="w-3.5 h-3.5 text-[#C58B55]" />
                    Dynamic ETA
                  </span>
                  <p className="font-semibold text-[#513729]">{liveEta.arrivalRangeLabel}</p>
                  <p className="text-[11px] text-[#513729]/65 mt-0.5">{liveEta.sourceLabel}</p>
                </div>
                <div className="p-3 rounded-xl bg-[#FFF8EF]/60 border border-[#EADCCB]">
                  <span className="inline-flex items-center gap-1 text-[#513729]/65 mb-1">
                    <Truck className="w-3.5 h-3.5 text-[#C58B55]" />
                    Assigned Rider
                  </span>
                  {liveOrder.assignedRiderName ? (
                    <>
                      <p className="font-semibold text-[#513729]">{liveOrder.assignedRiderName}</p>
                      <p className="text-[11px] font-mono-num text-[#513729]/75">{liveOrder.assignedRiderPhone || 'Phone on file'}</p>
                    </>
                  ) : (
                    <p className="text-[#513729]/65">
                      {counterPickup ? 'Counter pickup — no rider needed' : 'Pending kitchen ready / rider dispatch'}
                    </p>
                  )}
                  {liveOrder.otpVerified && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#16A34A] font-medium mt-1">
                      <ShieldCheck className="w-3 h-3" /> Delivery OTP Verified
                    </span>
                  )}
                </div>
              </div>

              {liveOrder.trackingHistory && liveOrder.trackingHistory.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[#FFF8EF]/60 border border-[#EADCCB] space-y-2 text-xs">
                  <p className="font-semibold text-[#513729]">Automatic Event Timeline</p>
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {liveOrder.trackingHistory.map((ev, idx) => (
                      <div key={`${ev.status}-${idx}`} className="flex items-start justify-between gap-2 border-b border-[#EADCCB]/60 pb-1.5 last:border-none last:pb-0">
                        <div>
                          <p className="font-medium text-[#513729]">{ev.status}</p>
                          {ev.note && <p className="text-[11px] text-[#513729]/70">{ev.note}</p>}
                        </div>
                        <span className="text-[10px] font-mono-num text-[#513729]/60 shrink-0">
                          {formatDateTime(ev.timestamp)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {liveOrder.isCustomCake && liveOrder.customCake && (
                <div className="p-4 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] space-y-1.5 text-xs">
                  <p className="font-semibold text-[#513729]">Custom Cake Specification</p>
                  <p><span className="text-[#513729]/65">Size:</span> {liveOrder.customCake.size}</p>
                  <p><span className="text-[#513729]/65">Flavor:</span> {liveOrder.customCake.flavor}</p>
                  {liveOrder.customCake.creamType && (
                    <p><span className="text-[#513729]/65">Cream Type:</span> {liveOrder.customCake.creamType}</p>
                  )}
                  <p><span className="text-[#513729]/65">Design:</span> {liveOrder.customCake.design}</p>
                  {liveOrder.customCake.toppings && liveOrder.customCake.toppings.length > 0 && (
                    <p><span className="text-[#513729]/65">Toppings:</span> {liveOrder.customCake.toppings.join(', ')}</p>
                  )}
                  {liveOrder.customCake.message && (
                    <p><span className="text-[#513729]/65">Message on Cake:</span> &ldquo;{liveOrder.customCake.message}&rdquo;</p>
                  )}
                  {liveOrder.customCake.referenceImageUrl && (
                    <BakeryImage src={liveOrder.customCake.referenceImageUrl} alt="Reference cake" className="w-full h-40 rounded-xl mt-2" />
                  )}
                </div>
              )}

              {liveOrder.specialInstructions && (
                <div className="text-xs">
                  <span className="text-[#513729]/65 block mb-1">Special Instructions</span>
                  <p className="p-3 rounded-xl bg-[#FFF8EF]/60 border border-[#EADCCB] text-[#513729]">
                    {liveOrder.specialInstructions}
                  </p>
                </div>
              )}

              <div className="pt-3 border-t border-[#EADCCB] flex items-center justify-between text-xs">
                <button
                  type="button"
                  disabled={!isAdmin || liveOrder.paymentStatus === 'Paid' || payingOrderId === liveOrder.id}
                  title={isAdmin ? 'Mark order as fully paid' : 'Only authorized Admins can update payment status'}
                  onClick={async () => {
                    setStatusError(null);
                    setPayingOrderId(liveOrder.id);
                    try {
                      await markOrderPaid(liveOrder.id, 'Paid', liveOrder.totalAmount);
                    } catch (err) {
                      setStatusError(
                        formatReadableError(err, 'Failed to update payment status.')
                      );
                    } finally {
                      setPayingOrderId(null);
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#16A34A] text-white font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {payingOrderId === liveOrder.id
                    ? 'Updating Payment...'
                    : liveOrder.paymentStatus === 'Paid'
                      ? 'Paid in Full'
                      : 'Mark Fully Paid'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="px-4 py-2 rounded-xl border border-[#EADCCB] text-[#513729] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Create Order / Custom Cake Form Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#513729]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#EADCCB] rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#EADCCB] mb-4">
              <h3 className="font-display text-lg font-semibold text-[#513729]">
                {isCustomCake ? 'Custom Cake Order Form' : 'New Bakery Order'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-[#513729]/60 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="mb-3 p-3 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#DC2626]">
                {modalError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Customer Name</label>
                  <input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Phone Number</label>
                  <input required minLength={5} value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="+92 300 1234567" className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="font-medium text-[#513729]">Fulfillment Type</label>
                  <div className="inline-flex rounded-lg border border-[#EADCCB] overflow-hidden text-[11px]">
                    <button
                      type="button"
                      onClick={() => setIsCounterPickup(false)}
                      className={`px-2.5 py-1 cursor-pointer ${!isCounterPickup ? 'bg-[#513729] text-white' : 'bg-[#FFF8EF] text-[#513729]'}`}
                    >
                      Delivery
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsCounterPickup(true)}
                      className={`px-2.5 py-1 cursor-pointer ${isCounterPickup ? 'bg-[#513729] text-white' : 'bg-[#FFF8EF] text-[#513729]'}`}
                    >
                      Counter Pickup
                    </button>
                  </div>
                </div>
                {!isCounterPickup && (
                  <input
                    required
                    maxLength={300}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Delivery address (House, Street, Area, Lahore)"
                    className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm"
                  />
                )}
              </div>

              {!isCustomCake ? (
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block font-medium text-[#513729] mb-1">Bakery Product</label>
                    <select
                      value={selectedProductId}
                      onChange={(e) => {
                        setSelectedProductId(e.target.value);
                        const p = products.find((x) => x.id === e.target.value);
                        if (p) setTotalAmount(String(p.sellingPrice * (Number(quantity) || 1)));
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>{p.name} ({formatPKRDecimal(p.sellingPrice)})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-[#513729] mb-1">Quantity</label>
                    <input
                      type="number"
                      min={1}
                      value={quantity}
                      onChange={(e) => {
                        setQuantity(e.target.value);
                        const p = products.find((x) => x.id === selectedProductId);
                        if (p) setTotalAmount(String(p.sellingPrice * (Number(e.target.value) || 1)));
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm"
                    />
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium text-[#513729] mb-1">Cake Size</label>
                      <input required value={cakeSize} onChange={(e) => setCakeSize(e.target.value)} placeholder="e.g., 4 lb (2-Tier)" className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] bg-white text-sm" />
                    </div>
                    <div>
                      <label className="block font-medium text-[#513729] mb-1">Flavor</label>
                      <input required value={cakeFlavor} onChange={(e) => setCakeFlavor(e.target.value)} placeholder="e.g., Belgian Chocolate" className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] bg-white text-sm" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium text-[#513729] mb-1">Cream Type</label>
                      <input value={cakeCreamType} onChange={(e) => setCakeCreamType(e.target.value)} placeholder="e.g., Swiss Meringue Buttercream" className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] bg-white text-sm" />
                    </div>
                    <div>
                      <label className="block font-medium text-[#513729] mb-1">Toppings (comma-separated)</label>
                      <input value={cakeToppingsText} onChange={(e) => setCakeToppingsText(e.target.value)} placeholder="e.g., Almonds, Gold Flakes" className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] bg-white text-sm" />
                    </div>
                  </div>
                  <div>
                    <label className="block font-medium text-[#513729] mb-1">Design & Frosting</label>
                    <input required value={cakeDesign} onChange={(e) => setCakeDesign(e.target.value)} placeholder="Theme, colors, floral or fondant details" className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] bg-white text-sm" />
                  </div>
                  <div>
                    <label className="block font-medium text-[#513729] mb-1">Custom Message on Cake</label>
                    <input value={cakeMessage} onChange={(e) => setCakeMessage(e.target.value)} placeholder="Happy Birthday!" className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] bg-white text-sm" />
                  </div>
                  <div>
                    <label className="block font-medium text-[#513729] mb-1">Reference Image</label>
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EADCCB] bg-white text-[#513729] font-medium cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        {uploading ? 'Uploading...' : 'Upload Reference'}
                        <input type="file" accept="image/*" onChange={handleRefImageUpload} className="hidden" />
                      </label>
                      <input
                        value={referenceImageUrl}
                        onChange={(e) => setReferenceImageUrl(e.target.value)}
                        placeholder="Or paste reference URL"
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#EADCCB] bg-white text-xs"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Delivery Date</label>
                  <input type="date" required value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Subtotal (PKR)</label>
                  <input type="number" min={0} required value={totalAmount} onChange={(e) => setTotalAmount(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Advance (PKR)</label>
                  <input type="number" min={0} required value={advancePaid} onChange={(e) => setAdvancePaid(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
                </div>
              </div>

              {modalPricing.qualifiesForDiscount && (
                <div className="p-2.5 rounded-xl bg-[#16A34A]/10 border border-[#16A34A]/25 text-[11px] text-[#16A34A] flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Tag className="w-3.5 h-3.5" />
                    5% Discount Applied (Orders Rs. {ORDER_DISCOUNT_THRESHOLD_PKR.toLocaleString()}+)
                  </span>
                  <span className="font-mono-num font-bold">
                    Final: {formatPKRDecimal(modalPricing.grandTotal)}
                  </span>
                </div>
              )}

              <div>
                <label className="block font-medium text-[#513729] mb-1">Special Instructions</label>
                <textarea rows={2} value={specialInstructions} onChange={(e) => setSpecialInstructions(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
              </div>

              <div className="pt-3 border-t border-[#EADCCB] flex justify-end gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-[#EADCCB] text-[#513729] cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={saving || uploading} className="px-5 py-2 rounded-xl bg-[#513729] text-white font-medium cursor-pointer disabled:opacity-60">
                  {saving ? 'Saving Order...' : 'Create Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
