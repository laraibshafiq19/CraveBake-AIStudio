import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { ItemCustomization, Product } from '../types/bakery';
import { getCustomizationSignature, sanitizeCustomization } from '../utils/itemCustomization';

export interface CartItem {
  cartItemId: string;
  productId: string;
  name: string;
  sku: string;
  category: string;
  unitPrice: number;
  baseUnitPrice: number;
  imageUrl?: string;
  stockQuantity: number;
  quantity: number;
  customization?: ItemCustomization;
}

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  addItem: (product: Product, quantity?: number, customization?: ItemCustomization) => void;
  updateQuantity: (cartItemId: string, quantity: number) => void;
  updateItemCustomization: (cartItemId: string, customization?: ItemCustomization) => void;
  removeItem: (cartItemId: string) => void;
  clearCart: () => void;
}

const CART_STORAGE_KEY = 'cravebake_customer_cart_v1';

const CartContext = createContext<CartContextValue | null>(null);

function makeCartItemId(productId: string, customization?: ItemCustomization): string {
  return `${productId}::${getCustomizationSignature(customization)}`;
}

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is CartItem =>
          Boolean(
            item &&
              typeof item.productId === 'string' &&
              typeof item.name === 'string' &&
              typeof item.quantity === 'number' &&
              typeof item.unitPrice === 'number'
          )
      )
      .map((item) => {
        const cleanCustom = sanitizeCustomization(item.customization);
        const derivedBase =
          typeof item.baseUnitPrice === 'number' && item.baseUnitPrice >= 0
            ? item.baseUnitPrice
            : Math.max(0, item.unitPrice - (cleanCustom?.extraPrice || 0));
        return {
          ...item,
          baseUnitPrice: derivedBase,
          unitPrice: derivedBase + (cleanCustom?.extraPrice || 0),
          customization: cleanCustom,
          cartItemId: makeCartItemId(item.productId, cleanCustom),
        };
      });
  } catch {
    return [];
  }
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>(loadInitialCart);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  const addItem = (product: Product, quantity = 1, customization?: ItemCustomization) => {
    const qtyToAdd = Math.max(1, Math.floor(quantity));
    const cleanCustom = sanitizeCustomization(customization);
    const extraPrice = cleanCustom?.extraPrice || 0;
    const basePrice = Math.max(0, Number(product.sellingPrice) || 0);
    const effectiveUnitPrice = basePrice + extraPrice;
    const targetCartItemId = makeCartItemId(product.id, cleanCustom);

    setItems((prev) => {
      const existing = prev.find((i) => i.cartItemId === targetCartItemId);
      if (existing) {
        const nextQty = Math.min(Math.max(1, product.stockQuantity), existing.quantity + qtyToAdd);
        return prev.map((i) =>
          i.cartItemId === targetCartItemId
            ? {
                ...i,
                quantity: nextQty,
                baseUnitPrice: basePrice,
                unitPrice: effectiveUnitPrice,
                stockQuantity: product.stockQuantity,
                imageUrl: product.imageUrl,
                customization: cleanCustom,
              }
            : i
        );
      }
      return [
        ...prev,
        {
          cartItemId: targetCartItemId,
          productId: product.id,
          name: product.name,
          sku: product.sku,
          category: product.category,
          baseUnitPrice: basePrice,
          unitPrice: effectiveUnitPrice,
          imageUrl: product.imageUrl,
          stockQuantity: product.stockQuantity,
          quantity: Math.min(Math.max(1, product.stockQuantity), qtyToAdd),
          ...(cleanCustom ? { customization: cleanCustom } : {}),
        },
      ];
    });
  };

  const updateQuantity = (cartItemId: string, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) =>
        prev.filter((i) => i.cartItemId !== cartItemId && i.productId !== cartItemId)
      );
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.cartItemId === cartItemId || i.productId === cartItemId
          ? { ...i, quantity: Math.min(Math.max(1, i.stockQuantity || 99), Math.floor(quantity)) }
          : i
      )
    );
  };

  const updateItemCustomization = (cartItemId: string, customization?: ItemCustomization) => {
    const cleanCustom = sanitizeCustomization(customization);
    setItems((prev) => {
      const target = prev.find((i) => i.cartItemId === cartItemId);
      if (!target) return prev;
      const basePrice =
        typeof target.baseUnitPrice === 'number' && target.baseUnitPrice >= 0
          ? target.baseUnitPrice
          : Math.max(0, target.unitPrice - (target.customization?.extraPrice || 0));
      const nextUnitPrice = basePrice + (cleanCustom?.extraPrice || 0);
      const nextCartItemId = makeCartItemId(target.productId, cleanCustom);
      const duplicate = prev.find((i) => i.cartItemId === nextCartItemId && i.cartItemId !== cartItemId);

      if (duplicate) {
        const mergedQty = Math.min(Math.max(1, target.stockQuantity || 99), duplicate.quantity + target.quantity);
        return prev
          .filter((i) => i.cartItemId !== cartItemId)
          .map((i) =>
            i.cartItemId === nextCartItemId
              ? {
                  ...i,
                  quantity: mergedQty,
                  baseUnitPrice: basePrice,
                  unitPrice: nextUnitPrice,
                  customization: cleanCustom,
                }
              : i
          );
      }

      return prev.map((i) =>
        i.cartItemId === cartItemId
          ? {
              ...i,
              cartItemId: nextCartItemId,
              baseUnitPrice: basePrice,
              unitPrice: nextUnitPrice,
              customization: cleanCustom,
            }
          : i
      );
    });
  };

  const removeItem = (cartItemId: string) => {
    setItems((prev) =>
      prev.filter((i) => i.cartItemId !== cartItemId && i.productId !== cartItemId)
    );
  };

  const clearCart = () => {
    setItems([]);
  };

  const itemCount = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);
  const subtotal = useMemo(() => items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0), [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        itemCount,
        subtotal,
        addItem,
        updateQuantity,
        updateItemCustomization,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
