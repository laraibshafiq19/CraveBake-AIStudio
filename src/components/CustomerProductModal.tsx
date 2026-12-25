import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Minus,
  Plus,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
  Tag,
  X,
} from 'lucide-react';
import { ItemCustomization, Product } from '../types/bakery';
import { BakeryImage } from './BakeryImage';
import { formatPKR } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import {
  calculateCustomizationPricing,
  CustomizationChoice,
  getCustomizationPresetsForCategory,
  QUICK_CUSTOMIZATION_CHANGE_SUGGESTIONS,
  sanitizeCustomization,
} from '../utils/itemCustomization';
import { ORDER_DISCOUNT_THRESHOLD_PKR, SIGN_IN_DISCOUNT_PERCENT } from '../utils/orderPricing';

interface CustomerProductModalProps {
  product: Product | null;
  onClose: () => void;
  initialCustomization?: ItemCustomization;
  editMode?: boolean;
  onSaveCustomization?: (customization?: ItemCustomization) => void;
}

export const CustomerProductModal: React.FC<CustomerProductModalProps> = ({
  product,
  onClose,
  initialCustomization,
  editMode = false,
  onSaveCustomization,
}) => {
  const { profile, firebaseUser, needsEmailVerification } = useAuth();
  const { addItem, itemCount } = useCart();
  const isSignedInCustomer = Boolean(
    profile && firebaseUser?.emailVerified && !needsEmailVerification && profile.role === 'customer'
  );
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const presets = useMemo(
    () => getCustomizationPresetsForCategory(product?.category, product?.name),
    [product?.category, product?.name]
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

  const resetToDefaults = (nextPresets = presets) => {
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
    setQuantity(1);
    setAddedFeedback(false);
    const nextPresets = getCustomizationPresetsForCategory(product?.category, product?.name);
    setPortionSize(initialCustomization?.portionSize || nextPresets.portions[0]?.label || '');
    setFlavorOrFilling(
      initialCustomization?.flavorOrFilling || nextPresets.flavors[0]?.label || ''
    );
    setCreamType(initialCustomization?.creamType || nextPresets.creams[0]?.label || '');
    setCakeDesign(initialCustomization?.cakeDesign || nextPresets.designs[0]?.label || '');
    setSelectedToppings(
      Array.isArray(initialCustomization?.toppings) ? initialCustomization.toppings : []
    );
    setRequestedChanges(
      Array.isArray(initialCustomization?.requestedChanges)
        ? initialCustomization.requestedChanges
        : []
    );
    setChangeDraft('');
    setPackagingOption(
      initialCustomization?.packagingOption || nextPresets.packagingOptions[0]?.label || ''
    );
    setSweetnessOrDietary(
      initialCustomization?.sweetnessOrDietary || nextPresets.dietaryOptions[0]?.label || ''
    );
    setCustomMessage(initialCustomization?.customMessage || '');
    setSpecialNote(initialCustomization?.specialNote || '');
  }, [product?.id, product?.category, product?.name, initialCustomization]);

  const pricingResult = useMemo(
    () =>
      calculateCustomizationPricing(
        product?.category,
        {
          portionSize,
          flavorOrFilling,
          creamType,
          cakeDesign,
          toppings: selectedToppings,
          packagingOption,
          sweetnessOrDietary,
          customMessage,
          specialNote,
        },
        product?.name
      ),
    [
      product?.category,
      product?.name,
      portionSize,
      flavorOrFilling,
      creamType,
      cakeDesign,
      selectedToppings,
      packagingOption,
      sweetnessOrDietary,
      customMessage,
      specialNote,
    ]
  );

  if (!product) return null;

  const outOfStock = product.stockQuantity <= 0;
  const maxQty = Math.max(1, product.stockQuantity);
  const basePrice = Math.max(0, Number(product.sellingPrice) || 0);
  const extraPrice = pricingResult.totalExtraPrice;
  const unitPrice = basePrice + extraPrice;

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

  const buildCustomization = (): ItemCustomization | undefined =>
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

  const activeCustomization = buildCustomization();

  const handleConfirm = () => {
    if (outOfStock && !editMode) return;
    const customization = buildCustomization();
    if (editMode && onSaveCustomization) {
      onSaveCustomization(customization);
      onClose();
      return;
    }
    addItem(product, quantity, customization);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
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
        <label className="block text-[11px] font-semibold text-[#513729]/85 mb-1.5">
          {label}
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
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
                className={`px-2.5 py-1.5 rounded-lg border text-left text-[11px] transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                  active
                    ? activeBg
                    : 'bg-white border-[#EADCCB] text-[#513729] hover:border-[#C58B55]'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                <span
                  className={`font-mono-num text-[10px] shrink-0 ${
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

  return (
    <div
      className="fixed inset-0 z-50 bg-[#513729]/60 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] bg-white border border-[#EADCCB] rounded-2xl overflow-hidden shadow-2xl grid md:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Image */}
        <div className="md:col-span-5 bg-[#FFF8EF] relative">
          <BakeryImage
            src={product.imageUrl}
            alt={product.name}
            className="w-full h-52 md:h-full min-h-[220px]"
          />
        </div>

        {/* Right Contiguous Purchase & Customization Module */}
        <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4 overflow-y-auto max-h-[92vh]">
          <div className="space-y-4">
            <div>
              <div className="flex items-start justify-between gap-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#C58B55]">
                  {product.category}
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close product details"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[#513729]/70 hover:bg-[#FFF8EF] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <h2 id="product-modal-title" className="font-display text-xl font-semibold text-[#513729] mt-1">
                {product.name}
              </h2>

              <p className="text-xs text-[#513729]/60 mt-1">
                SKU {product.sku} ·{' '}
                <span className={outOfStock ? 'text-[#DC2626] font-medium' : 'text-[#16A34A] font-medium'}>
                  {outOfStock ? 'Out of Stock' : `In Stock (${product.stockQuantity} available)`}
                </span>
              </p>

              <div className="flex flex-wrap items-baseline justify-between gap-2 mt-3">
                <p className="font-mono-num text-2xl font-bold text-[#513729]">
                  {formatPKR(unitPrice)}
                  {extraPrice > 0 && (
                    <span className="text-xs font-normal text-[#C58B55] ml-2">
                      (Base {formatPKR(basePrice)} + {formatPKR(extraPrice)})
                    </span>
                  )}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#16A34A] bg-[#16A34A]/10 px-2 py-0.5 rounded-lg">
                    <Tag className="w-3 h-3" />
                    {isSignedInCustomer
                      ? `${SIGN_IN_DISCOUNT_PERCENT}% Sign-In Discount Active`
                      : `Sign In for ${SIGN_IN_DISCOUNT_PERCENT}% Off`}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9A5F2C] bg-[#C58B55]/15 px-2 py-0.5 rounded-lg">
                    +5% Off Rs. {ORDER_DISCOUNT_THRESHOLD_PKR.toLocaleString()}+
                  </span>
                </div>
              </div>

              <p className="text-xs text-[#513729]/75 leading-relaxed mt-2">
                {product.description?.trim()
                  ? product.description
                  : 'Prepared fresh daily in our Gulberg III kitchen using cultured butter, fine flour, and traditional recipes. Packed safely for delivery or counter pickup.'}
              </p>
            </div>

            {/* Customer Item Customization Controls */}
            <div className="p-3.5 rounded-xl bg-[#FFF8EF]/85 border border-[#EADCCB] space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#513729] inline-flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#C58B55]" />
                  {presets.categoryType === 'cake'
                    ? 'Customize Your Cake'
                    : presets.categoryType === 'mithai'
                      ? 'Customize Your Mithai / Sweets'
                      : 'Customize Your Bakery Item'}
                </span>
                {activeCustomization ? (
                  <button
                    type="button"
                    onClick={() => resetToDefaults()}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#C58B55] hover:text-[#513729] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                ) : (
                  <span className="text-[10px] text-[#513729]/60">Live price updates</span>
                )}
              </div>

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

              {/* Multi-Select Toppings */}
              {presets.toppings.length > 0 && (
                <div>
                  <label className="block text-[11px] font-semibold text-[#513729]/85 mb-1.5">
                    {presets.toppingsLabel}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {presets.toppings.map((topping) => {
                      const checked = selectedToppings.includes(topping.label);
                      return (
                        <button
                          key={topping.label}
                          type="button"
                          onClick={() => toggleTopping(topping.label)}
                          aria-pressed={checked}
                          className={`px-2.5 py-1.5 rounded-lg border text-left text-[11px] transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                            checked
                              ? 'bg-[#513729] border-[#513729] text-white font-semibold'
                              : 'bg-white border-[#EADCCB] text-[#513729] hover:border-[#C58B55]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5 min-w-0">
                            <span
                              className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 border ${
                                checked
                                  ? 'bg-[#C58B55] border-[#C58B55] text-white'
                                  : 'border-[#C58B55]/60 bg-[#FFF8EF]'
                              }`}
                            >
                              {checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </span>
                            <span className="truncate">{topping.label}</span>
                          </span>
                          <span
                            className={`font-mono-num text-[10px] shrink-0 ${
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

              {/* Explicit Customer Additions & Custom Changes */}
              <div className="space-y-2 pt-1">
                <label
                  htmlFor="custom-item-add-change"
                  className="block text-[11px] font-semibold text-[#513729]/85"
                >
                  Add Custom Changes / Extra Items to Request
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="custom-item-add-change"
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
                    placeholder="e.g., Extra chocolate drizzle, name in gold icing..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#EADCCB] bg-white text-xs text-[#513729] placeholder:text-[#513729]/40 focus:outline-none focus:border-[#C58B55]"
                  />
                  <button
                    type="button"
                    disabled={!changeDraft.trim()}
                    onClick={() => {
                      addRequestedChange(changeDraft);
                      setChangeDraft('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#513729] text-white text-[11px] font-semibold hover:bg-[#3e291e] disabled:opacity-45 transition-colors cursor-pointer shrink-0 inline-flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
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
                        className={`px-2 py-1 rounded-lg border text-[10px] font-medium transition-colors cursor-pointer ${
                          alreadyAdded
                            ? 'bg-[#C58B55] border-[#C58B55] text-white'
                            : 'bg-white border-[#EADCCB] text-[#513729]/80 hover:border-[#C58B55]'
                        }`}
                      >
                        {alreadyAdded ? `✓ ${suggestion}` : `+ ${suggestion}`}
                      </button>
                    );
                  })}
                </div>

                {requestedChanges.length > 0 && (
                  <div className="p-2 rounded-lg bg-white border border-[#EADCCB] space-y-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9A5F2C] block">
                      Added Requests ({requestedChanges.length})
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {requestedChanges.map((change) => (
                        <span
                          key={change}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FFF8EF] border border-[#EADCCB] text-[11px] font-medium text-[#513729]"
                        >
                          {change}
                          <button
                            type="button"
                            onClick={() => removeRequestedChange(change)}
                            aria-label={`Remove ${change}`}
                            className="text-[#513729]/55 hover:text-[#DC2626] cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2.5 pt-1">
                <div>
                  <label
                    htmlFor="custom-item-message"
                    className="block text-[11px] font-semibold text-[#513729]/85 mb-1"
                  >
                    {presets.messageLabel}
                  </label>
                  <input
                    id="custom-item-message"
                    type="text"
                    maxLength={120}
                    value={customMessage}
                    onChange={(e) => setCustomMessage(e.target.value)}
                    placeholder={presets.messagePlaceholder}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#EADCCB] bg-white text-xs text-[#513729] placeholder:text-[#513729]/40 focus:outline-none focus:border-[#C58B55]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="custom-item-note"
                    className="block text-[11px] font-semibold text-[#513729]/85 mb-1"
                  >
                    {presets.noteLabel}
                  </label>
                  <textarea
                    id="custom-item-note"
                    rows={2}
                    maxLength={240}
                    value={specialNote}
                    onChange={(e) => setSpecialNote(e.target.value)}
                    placeholder={presets.notePlaceholder}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#EADCCB] bg-white text-xs text-[#513729] placeholder:text-[#513729]/40 focus:outline-none focus:border-[#C58B55]"
                  />
                </div>
              </div>

              {/* Live Customization Price Breakdown */}
              <div className="p-2.5 rounded-lg bg-white border border-[#EADCCB] space-y-1 text-[11px]">
                <div className="flex justify-between text-[#513729]/75">
                  <span>Base Price</span>
                  <span className="font-mono-num font-medium">{formatPKR(basePrice)}</span>
                </div>
                {pricingResult.chargeBreakdown.map((charge) => (
                  <div
                    key={charge.label}
                    className="flex justify-between text-[#9A5F2C]"
                  >
                    <span className="truncate pr-2">+ {charge.label}</span>
                    <span className="font-mono-num shrink-0">+{formatPKR(charge.amount)}</span>
                  </div>
                ))}
                <div className="pt-1 border-t border-[#EADCCB] flex justify-between font-bold text-[#513729]">
                  <span>Customized Unit Price</span>
                  <span className="font-mono-num">{formatPKR(unitPrice)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-[#EADCCB]">
            {!editMode && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-[#513729]">Quantity</span>
                <div className="inline-flex items-center border border-[#EADCCB] rounded-xl bg-[#FFF8EF]">
                  <button
                    type="button"
                    disabled={outOfStock || quantity <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="w-9 h-9 flex items-center justify-center text-[#513729] disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-9 text-center font-mono-num text-sm font-semibold text-[#513729]">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    disabled={outOfStock || quantity >= maxQty}
                    onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                    aria-label="Increase quantity"
                    className="w-9 h-9 flex items-center justify-center text-[#513729] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={!editMode && outOfStock}
              onClick={handleConfirm}
              className="w-full py-2.5 px-4 rounded-xl bg-[#513729] text-white text-sm font-medium hover:bg-[#3e291e] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {addedFeedback ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
              {editMode
                ? `Save Customization · ${formatPKR(unitPrice)}`
                : outOfStock
                  ? 'Currently Out of Stock'
                  : addedFeedback
                    ? 'Added to Shopping Cart'
                    : `Add to Cart · ${formatPKR(unitPrice * quantity)}`}
            </button>

            {!editMode && itemCount > 0 && (
              <Link
                to="/cart"
                onClick={onClose}
                className="w-full py-2 px-4 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] text-[#513729] text-xs font-medium hover:border-[#C58B55] transition-colors inline-flex items-center justify-center gap-2"
              >
                View Shopping Cart ({itemCount})
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
