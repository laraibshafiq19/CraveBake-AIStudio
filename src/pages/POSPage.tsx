import React, { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, Search, ShoppingBag, Trash2 } from 'lucide-react';
import { useBakeryData } from '../context/BakeryDataContext';
import { PaymentMethod, Product, Sale, SaleItem } from '../types/bakery';
import { formatPKRDecimal, formatReadableError } from '../utils/formatters';
import { BakeryImage } from '../components/BakeryImage';
import { ReceiptModal } from '../components/ReceiptModal';
import {
  ALL_PRODUCTS_TAB,
  buildStorefrontCategoryList,
  matchesStorefrontCategory,
} from '../utils/catalogCategories';
import { ORDER_AUTO_DISCOUNT_PERCENT, ORDER_DISCOUNT_THRESHOLD_PKR } from '../utils/orderPricing';

interface CartLine {
  product: Product;
  quantity: number;
}

export const POSPage: React.FC = () => {
  const { products, categories, customers, settings, completeSale } = useBakeryData();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>(ALL_PRODUCTS_TAB);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [discountInput, setDiscountInput] = useState<string>('0');
  const [discountType, setDiscountType] = useState<'PKR' | '%'>('PKR');
  const [manualDiscountEdited, setManualDiscountEdited] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [processing, setProcessing] = useState(false);
  const [completedReceipt, setCompletedReceipt] = useState<Sale | null>(null);
  const [posNotice, setPosNotice] = useState<string | null>(null);

  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

  const categoryTabs = useMemo(() => {
    const list = buildStorefrontCategoryList(activeProducts, categories);
    return list.filter((c) => c.name === ALL_PRODUCTS_TAB || c.count > 0).map((c) => c.name);
  }, [activeProducts, categories]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeProducts.filter((p) => {
      const matchesCat = matchesStorefrontCategory(p, selectedCategory, categories);
      const matchesQuery =
        !q ||
        (p.name || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [activeProducts, categories, selectedCategory, search]);

  const addToCart = (product: Product) => {
    setPosNotice(null);
    if (product.stockQuantity <= 0) {
      setPosNotice(`"${product.name}" is currently out of stock.`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stockQuantity) {
          setPosNotice(`Maximum available stock (${product.stockQuantity}) reached for ${product.name}.`);
          return prev;
        }
        return prev.map((c) => (c.product.id === product.id ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.product.id !== productId) return c;
          const next = c.quantity + delta;
          if (next <= 0) return null;
          if (next > c.product.stockQuantity) {
            setPosNotice(`Only ${c.product.stockQuantity} unit(s) in stock.`);
            return c;
          }
          return { ...c, quantity: next };
        })
        .filter((x): x is CartLine => x !== null)
    );
  };

  const removeLine = (productId: string) => {
    setCart((prev) => prev.filter((c) => c.product.id !== productId));
  };

  const subtotal = useMemo(
    () => cart.reduce((acc, line) => acc + line.product.sellingPrice * line.quantity, 0),
    [cart]
  );

  useEffect(() => {
    if (cart.length === 0) {
      setManualDiscountEdited(false);
      setDiscountInput('0');
      return;
    }
    if (!manualDiscountEdited) {
      if (subtotal >= ORDER_DISCOUNT_THRESHOLD_PKR) {
        setDiscountType('%');
        setDiscountInput(String(ORDER_AUTO_DISCOUNT_PERCENT));
      } else {
        setDiscountInput('0');
      }
    }
  }, [cart.length, subtotal, manualDiscountEdited]);

  const discountAmount = useMemo(() => {
    const raw = Math.max(0, Number(discountInput) || 0);
    if (discountType === '%') {
      return Math.min(subtotal, (subtotal * Math.min(100, raw)) / 100);
    }
    return Math.min(subtotal, raw);
  }, [subtotal, discountInput, discountType]);

  const taxableBase = Math.max(0, subtotal - discountAmount);
  const taxAmount = (taxableBase * (settings.taxRate || 0)) / 100;
  const grandTotal = taxableBase + taxAmount;

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    setProcessing(true);
    setPosNotice(null);
    try {
      const saleItems: SaleItem[] = cart.map((c) => ({
        productId: c.product.id,
        name: c.product.name,
        sku: c.product.sku,
        quantity: c.quantity,
        unitPrice: c.product.sellingPrice,
        costPrice: c.product.costPrice,
        lineTotal: c.product.sellingPrice * c.quantity,
      }));
      const customer = customers.find((c) => c.id === selectedCustomerId);
      const sale = await completeSale({
        items: saleItems,
        subtotal,
        discount: discountAmount,
        taxRate: settings.taxRate || 0,
        taxAmount,
        grandTotal,
        paymentMethod,
        customerId: customer?.id,
        customerName: customer?.name || 'Walk-in Customer',
      });
      setCompletedReceipt(sale);
      setCart([]);
      setManualDiscountEdited(false);
      setDiscountInput('0');
      setSelectedCustomerId('');
    } catch (err) {
      setPosNotice(formatReadableError(err, 'Unable to complete sale.'));
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Catalog Search, Filters & Product Grid */}
      <div className="lg:col-span-8 space-y-4">
        <div className="bg-white border border-[#EADCCB] rounded-2xl p-4 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-[#513729]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search bakery items by name, SKU or category..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/60 text-sm text-[#513729] focus:outline-none focus:border-[#C58B55]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {categoryTabs.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#513729] text-white'
                    : 'bg-[#FFF8EF] text-[#513729]/80 border border-[#EADCCB] hover:bg-[#EADCCB]/40'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {posNotice && (
          <div className="p-3 rounded-xl bg-[#D97706]/10 border border-[#D97706]/30 text-xs font-medium text-[#D97706]">
            {posNotice}
          </div>
        )}

        {filteredProducts.length === 0 ? (
          <div className="bg-white border border-[#EADCCB] rounded-2xl p-12 text-center">
            <ShoppingBag className="w-8 h-8 text-[#C58B55] mx-auto mb-2" />
            <p className="text-sm font-medium text-[#513729]">No matching bakery products found</p>
            <p className="text-xs text-[#513729]/65 mt-1">Adjust your category filter or add products in Products.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredProducts.map((product) => {
              const outOfStock = product.stockQuantity <= 0;
              const lowStock = product.stockQuantity > 0 && product.stockQuantity <= product.lowStockThreshold;
              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => addToCart(product)}
                  className={`text-left bg-white border border-[#EADCCB] rounded-2xl overflow-hidden transition-transform duration-150 ${
                    outOfStock ? 'opacity-60 cursor-not-allowed' : 'hover:-translate-y-0.5 hover:border-[#C58B55] cursor-pointer'
                  }`}
                >
                  <BakeryImage src={product.imageUrl} alt={product.name} className="w-full h-36" />
                  <div className="p-4">
                    <p className="text-xs text-[#513729]/60 mb-1">
                      {product.category} · {product.sku}
                    </p>
                    <h3 className="text-sm font-semibold text-[#513729] line-clamp-1">{product.name}</h3>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="font-mono-num text-base font-bold text-[#513729]">
                        {formatPKRDecimal(product.sellingPrice)}
                      </span>
                      <span
                        className={`text-[11px] font-medium ${
                          outOfStock
                            ? 'text-[#DC2626]'
                            : lowStock
                              ? 'text-[#D97706]'
                              : 'text-[#16A34A]'
                        }`}
                      >
                        {outOfStock ? 'Out of stock' : `${product.stockQuantity} in stock`}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: POS Cart & Checkout */}
      <div className="lg:col-span-4 bg-white border border-[#EADCCB] rounded-2xl p-5 sticky top-20 space-y-4">
        <div className="flex items-center justify-between border-b border-[#EADCCB] pb-3">
          <h2 className="font-display text-lg font-semibold text-[#513729]">Current Order</h2>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => setCart([])}
              className="text-xs text-[#DC2626] hover:underline cursor-pointer"
            >
              Clear cart
            </button>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-[#513729]/75 mb-1">Customer (Optional)</label>
          <select
            value={selectedCustomerId}
            onChange={(e) => setSelectedCustomerId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/60 text-xs text-[#513729] focus:outline-none focus:border-[#C58B55]"
          >
            <option value="">Walk-in Customer</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.phone})
              </option>
            ))}
          </select>
        </div>

        {cart.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#513729]/60 border-y border-dashed border-[#EADCCB]">
            Tap any bakery item on the left to add it to the bill.
          </div>
        ) : (
          <div className="max-h-72 overflow-y-auto divide-y divide-[#EADCCB]/70 border-y border-[#EADCCB]">
            {cart.map((line) => (
              <div key={line.product.id} className="py-3 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#513729] truncate">{line.product.name}</p>
                  <p className="text-[11px] text-[#513729]/60 font-mono-num">
                    {formatPKRDecimal(line.product.sellingPrice)} × {line.quantity}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateQty(line.product.id, -1)}
                    className="w-7 h-7 rounded-lg border border-[#EADCCB] flex items-center justify-center text-[#513729] hover:bg-[#FFF8EF] cursor-pointer"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-6 text-center text-xs font-mono-num font-semibold">{line.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateQty(line.product.id, 1)}
                    className="w-7 h-7 rounded-lg border border-[#EADCCB] flex items-center justify-center text-[#513729] hover:bg-[#FFF8EF] cursor-pointer"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeLine(line.product.id)}
                    className="p-1.5 text-[#DC2626]/80 hover:text-[#DC2626] cursor-pointer"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Discount & Payment Controls */}
        <div className="space-y-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-[#513729]/75">Discount</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  value={discountInput}
                  onChange={(e) => {
                    setManualDiscountEdited(true);
                    setDiscountInput(e.target.value);
                  }}
                  className="w-24 px-2.5 py-1.5 rounded-lg border border-[#EADCCB] text-right text-xs font-mono-num text-[#513729] focus:outline-none focus:border-[#C58B55]"
                />
                <div className="flex rounded-lg border border-[#EADCCB] overflow-hidden text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setManualDiscountEdited(true);
                      setDiscountType('PKR');
                    }}
                    className={`px-2 py-1.5 cursor-pointer ${discountType === 'PKR' ? 'bg-[#513729] text-white' : 'bg-[#FFF8EF] text-[#513729]'}`}
                  >
                    PKR
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setManualDiscountEdited(true);
                      setDiscountType('%');
                    }}
                    className={`px-2 py-1.5 cursor-pointer ${discountType === '%' ? 'bg-[#513729] text-white' : 'bg-[#FFF8EF] text-[#513729]'}`}
                  >
                    %
                  </button>
                </div>
              </div>
            </div>
            {subtotal >= ORDER_DISCOUNT_THRESHOLD_PKR && (
              <div className="flex items-center justify-between text-[11px] text-[#16A34A]">
                <span>
                  {!manualDiscountEdited
                    ? `Auto 5% discount applied (Rs. ${ORDER_DISCOUNT_THRESHOLD_PKR.toLocaleString()}+)`
                    : `Qualifies for 5% discount (Rs. ${ORDER_DISCOUNT_THRESHOLD_PKR.toLocaleString()}+)`}
                </span>
                {manualDiscountEdited && (
                  <button
                    type="button"
                    onClick={() => {
                      setManualDiscountEdited(false);
                      setDiscountType('%');
                      setDiscountInput(String(ORDER_AUTO_DISCOUNT_PERCENT));
                    }}
                    className="font-semibold underline cursor-pointer"
                  >
                    Apply 5%
                  </button>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#513729]/75 mb-1.5">Payment Method</label>
            <div className="grid grid-cols-2 gap-1.5">
              {(['Cash', 'Card', 'Online / JazzCash / EasyPaisa', 'Other'] as PaymentMethod[]).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`py-2 px-2.5 rounded-xl text-xs font-medium border transition-colors truncate cursor-pointer ${
                    paymentMethod === method
                      ? 'bg-[#513729] text-white border-[#513729]'
                      : 'bg-[#FFF8EF]/60 text-[#513729] border-[#EADCCB] hover:bg-[#EADCCB]/40'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Totals Breakdown */}
        <div className="pt-3 border-t border-[#EADCCB] space-y-1.5 text-xs">
          <div className="flex justify-between text-[#513729]/75">
            <span>Subtotal</span>
            <span className="font-mono-num">{formatPKRDecimal(subtotal)}</span>
          </div>
          {discountAmount > 0 && (
            <div className="flex justify-between text-[#16A34A]">
              <span>Discount</span>
              <span className="font-mono-num">- {formatPKRDecimal(discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between text-[#513729]/75">
            <span>
              {settings.taxLabel || 'Tax'} ({settings.taxRate}%)
            </span>
            <span className="font-mono-num">{formatPKRDecimal(taxAmount)}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-[#EADCCB] text-base font-bold text-[#513729]">
            <span>Grand Total</span>
            <span className="font-mono-num">{formatPKRDecimal(grandTotal)}</span>
          </div>
        </div>

        <button
          type="button"
          disabled={cart.length === 0 || processing}
          onClick={handleCheckout}
          className="w-full py-3 px-4 rounded-xl bg-[#C58B55] hover:bg-[#b07946] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          {processing ? 'Completing Sale...' : `Complete Sale · ${formatPKRDecimal(grandTotal)}`}
        </button>
      </div>

      <ReceiptModal
        sale={completedReceipt}
        settings={settings}
        onClose={() => setCompletedReceipt(null)}
      />
    </div>
  );
};
