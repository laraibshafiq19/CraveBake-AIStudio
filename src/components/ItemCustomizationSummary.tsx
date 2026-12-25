import React from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { ItemCustomization } from '../types/bakery';
import { formatPKR } from '../utils/formatters';
import {
  getCustomizationDetailsList,
  sanitizeCustomization,
} from '../utils/itemCustomization';

interface ItemCustomizationSummaryProps {
  customization?: ItemCustomization;
  unitPrice?: number;
  baseUnitPrice?: number;
  variant?: 'customer' | 'kitchen' | 'admin';
}

export const ItemCustomizationSummary: React.FC<ItemCustomizationSummaryProps> = ({
  customization,
  unitPrice,
  baseUnitPrice,
  variant = 'customer',
}) => {
  const clean = sanitizeCustomization(customization);
  const details = getCustomizationDetailsList(clean);
  if (!clean || details.length === 0) return null;

  const extra = clean.extraPrice || 0;
  const derivedBase =
    typeof baseUnitPrice === 'number'
      ? baseUnitPrice
      : typeof unitPrice === 'number' && extra > 0
        ? Math.max(0, unitPrice - extra)
        : undefined;

  const isKitchen = variant === 'kitchen';

  return (
    <div
      className={`mt-2 rounded-xl border p-2.5 space-y-1.5 text-[11px] ${
        isKitchen
          ? 'bg-white border-[#C58B55]/50 shadow-2xs'
          : 'bg-[#FFF8EF]/85 border-[#EADCCB]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[#EADCCB]/70">
        <span className="inline-flex items-center gap-1 font-semibold text-[#9A5F2C] uppercase tracking-wider text-[10px]">
          <SlidersHorizontal className="w-3 h-3 text-[#C58B55]" />
          {clean.categoryType === 'cake' ? 'Custom Cake Specs' : 'Customized Item'}
        </span>
        {extra > 0 && (
          <span className="font-mono-num text-[10px] font-semibold text-[#513729] bg-[#EADCCB]/50 px-1.5 py-0.5 rounded">
            {derivedBase !== undefined
              ? `Base ${formatPKR(derivedBase)} + ${formatPKR(extra)} custom`
              : `+${formatPKR(extra)} customization`}
          </span>
        )}
      </div>

      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1">
        {details.map((row) => (
          <div
            key={`${row.label}_${row.value}`}
            className={
              row.label === 'Toppings' ||
              row.label === 'Added Changes' ||
              row.label === 'Text on Cake' ||
              row.label === 'Gift Message' ||
              row.label === 'Instructions'
                ? 'sm:col-span-2'
                : ''
            }
          >
            <dt className="inline font-semibold text-[#513729]/70 mr-1">{row.label}:</dt>
            <dd
              className={`inline ${
                row.label === 'Added Changes'
                  ? 'font-semibold text-[#9A5F2C]'
                  : row.label === 'Instructions' || row.label === 'Text on Cake'
                    ? 'font-semibold text-[#513729]'
                    : 'text-[#513729]'
              }`}
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
};
