import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Minus,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBakeryData } from '../context/BakeryDataContext';
import { useCart } from '../context/CartContext';
import { ItemCustomization, Product } from '../types/bakery';
import { BakeryImage } from '../components/BakeryImage';
import { ItemCustomizationSummary } from '../components/ItemCustomizationSummary';
import { Layout } from '../components/Layout';
import { Navbar } from '../components/Navbar';
import {
  ALL_PRODUCTS_TAB,
  buildStorefrontCategoryList,
  matchesStorefrontCategory,
} from '../utils/catalogCategories';
import { formatPKR } from '../utils/formatters';
import {
  calculateCustomizationPricing,
  CustomizationChoice,
  getCustomizationPresetsForCategory,
  QUICK_CUSTOMIZATION_CHANGE_SUGGESTIONS,
  sanitizeCustomization,
} from '../utils/itemCustomization';
import {
  calculateOrderPricing,
  ORDER_AUTO_DISCOUNT_PERCENT,
  ORDER_DISCOUNT_THRESHOLD_PKR,
  SIGN_IN_DISCOUNT_PERCENT,
} from '../utils/orderPricing';

export const CustomerCustomizePage: React.FC = () => {
  const { profile, firebaseUser, needsEmailVerification } = useAuth();
  const { storefrontProducts, storefrontCategories, settings } = useBakeryData();
  const { items: cartItems, itemCount, subtotal: cartSubtotal, addItem, removeItem } = useCart();
  const [searchParams] = useSearchParams();

  const isAuthenticatedCustomer = Boolean(
    profile && firebaseUser?.emailVerified && !needsEmailVerification && profile.role === 'customer'
  );

  const [selectedCategory, setSelectedCategory] = useState<string>(ALL_PRODUCTS_TAB);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [addedBanner, setAddedBanner] = useState<string | null>(null);

  const categoryList = useMemo(
    () => buildStorefrontCategoryList(storefrontProducts, storefrontCategories),
    [storefrontProducts, storefrontCategories]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return storefrontProducts.filter((product) => {
      const matchesCat = matchesStorefrontCategory(product, selectedCategory, storefrontCategories);
      const matchesSearch =
        !q ||
        (product.name || '').toLowerCase().includes(q) ||
        (product.category || '').toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [storefrontProducts, storefrontCategories, selectedCategory, searchQuery]);

  useEffect(() => {
    const paramId = searchParams.get('productId');
    if (paramId && storefrontProducts.some((p) => p.id === paramId)) {
      setSelectedProductId(paramId);
      return;
    }
    if (!selectedProductId && storefrontProducts.length > 0) {
      const firstInStock =
        storefrontProducts.find((p) => p.stockQuantity > 0) || storefrontProducts[0];
      setSelectedProductId(firstInStock.id);
    }
  }, [searchParams, storefrontProducts, selectedProductId]);

  const selectedProduct: Product | null = useMemo(
    () =>
      storefrontProducts.find((p) => p.id === selectedProductId) ||
      filteredProducts[0] ||
      storefrontProducts[0] ||
      null,
    [storefrontProducts, filteredProducts, selectedProductId]
  );

  const presets = useMemo(
    () => getCustomizationPresetsForCategory(selectedProduct?.category, selectedProduct?.name),
    [selectedProduct?.category, selectedProduct?.name]
  );

  const [portionSize, setPortionSize] = useState<string>(presets.portions[0]?.label || '');
  const [flavorOrFilling, setFlavorOrFilling] = useState<string>(presets.flavors[0]?.label || '');
  const [creamType, setCreamType] = useState<string>(presets.creams[0]?.label || '');
  const [cakeDesign, setCakeDesign] = useState<string>(presets.designs[0]?.label || '');
  const [selectedToppings, setSelectedToppings] = useState<string[]>([]);
  const [requestedChanges, setRequestedChanges] = useState<string[]>([]);
  const [changeDraft, setChangeDraft] = useState<string>('');
  const [packagingOption, setPackagingOption] = useState<string>(
    presets.packagingOptions[0]?.label || ''
  );
  const [sweetnessOrDietary, setSweetnessOrDietary] = useState<string>(
    presets.dietaryOptions[0]?.label || ''
  );
  const [customMessage, setCustomMessage] = useState<string>('');
  const [specialNote, setSpecialNote] = useState<string>('');

  const resetCustomizationForm = (nextPresets = presets) => {
    setPortionSize(nextPresets.portions[0]?.label || '');
    setFlavorOrFilling(nextPresets.flavors[0]?.label || '');
    setCreamType(nextPresets.creams[0]?.label || '');
    setCakeDesign(nextPresets.designs[0]?.label || '');
    setSelectedToppings([]);
    setRequestedChanges([]);
    setChangeDraft('');
    setPackagingOption(nextPresets.packagingOptions[0]?.label || '');
    setSweetnessOrDietary(nextPresets.dietaryOptions[0]?.label || '');
    setCustomMessage('');
    setSpecialNote('');
  };

  useEffect(() => {
    const nextPresets = getCustomizationPresetsForCategory(
      selectedProduct?.category,
      selectedProduct?.name
    );
    setQuantity(1);
    resetCustomizationForm(nextPresets);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProduct?.id]);

  const pricingResult = useMemo(
    () =>
      calculateCustomizationPricing(
        selectedProduct?.category,
        {
          portionSize,
          flavorOrFilling,
          creamType,
          cakeDesign,
          toppings: selectedToppings,
          requestedChanges,
          packagingOption,
          sweetnessOrDietary,
          customMessage,
          specialNote,
        },
        selectedProduct?.name
      ),
    [
      selectedProduct?.category,
      selectedProduct?.name,
      portionSize,
      flavorOrFilling,
      creamType,
      cakeDesign,
      selectedToppings,
      requestedChanges,
      packagingOption,
      sweetnessOrDietary,
      customMessage,
      specialNote,
    ]
  );

  const toggleTopping = (label: string) => {
    setSelectedToppings((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const addRequestedChange = (value: string) => {
    const trimmed = value.trim().slice(0, 120);
    if (!trimmed) return;
    setRequestedChanges((prev) => {
      if (prev.some((c) => c.toLowerCase() === trimmed.toLowerCase()) || prev.length >= 12) {
        return prev;
      }
      return [...prev, trimmed];
    });
  };

  const removeRequestedChange = (value: string) => {
    setRequestedChanges((prev) => prev.filter((item) => item !== value));
  };

  const basePrice = Math.max(0, Number(selectedProduct?.sellingPrice) || 0);
  const extraPrice = pricingResult.totalExtraPrice;
  const customizedUnitPrice = basePrice + extraPrice;
  const itemLineTotal = customizedUnitPrice * quantity;
  const outOfStock = !selectedProduct || selectedProduct.stockQuantity <= 0;
  const maxQty = Math.max(1, selectedProduct?.stockQuantity || 1);

  const taxRate = Math.max(0, Number(settings.taxRate ?? 5));
  const projectedSubtotal = cartSubtotal + itemLineTotal;
  const projectedPricing = calculateOrderPricing(projectedSubtotal, taxRate, {
    isSignedIn: isAuthenticatedCustomer,
  });
  const signInPreviewPricing = calculateOrderPricing(itemLineTotal, 0, {
    isSignedIn: true,
  });

  const buildCurrentCustomization = (): ItemCustomization | undefined =>
    sanitizeCustomization({
      categoryType: pricingResult.categoryType,
      portionSize,
      flavorOrFilling,
      creamType: presets.creams.length > 0 ? creamType : undefined,
      cakeDesign: presets.designs.length > 0 ? cakeDesign : undefined,
      toppings: selectedToppings,
      requestedChanges,
      packagingOption: presets.packagingOptions.length > 0 ? packagingOption : undefined,
      sweetnessOrDietary,
      customMessage,
      specialNote,
      extraPrice,
      chargeBreakdown: pricingResult.chargeBreakdown,
    });

  const activeCustomization = buildCurrentCustomization();

  const handleAddToCart = () => {
    if (!selectedProduct || outOfStock) return;
    const cleanCustomization = buildCurrentCustomization();
    addItem(selectedProduct, quantity, cleanCustomization);
    setAddedBanner(
      `${quantity}× ${selectedProduct.name} added to your cart${
        cleanCustomization ? ' with your custom changes' : ''
      }.`
    );
    setTimeout(() => setAddedBanner(null), 4000);
  };

  const renderChoiceGroup = (
    label: string,
    choices: CustomizationChoice[],
    selectedValue: string,
    onSelect: (val: string) => void,
    accentStyle: 'brown' | 'caramel' = 'brown'
  ) => {
    if (choices.length === 0) return null;
    return (
      <div>
        <label className="block text-xs font-semibold text-[#513729]/85 mb-1.5">{label}</label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {choices.map((opt) => {
            const active = selectedValue === opt.label;
            const activeBg =
              accentStyle === 'caramel'
                ? 'bg-[#C58B55] border-[#C58B55] text-white font-semibold'
                : 'bg-[#513729] border-[#513729] text-white font-semibold';
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => onSelect(opt.label)}
                className={`px-3 py-2 rounded-xl border text-left text-xs transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                  active
                    ? activeBg
                    : 'bg-white border-[#EADCCB] text-[#513729] hover:border-[#C58B55]'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                <span
                  className={`font-mono-num text-[11px] shrink-0 ${
                    active ? 'text-white/90' : 'text-[#C58B55] font-medium'
                  }`}
                >
                  {opt.extraPrice > 0 ? `+${formatPKR(opt.extraPrice)}` : 'Included'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const content = (
    <div className="space-y-6">
      {/* Top Info & Discount Banner */}
      <section className="bg-[#513729] text-[#FFF8EF] rounded-2xl p-5 sm:p-6 border border-[#3e291e] flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#C58B55]">
            <Sparkles className="w-4 h-4" />
            <span>Custom Bakery Studio</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold">
            Customize Items &amp; Add Your Special Requests
          </h2>
          <p className="text-xs sm:text-sm text-[#EADCCB]/90 leading-relaxed">
            Pick any cake, mithai, brownie, donut, or bread, choose sizes, flavours &amp; toppings, and add any custom changes you want. Everything you add is saved to your order and shown to our Admin &amp; Kitchen team.
          </p>
        </div>

        <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#16A34A]/20 border border-[#16A34A]/40 text-xs font-semibold text-[#BBF7D0]">
            <Tag className="w-3.5 h-3.5" />
            {isAuthenticatedCustomer
              ? `${SIGN_IN_DISCOUNT_PERCENT}% Sign-In Discount Active`
              : `Sign in for ${SIGN_IN_DISCOUNT_PERCENT}% Member Discount`}
          </span>
          <span className="text-[11px] text-[#EADCCB]/80">
            Plus {ORDER_AUTO_DISCOUNT_PERCENT}% extra off orders Rs.{' '}
            {ORDER_DISCOUNT_THRESHOLD_PKR.toLocaleString()}+
          </span>
        </div>
      </section>

      {addedBanner && (
        <div
          role="status"
          className="bg-[#16A34A]/10 border border-[#16A34A]/30 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#16A34A]"
        >
          <span className="inline-flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {addedBanner}
          </span>
          <Link
            to="/cart"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#16A34A] text-white font-semibold hover:bg-[#15803d] transition-colors"
          >
            Go to Cart &amp; Checkout
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Step 1: Select Product */}
      <section className="bg-white border border-[#EADCCB] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-[#513729]">
              1. Select a Bakery Item to Customize
            </h3>
            <p className="text-xs text-[#513729]/65">
              Choose from cakes, sweets/mithai, brownies, donuts, cookies, or breads
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#513729]/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search item to customize..."
              aria-label="Search bakery item to customize"
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/60 text-xs text-[#513729] placeholder:text-[#513729]/45 focus:outline-none focus:border-[#C58B55] focus:bg-white"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {categoryList.map((cat) => {
            const active = selectedCategory === cat.name;
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() => setSelectedCategory(cat.name)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#513729] border-[#513729] text-white'
                    : 'bg-[#FFF8EF]/70 border-[#EADCCB] text-[#513729] hover:border-[#C58B55]'
                }`}
              >
                {cat.name} ({cat.count})
              </button>
            );
          })}
        </div>

        {filteredProducts.length === 0 ? (
          <div className="p-8 text-center rounded-xl bg-[#FFF8EF]/60 border border-[#EADCCB] text-xs text-[#513729]/70">
            No items match your filter. Clear the search or choose another category.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 max-h-64 overflow-y-auto pr-1">
            {filteredProducts.map((prod) => {
              const isSelected = selectedProduct?.id === prod.id;
              const soldOut = prod.stockQuantity <= 0;
              return (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() => setSelectedProductId(prod.id)}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                    isSelected
                      ? 'bg-[#FFF8EF] border-[#C58B55] ring-2 ring-[#C58B55]/30 shadow-xs'
                      : 'bg-white border-[#EADCCB] hover:border-[#C58B55]/70'
                  }`}
                >
                  <BakeryImage
                    src={prod.imageUrl}
                    alt={prod.name}
                    className="w-12 h-12 rounded-lg border border-[#EADCCB] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C58B55] block truncate">
                      {prod.category}
                    </span>
                    <span className="text-xs font-semibold text-[#513729] block truncate">
                      {prod.name}
                    </span>
                    <span className="font-mono-num text-[11px] font-bold text-[#513729]/85">
                      {formatPKR(prod.sellingPrice)}
                      {soldOut && <span className="text-[#DC2626] ml-1.5 font-normal">Sold Out</span>}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Step 2 & 3: Customization Controls + Sticky Summary */}
      {selectedProduct && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Customization Form & Explicit Customer Additions */}
          <div className="lg:col-span-7 bg-white border border-[#EADCCB] rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EADCCB]">
              <div className="flex items-center gap-3 min-w-0">
                <BakeryImage
                  src={selectedProduct.imageUrl}
                  alt={selectedProduct.name}
                  className="w-14 h-14 rounded-xl border border-[#EADCCB] shrink-0"
                />
                <div className="min-w-0">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C58B55]">
                    2. Customize {selectedProduct.category}
                  </span>
                  <h3 className="font-display text-lg font-semibold text-[#513729] truncate">
                    {selectedProduct.name}
                  </h3>
                  <p className="text-xs text-[#513729]/65 font-mono-num">
                    Base Price: {formatPKR(basePrice)} ·{' '}
                    {outOfStock ? (
                      <span className="text-[#DC2626]">Out of Stock</span>
                    ) : (
                      <span className="text-[#16A34A]">{selectedProduct.stockQuantity} in stock</span>
                    )}
                  </p>
                </div>
              </div>

              {activeCustomization && (
                <button
                  type="button"
                  onClick={() => resetCustomizationForm()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] text-xs font-semibold text-[#C58B55] hover:text-[#513729] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Options
                </button>
              )}
            </div>

            <div className="space-y-4">
              {renderChoiceGroup(
                presets.portionLabel,
                presets.portions,
                portionSize,
                setPortionSize,
                'brown'
              )}

              {renderChoiceGroup(
                presets.flavorLabel,
                presets.flavors,
                flavorOrFilling,
                setFlavorOrFilling,
                'caramel'
              )}

              {presets.creams.length > 0 &&
                renderChoiceGroup(
                  presets.creamLabel || 'Cream Type',
                  presets.creams,
                  creamType,
                  setCreamType,
                  'brown'
                )}

              {presets.designs.length > 0 &&
                renderChoiceGroup(
                  presets.designLabel || 'Cake Design',
                  presets.designs,
                  cakeDesign,
                  setCakeDesign,
                  'caramel'
                )}

              {presets.toppings.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-[#513729]/85 mb-1.5">
                    {presets.toppingsLabel}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {presets.toppings.map((topping) => {
                      const checked = selectedToppings.includes(topping.label);
                      return (
                        <button
                          key={topping.label}
                          type="button"
                          onClick={() => toggleTopping(topping.label)}
                          aria-pressed={checked}
                          className={`px-3 py-2 rounded-xl border text-left text-xs transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                            checked
                              ? 'bg-[#513729] border-[#513729] text-white font-semibold'
                              : 'bg-white border-[#EADCCB] text-[#513729] hover:border-[#C58B55]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <span
                              className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                                checked
                                  ? 'bg-[#C58B55] border-[#C58B55] text-white'
                                  : 'border-[#C58B55]/60 bg-[#FFF8EF]'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                            <span className="truncate">{topping.label}</span>
                          </span>
                          <span
                            className={`font-mono-num text-[11px] shrink-0 ${
                              checked ? 'text-[#EADCCB]' : 'text-[#C58B55]'
                            }`}
                          >
                            +{formatPKR(topping.extraPrice)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {presets.packagingOptions.length > 0 &&
                renderChoiceGroup(
                  presets.packagingLabel || 'Packaging',
                  presets.packagingOptions,
                  packagingOption,
                  setPackagingOption,
                  'brown'
                )}

              {renderChoiceGroup(
                presets.dietaryLabel,
                presets.dietaryOptions,
                sweetnessOrDietary,
                setSweetnessOrDietary,
                'brown'
              )}

              {/* Explicit Customer Custom Changes / Additions Builder */}
              <div className="p-4 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] space-y-3">
                <div>
                  <label
                    htmlFor="sidebar-custom-add-change"
                    className="block text-xs font-semibold text-[#513729]"
                  >
                    Add Custom Changes or Extra Items You Want Included
                  </label>
                  <p className="text-[11px] text-[#513729]/65 mt-0.5">
                    Type anything you want added or changed (e.g., extra chocolate drizzle, different colour icing, less sugar) and click Add.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    id="sidebar-custom-add-change"
                    type="text"
                    maxLength={120}
                    value={changeDraft}
                    onChange={(e) => setChangeDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addRequestedChange(changeDraft);
                        setChangeDraft('');
                      }
                    }}
                    placeholder="Type a custom change or addition..."
                    className="flex-1 px-3 py-2 rounded-xl border border-[#EADCCB] bg-white text-xs text-[#513729] placeholder:text-[#513729]/45 focus:outline-none focus:border-[#C58B55]"
                  />
                  <button
                    type="button"
                    disabled={!changeDraft.trim()}
                    onClick={() => {
                      addRequestedChange(changeDraft);
                      setChangeDraft('');
                    }}
                    className="px-4 py-2 rounded-xl bg-[#C58B55] text-white text-xs font-semibold hover:bg-[#b57a44] disabled:opacity-45 transition-colors cursor-pointer shrink-0 inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_CUSTOMIZATION_CHANGE_SUGGESTIONS.map((suggestion) => {
                    const alreadyAdded = requestedChanges.some(
                      (c) => c.toLowerCase() === suggestion.toLowerCase()
                    );
                    return (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() =>
                          alreadyAdded
                            ? removeRequestedChange(suggestion)
                            : addRequestedChange(suggestion)
                        }
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                          alreadyAdded
                            ? 'bg-[#513729] border-[#513729] text-white'
                            : 'bg-white border-[#EADCCB] text-[#513729]/80 hover:border-[#C58B55]'
                        }`}
                      >
                        {alreadyAdded ? `✓ ${suggestion}` : `+ ${suggestion}`}
                      </button>
                    );
                  })}
                </div>

                {requestedChanges.length > 0 && (
                  <div className="p-3 rounded-xl bg-white border border-[#EADCCB] space-y-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9A5F2C] block">
                      Added Custom Changes ({requestedChanges.length})
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {requestedChanges.map((change) => (
                        <span
                          key={change}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFF8EF] border border-[#EADCCB] text-xs font-medium text-[#513729]"
                        >
                          {change}
                          <button
                            type="button"
                            onClick={() => removeRequestedChange(change)}
                            aria-label={`Remove ${change}`}
                            className="text-[#513729]/55 hover:text-[#DC2626] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="sidebar-custom-message"
                    className="block text-xs font-semibold text-[#513729]/85 mb-1"
                  >
                    {presets.messageLabel}
                  </label>
                  <input
                    id="sidebar-custom-message"
                    type="text"
                    maxLength={120}
                    value={customMessage}
                    onChange={(e) => setCustomMessage(e.target.value)}
                    placeholder={presets.messagePlaceholder}
                    className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/40 text-xs text-[#513729] placeholder:text-[#513729]/40 focus:outline-none focus:border-[#C58B55] focus:bg-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sidebar-custom-note"
                    className="block text-xs font-semibold text-[#513729]/85 mb-1"
                  >
                    {presets.noteLabel}
                  </label>
                  <input
                    id="sidebar-custom-note"
                    type="text"
                    maxLength={240}
                    value={specialNote}
                    onChange={(e) => setSpecialNote(e.target.value)}
                    placeholder={presets.notePlaceholder}
                    className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/40 text-xs text-[#513729] placeholder:text-[#513729]/40 focus:outline-none focus:border-[#C58B55] focus:bg-white"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right: Live Price, Discount Preview & Cart Summary */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white border border-[#EADCCB] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-semibold text-[#513729] inline-flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#C58B55]" />
                  Live Price &amp; Summary
                </h3>
                <div className="inline-flex items-center border border-[#EADCCB] rounded-xl bg-[#FFF8EF]">
                  <button
                    type="button"
                    disabled={outOfStock || quantity <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="w-8 h-8 flex items-center justify-center text-[#513729] disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-8 text-center font-mono-num text-xs font-semibold text-[#513729]">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    disabled={outOfStock || quantity >= maxQty}
                    onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                    aria-label="Increase quantity"
                    className="w-8 h-8 flex items-center justify-center text-[#513729] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] space-y-1.5 text-xs">
                <div className="flex justify-between text-[#513729]/75">
                  <span>Base Price</span>
                  <span className="font-mono-num font-medium">{formatPKR(basePrice)}</span>
                </div>
                {pricingResult.chargeBreakdown.map((charge) => (
                  <div key={charge.label} className="flex justify-between text-[#9A5F2C]">
                    <span className="truncate pr-2">+ {charge.label}</span>
                    <span className="font-mono-num shrink-0">+{formatPKR(charge.amount)}</span>
                  </div>
                ))}
                <div className="pt-1.5 border-t border-[#EADCCB] flex justify-between font-semibold text-[#513729]">
                  <span>Customized Unit Price</span>
                  <span className="font-mono-num">{formatPKR(customizedUnitPrice)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-[#513729]">
                  <span>Item Total ({quantity}×)</span>
                  <span className="font-mono-num">{formatPKR(itemLineTotal)}</span>
                </div>
              </div>

              {/* Active / Preview Discounts */}
              {isAuthenticatedCustomer ? (
                <div className="p-3 rounded-xl bg-[#16A34A]/10 border border-[#16A34A]/25 text-xs text-[#16A34A] space-y-1">
                  <div className="flex items-center justify-between font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5" />
                      {SIGN_IN_DISCOUNT_PERCENT}% Sign-In Discount (With Cart)
                    </span>
                    <span className="font-mono-num">
                      - {formatPKR(projectedPricing.signInDiscountAmount)}
                    </span>
                  </div>
                  {projectedPricing.qualifiesForDiscount ? (
                    <div className="flex items-center justify-between font-semibold">
                      <span>+{ORDER_AUTO_DISCOUNT_PERCENT}% Order Rs. {ORDER_DISCOUNT_THRESHOLD_PKR.toLocaleString()}+ Bonus</span>
                      <span className="font-mono-num">
                        - {formatPKR(projectedPricing.thresholdDiscountAmount)}
                      </span>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#15803d]">
                      Add {formatPKR(projectedPricing.remainingForDiscount)} more to also unlock the extra {ORDER_AUTO_DISCOUNT_PERCENT}% discount.
                    </p>
                  )}
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] text-xs text-[#513729]/85 flex items-center justify-between gap-2">
                  <span>
                    Sign in to save{' '}
                    <strong className="font-mono-num text-[#16A34A]">
                      {formatPKR(signInPreviewPricing.signInDiscountAmount)}
                    </strong>{' '}
                    ({SIGN_IN_DISCOUNT_PERCENT}% off) on this item!
                  </span>
                  <Link
                    to="/login"
                    className="px-2.5 py-1 rounded-lg bg-[#513729] text-white text-[11px] font-semibold hover:bg-[#3e291e] shrink-0"
                  >
                    Sign In
                  </Link>
                </div>
              )}

              {activeCustomization && (
                <div>
                  <span className="text-[11px] font-semibold text-[#513729]/75 block mb-1">
                    Preview Saved to Order (Visible to Admin &amp; Kitchen)
                  </span>
                  <ItemCustomizationSummary
                    customization={activeCustomization}
                    unitPrice={customizedUnitPrice}
                    baseUnitPrice={basePrice}
                    variant="customer"
                  />
                </div>
              )}

              <button
                type="button"
                disabled={outOfStock}
                onClick={handleAddToCart}
                className="w-full py-3 px-4 rounded-xl bg-[#513729] text-white text-sm font-semibold hover:bg-[#3e291e] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                {outOfStock
                  ? 'Currently Out of Stock'
                  : `Add Customized Item to Cart · ${formatPKR(itemLineTotal)}`}
              </button>

              {itemCount > 0 && (
                <Link
                  to="/cart"
                  className="w-full py-2.5 px-4 rounded-xl bg-[#C58B55] text-white text-xs font-semibold hover:bg-[#b57a44] transition-colors inline-flex items-center justify-center gap-2"
                >
                  <span>Proceed to Cart &amp; Checkout ({itemCount})</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>

            {/* Current Cart Customizations Preview */}
            {cartItems.length > 0 && (
              <div className="bg-white border border-[#EADCCB] rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-sm font-semibold text-[#513729]">
                    In Your Cart ({itemCount})
                  </h4>
                  <Link to="/cart" className="text-xs font-semibold text-[#C58B55] hover:underline">
                    Open Cart
                  </Link>
                </div>

                <div className="divide-y divide-[#EADCCB] max-h-72 overflow-y-auto pr-1">
                  {cartItems.map((cItem) => {
                    const cleanCustom = sanitizeCustomization(cItem.customization);
                    return (
                      <div key={cItem.cartItemId} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-[#513729] truncate">
                            <span className="font-mono-num text-[#C58B55] mr-1">{cItem.quantity}×</span>
                            {cItem.name}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono-num font-semibold text-[#513729]">
                              {formatPKR(cItem.unitPrice * cItem.quantity)}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeItem(cItem.cartItemId)}
                              aria-label={`Remove ${cItem.name}`}
                              className="text-[#513729]/45 hover:text-[#DC2626] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <ItemCustomizationSummary
                          customization={cleanCustom}
                          unitPrice={cItem.unitPrice}
                          baseUnitPrice={cItem.baseUnitPrice}
                          variant="customer"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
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
