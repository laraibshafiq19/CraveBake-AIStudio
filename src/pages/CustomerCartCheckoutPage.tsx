import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Loader2,
  MapPin,
  Minus,
  Phone,
  Plus,
  ShoppingBag,
  SlidersHorizontal,
  Tag,
  Trash2,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBakeryData } from '../context/BakeryDataContext';
import { CartItem, useCart } from '../context/CartContext';
import { BakeryOrder, Product } from '../types/bakery';
import { BakeryImage } from '../components/BakeryImage';
import { CustomerProductModal } from '../components/CustomerProductModal';
import { ItemCustomizationSummary } from '../components/ItemCustomizationSummary';
import { Layout } from '../components/Layout';
import { Navbar } from '../components/Navbar';
import { formatPKR, formatReadableError, toISODate } from '../utils/formatters';
import { sanitizeCustomization } from '../utils/itemCustomization';
import {
  calculateOrderPricing,
  formatDiscountLabel,
  ORDER_AUTO_DISCOUNT_PERCENT,
  ORDER_DISCOUNT_THRESHOLD_PKR,
  SIGN_IN_DISCOUNT_PERCENT,
} from '../utils/orderPricing';

const PAYMENT_OPTIONS = ['Cash on Delivery', 'Card on Delivery', 'Online / JazzCash / EasyPaisa'];

export const CustomerCartCheckoutPage: React.FC = () => {
  const { profile, firebaseUser, needsEmailVerification, isAdmin, isStaff } = useAuth();
  const { products, settings, placeCustomerOrder } = useBakeryData();
  const {
    items,
    itemCount,
    subtotal,
    updateQuantity,
    updateItemCustomization,
    removeItem,
    clearCart,
  } = useCart();

  const isAuthenticatedCustomer = Boolean(
    profile && firebaseUser?.emailVerified && !needsEmailVerification && profile.role === 'customer'
  );

  const [customerName, setCustomerName] = useState(profile?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState(profile?.phone || '');
  const [deliveryDate, setDeliveryDate] = useState(toISODate(new Date(Date.now() + 86400000)));
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_OPTIONS[0]);
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<BakeryOrder | null>(null);
  const [editingCartItem, setEditingCartItem] = useState<CartItem | null>(null);

  useEffect(() => {
    if (profile?.displayName && !customerName) {
      setCustomerName(profile.displayName);
    }
    if (profile?.phone && !customerPhone) {
      setCustomerPhone(profile.phone);
    }
  }, [profile?.displayName, profile?.phone, customerName, customerPhone]);

  const taxRate = Math.max(0, Number(settings.taxRate ?? 5));
  const pricing = calculateOrderPricing(subtotal, taxRate, {
    isSignedIn: isAuthenticatedCustomer,
  });
  const guestSignInSavingsPreview = Math.round((pricing.subtotal * SIGN_IN_DISCOUNT_PERCENT) / 100);
  const totalCustomizationCharges = items.reduce(
    (sum, item) => sum + (item.customization?.extraPrice || 0) * item.quantity,
    0
  );
  const totalBaseAmount = Math.max(0, pricing.subtotal - totalCustomizationCharges);

  const resolveCartProduct = (cartItem: CartItem): Product => {
    const matched = products.find((p) => p.id === cartItem.productId);
    if (matched) return matched;
    const baseSellingPrice =
      typeof cartItem.baseUnitPrice === 'number'
        ? cartItem.baseUnitPrice
        : Math.max(0, cartItem.unitPrice - (cartItem.customization?.extraPrice || 0));
    return {
      id: cartItem.productId,
      name: cartItem.name,
      sku: cartItem.sku,
      category: cartItem.category,
      sellingPrice: baseSellingPrice,
      costPrice: 0,
      stockQuantity: cartItem.stockQuantity,
      lowStockThreshold: 5,
      imageUrl: cartItem.imageUrl,
      active: true,
      ownerId: '',
      memberUids: [],
    };
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (placingOrder || items.length === 0) return;
    setFormError(null);

    const cleanName = (customerName || profile?.displayName || '').trim();
    const cleanPhone = (customerPhone || profile?.phone || '').trim();
    const cleanAddress = deliveryAddress.trim();

    if (cleanName.length < 2) {
      setFormError('Please enter your full name for delivery.');
      return;
    }
    if (cleanPhone.replace(/\D/g, '').length < 7) {
      setFormError('Please enter a valid contact phone number (at least 7 digits).');
      return;
    }
    if (cleanAddress.length < 5) {
      setFormError('Please enter a complete delivery address or write "Counter Pickup".');
      return;
    }

    setPlacingOrder(true);
    try {
      const created = await placeCustomerOrder({
        customerName: cleanName,
        customerPhone: cleanPhone,
        deliveryAddress: cleanAddress,
        deliveryDate,
        paymentMethod,
        specialInstructions,
        items: items.map((item) => ({
          productId: item.productId,
          name: item.name,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          baseUnitPrice: item.baseUnitPrice,
          ...(item.imageUrl ? { imageUrl: item.imageUrl } : {}),
          ...(item.customization ? { customization: item.customization } : {}),
        })),
        subtotal: pricing.subtotal,
        discountRate: pricing.discountRate,
        discountAmount: pricing.discountAmount,
        totalAmount: pricing.grandTotal,
      });
      clearCart();
      setConfirmedOrder(created);
    } catch (err) {
      setFormError(formatReadableError(err, 'Unable to place your order right now.'));
    } finally {
      setPlacingOrder(false);
    }
  };

  const content = (
    <div className="space-y-6">
      {confirmedOrder ? (
        <div className="max-w-2xl mx-auto bg-white border border-[#EADCCB] rounded-2xl p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#16A34A]/10 text-[#16A34A] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#C58B55]">
              Order Placed · Automatic Tracking Active
            </p>
            <h2 className="font-display text-2xl font-semibold text-[#513729] mt-1">
              Order #{confirmedOrder.orderCode} Received
            </h2>
            <p className="text-sm text-[#513729]/75 mt-1">
              Thank you, {confirmedOrder.customerName}. Automatic order tracking and your private 4-digit delivery verification OTP have been generated for{' '}
              <span className="font-medium text-[#513729]">{confirmedOrder.deliveryDate}</span>.
            </p>
          </div>

          <div className="bg-[#FFF8EF] border border-[#EADCCB] rounded-xl p-4 text-left text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-[#513729]/70">Tracking Status</span>
              <span className="font-semibold text-[#C58B55]">{confirmedOrder.status}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#513729]/70">Items</span>
              <span className="font-medium text-[#513729]">{confirmedOrder.items.length} item(s)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#513729]/70">Payment Method</span>
              <span className="font-medium text-[#513729]">{confirmedOrder.paymentMethod}</span>
            </div>
            {confirmedOrder.estimatedPrepMinutes ? (
              <div className="flex justify-between">
                <span className="text-[#513729]/70">Estimated Prep Time</span>
                <span className="font-mono-num font-medium text-[#513729]">
                  ~{confirmedOrder.estimatedPrepMinutes} mins
                </span>
              </div>
            ) : null}
            <div className="flex justify-between">
              <span className="text-[#513729]/70">Delivery Address</span>
              <span className="font-medium text-[#513729] max-w-[260px] text-right">
                {confirmedOrder.deliveryAddress}
              </span>
            </div>
            {(confirmedOrder.discountAmount || 0) > 0 && (
              <div className="flex justify-between text-[#16A34A] font-semibold">
                <span>{formatDiscountLabel(confirmedOrder.discountRate)}</span>
                <span className="font-mono-num">- {formatPKR(confirmedOrder.discountAmount || 0)}</span>
              </div>
            )}
            <div className="pt-2 border-t border-[#EADCCB] flex justify-between text-sm font-bold text-[#513729]">
              <span>Total Amount</span>
              <span className="font-mono-num">{formatPKR(confirmedOrder.totalAmount)}</span>
            </div>
            {confirmedOrder.items.some((i) => sanitizeCustomization(i.customization)) && (
              <div className="pt-2 border-t border-[#EADCCB] space-y-2">
                <span className="text-[11px] font-semibold text-[#513729] block">
                  Confirmed Customizations
                </span>
                {confirmedOrder.items.map((ordItem, idx) => (
                  <div key={`${confirmedOrder.id}_conf_${idx}`}>
                    {ordItem.customization && (
                      <div>
                        <p className="font-medium text-[#513729]">
                          {ordItem.quantity}× {ordItem.name}
                        </p>
                        <ItemCustomizationSummary
                          customization={ordItem.customization}
                          unitPrice={ordItem.unitPrice}
                          baseUnitPrice={ordItem.baseUnitPrice}
                          variant="customer"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to={`/track-order/${confirmedOrder.id}`}
              className="px-5 py-2.5 rounded-xl bg-[#C58B55] text-white text-xs font-semibold hover:bg-[#b57a44] transition-colors"
            >
              Track My Order
            </Link>
            <Link
              to="/my-orders"
              className="px-5 py-2.5 rounded-xl bg-[#513729] text-white text-xs font-semibold hover:bg-[#3e291e] transition-colors"
            >
              View My Orders
            </Link>
            <Link
              to={isAuthenticatedCustomer ? '/home' : '/shop'}
              className="px-5 py-2.5 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] text-[#513729] text-xs font-semibold hover:border-[#C58B55] transition-colors"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className="max-w-lg mx-auto bg-white border border-[#EADCCB] rounded-2xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#FFF8EF] border border-[#EADCCB] text-[#C58B55] flex items-center justify-center mx-auto">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <h2 className="font-display text-xl font-semibold text-[#513729]">Your Shopping Cart is Empty</h2>
          <p className="text-xs text-[#513729]/70 leading-relaxed">
            Browse our freshly baked cakes, cupcakes, pastries, cookies, and artisan bread to add items to your cart.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <Link
              to={isAuthenticatedCustomer ? '/home' : '/shop'}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#513729] text-white text-xs font-semibold hover:bg-[#3e291e] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Browse Bakery Menu
            </Link>
            <Link
              to="/customize"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C58B55] text-white text-xs font-semibold hover:bg-[#b57a44] transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Customize Order
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Cart Items */}
          <div className="lg:col-span-7 bg-white border border-[#EADCCB] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EADCCB] flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#513729]">
                  Shopping Cart ({itemCount} item{itemCount === 1 ? '' : 's'})
                </h2>
                <p className="text-xs text-[#513729]/65">
                  Review quantities or customize any item before checkout
                </p>
              </div>
              <button
                type="button"
                onClick={clearCart}
                className="text-xs font-medium text-[#DC2626] hover:underline cursor-pointer"
              >
                Clear Cart
              </button>
            </div>

            <div className="divide-y divide-[#EADCCB]">
              {items.map((item) => {
                const cleanCustom = sanitizeCustomization(item.customization);
                const extra = cleanCustom?.extraPrice || 0;
                return (
                  <div key={item.cartItemId} className="p-4 sm:p-5 flex items-start gap-4">
                    <BakeryImage
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-20 h-20 rounded-xl shrink-0 border border-[#EADCCB]"
                    />
                    <div className="flex-1 min-w-0">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C58B55]">
                        {item.category}
                      </span>
                      <h3 className="font-display text-sm font-semibold text-[#513729] truncate">
                        {item.name}
                      </h3>
                      <p className="font-mono-num text-xs text-[#513729]/75 mt-0.5">
                        {formatPKR(item.unitPrice)} each
                        {extra > 0 && (
                          <span className="text-[#C58B55] ml-1.5">
                            (Base {formatPKR(item.baseUnitPrice)} + {formatPKR(extra)})
                          </span>
                        )}
                      </p>

                      <ItemCustomizationSummary
                        customization={cleanCustom}
                        unitPrice={item.unitPrice}
                        baseUnitPrice={item.baseUnitPrice}
                        variant="customer"
                      />

                      <button
                        type="button"
                        onClick={() => setEditingCartItem(item)}
                        className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#C58B55] hover:underline cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        {cleanCustom ? 'Edit Customization' : 'Customize Item'}
                      </button>
                    </div>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <div className="inline-flex items-center border border-[#EADCCB] rounded-xl bg-[#FFF8EF]">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.cartItemId, item.quantity - 1)}
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="w-8 h-8 flex items-center justify-center text-[#513729] hover:bg-[#EADCCB]/40 rounded-l-xl cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-8 text-center font-mono-num text-xs font-semibold text-[#513729]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.cartItemId, item.quantity + 1)}
                          aria-label={`Increase quantity of ${item.name}`}
                          className="w-8 h-8 flex items-center justify-center text-[#513729] hover:bg-[#EADCCB]/40 rounded-r-xl cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-mono-num text-sm font-bold text-[#513729]">
                          {formatPKR(item.unitPrice * item.quantity)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeItem(item.cartItemId)}
                          aria-label={`Remove ${item.name}`}
                          className="text-[#513729]/45 hover:text-[#DC2626] p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-5 py-3.5 bg-[#FFF8EF]/70 border-t border-[#EADCCB]">
              <Link
                to={isAuthenticatedCustomer ? '/home' : '/shop'}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C58B55] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Add more bakery items
              </Link>
            </div>
          </div>

          {/* Right: Summary & Checkout Form */}
          <div className="lg:col-span-5 bg-white border border-[#EADCCB] rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#513729]">Order Summary & Checkout</h2>
              <p className="text-xs text-[#513729]/65 mt-0.5">
                Fresh delivery across Lahore or counter pickup
              </p>
            </div>

            {/* 6% Sign-In Member Discount & 5% Rs. 2,000+ Bonus Banners */}
            <div className="space-y-2">
              {pricing.qualifiesForSignInDiscount ? (
                <div className="p-3 rounded-xl bg-[#16A34A]/10 border border-[#16A34A]/25 text-xs text-[#16A34A] flex items-center gap-2">
                  <Tag className="w-4 h-4 shrink-0" />
                  <span className="font-medium">
                    {SIGN_IN_DISCOUNT_PERCENT}% Sign-In Member Discount applied! Saving{' '}
                    <strong className="font-mono-num">{formatPKR(pricing.signInDiscountAmount)}</strong>.
                  </span>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-[#FFF8EF] border border-[#C58B55]/45 text-xs text-[#513729] flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2">
                    <Tag className="w-4 h-4 text-[#C58B55] shrink-0" />
                    <span>
                      Sign in to unlock a <strong>{SIGN_IN_DISCOUNT_PERCENT}% Member Discount</strong>{' '}
                      (save <strong className="font-mono-num text-[#16A34A]">{formatPKR(guestSignInSavingsPreview)}</strong>).
                    </span>
                  </span>
                  {!(isAdmin || isStaff) && (
                    <Link
                      to="/login"
                      className="px-2.5 py-1 rounded-lg bg-[#513729] text-white text-[11px] font-semibold hover:bg-[#3e291e] shrink-0"
                    >
                      Sign In
                    </Link>
                  )}
                </div>
              )}

              {pricing.qualifiesForDiscount ? (
                <div className="p-3 rounded-xl bg-[#16A34A]/10 border border-[#16A34A]/25 text-xs text-[#16A34A] flex items-center gap-2">
                  <Tag className="w-4 h-4 shrink-0" />
                  <span className="font-medium">
                    {ORDER_AUTO_DISCOUNT_PERCENT}% Bonus Discount unlocked on Rs.{' '}
                    {ORDER_DISCOUNT_THRESHOLD_PKR.toLocaleString()}+! Saving{' '}
                    <strong className="font-mono-num">{formatPKR(pricing.thresholdDiscountAmount)}</strong>.
                  </span>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] text-xs text-[#513729]/80 flex items-center gap-2">
                  <Tag className="w-4 h-4 text-[#C58B55] shrink-0" />
                  <span>
                    Add <strong className="font-mono-num text-[#513729]">{formatPKR(pricing.remainingForDiscount)}</strong> more to also get an extra{' '}
                    <strong>{ORDER_AUTO_DISCOUNT_PERCENT}% discount</strong> (orders Rs. {ORDER_DISCOUNT_THRESHOLD_PKR.toLocaleString()}+).
                  </span>
                </div>
              )}
            </div>

            <div className="bg-[#FFF8EF] border border-[#EADCCB] rounded-xl p-4 space-y-2 text-xs">
              {totalCustomizationCharges > 0 && (
                <>
                  <div className="flex justify-between text-[#513729]/75">
                    <span>Items Base Total</span>
                    <span className="font-mono-num">{formatPKR(totalBaseAmount)}</span>
                  </div>
                  <div className="flex justify-between text-[#9A5F2C]">
                    <span>Customization Add-ons</span>
                    <span className="font-mono-num font-medium">+ {formatPKR(totalCustomizationCharges)}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between text-[#513729]/80">
                <span>Subtotal</span>
                <span className="font-mono-num font-medium">{formatPKR(pricing.subtotal)}</span>
              </div>
              {pricing.qualifiesForSignInDiscount && (
                <div className="flex justify-between text-[#16A34A] font-semibold">
                  <span>Sign-In Member Discount ({SIGN_IN_DISCOUNT_PERCENT}%)</span>
                  <span className="font-mono-num">- {formatPKR(pricing.signInDiscountAmount)}</span>
                </div>
              )}
              {pricing.qualifiesForDiscount && (
                <div className="flex justify-between text-[#16A34A] font-semibold">
                  <span>
                    Order Rs. {ORDER_DISCOUNT_THRESHOLD_PKR.toLocaleString()}+ Discount ({ORDER_AUTO_DISCOUNT_PERCENT}%)
                  </span>
                  <span className="font-mono-num">- {formatPKR(pricing.thresholdDiscountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#513729]/80">
                <span>{settings.taxLabel || 'GST'} ({taxRate}%)</span>
                <span className="font-mono-num font-medium">{formatPKR(pricing.taxAmount)}</span>
              </div>
              <div className="flex justify-between text-[#513729]/80">
                <span>Delivery</span>
                <span className="font-medium text-[#16A34A]">Free</span>
              </div>
              <div className="pt-2 border-t border-[#EADCCB] flex justify-between text-sm font-bold text-[#513729]">
                <span>Total Payable</span>
                <span className="font-mono-num">{formatPKR(pricing.grandTotal)}</span>
              </div>
            </div>

            {!isAuthenticatedCustomer ? (
              <div className="p-4 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] space-y-3 text-center">
                <p className="text-xs text-[#513729]/85 leading-relaxed">
                  {isAdmin || isStaff
                    ? 'You are currently signed in with an Admin/Staff account. Please use a Customer account to place online storefront orders.'
                    : 'Please sign in or create a free Customer account to complete your order and track delivery.'}
                </p>
                {!(isAdmin || isStaff) && (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Link
                      to="/login"
                      className="flex-1 py-2.5 px-4 rounded-xl bg-[#513729] text-white text-xs font-semibold hover:bg-[#3e291e] transition-colors text-center"
                    >
                      Customer Login
                    </Link>
                    <Link
                      to="/signup"
                      className="flex-1 py-2.5 px-4 rounded-xl bg-white border border-[#EADCCB] text-[#513729] text-xs font-semibold hover:border-[#C58B55] transition-colors text-center"
                    >
                      Create Account
                    </Link>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleCheckout} noValidate className="space-y-3.5">
                {formError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#DC2626] flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                <div>
                  <label htmlFor="checkout-name" className="block text-xs font-medium text-[#513729] mb-1">
                    Recipient Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#513729]/45 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="checkout-name"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Full name"
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/50 text-xs text-[#513729] focus:outline-none focus:border-[#C58B55] focus:bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="checkout-phone" className="block text-xs font-medium text-[#513729] mb-1">
                      Phone Number
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[#513729]/45 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="checkout-phone"
                        type="tel"
                        required
                        minLength={7}
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="0300-1234567"
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/50 text-xs text-[#513729] focus:outline-none focus:border-[#C58B55] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="checkout-date" className="block text-xs font-medium text-[#513729] mb-1">
                      Delivery / Pickup Date
                    </label>
                    <input
                      id="checkout-date"
                      type="date"
                      required
                      min={toISODate()}
                      value={deliveryDate}
                      onChange={(e) => setDeliveryDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/50 text-xs text-[#513729] focus:outline-none focus:border-[#C58B55] focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="checkout-address" className="block text-xs font-medium text-[#513729] mb-1">
                    Delivery Address (or write Counter Pickup)
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-[#513729]/45 absolute left-3 top-2.5" />
                    <textarea
                      id="checkout-address"
                      rows={2}
                      required
                      maxLength={300}
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="House, Street, Sector / Area, Lahore"
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/50 text-xs text-[#513729] focus:outline-none focus:border-[#C58B55] focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="checkout-payment" className="block text-xs font-medium text-[#513729] mb-1">
                    Payment Method
                  </label>
                  <div className="relative">
                    <CreditCard className="w-4 h-4 text-[#513729]/45 absolute left-3 top-1/2 -translate-y-1/2" />
                    <select
                      id="checkout-payment"
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/50 text-xs text-[#513729] focus:outline-none focus:border-[#C58B55] focus:bg-white"
                    >
                      {PAYMENT_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="checkout-notes" className="block text-xs font-medium text-[#513729] mb-1">
                    Special Instructions (optional)
                  </label>
                  <input
                    id="checkout-notes"
                    type="text"
                    maxLength={500}
                    value={specialInstructions}
                    onChange={(e) => setSpecialInstructions(e.target.value)}
                    placeholder="Cake message, gift wrapping, or delivery note"
                    className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/50 text-xs text-[#513729] focus:outline-none focus:border-[#C58B55] focus:bg-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={placingOrder}
                  className="w-full py-3 px-4 rounded-xl bg-[#513729] text-white text-sm font-semibold hover:bg-[#3e291e] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {placingOrder && <Loader2 className="w-4 h-4 animate-spin" />}
                  {placingOrder ? 'Placing Order...' : `Place Order · ${formatPKR(pricing.grandTotal)}`}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      <CustomerProductModal
        product={editingCartItem ? resolveCartProduct(editingCartItem) : null}
        initialCustomization={editingCartItem?.customization}
        editMode
        onSaveCustomization={(customization) => {
          if (editingCartItem) {
            updateItemCustomization(editingCartItem.cartItemId, customization);
          }
        }}
        onClose={() => setEditingCartItem(null)}
      />
    </div>
  );

  if (isAuthenticatedCustomer) {
    return <Layout>{content}</Layout>;
  }

  return (
    <div className="min-h-screen bg-[#FFF8EF] flex flex-col">
      <Navbar guestMode />
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">{content}</main>
    </div>
  );
};
