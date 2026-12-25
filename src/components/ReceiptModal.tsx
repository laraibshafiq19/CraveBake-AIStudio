import React from 'react';
import { Printer, X } from 'lucide-react';
import { BakerySettings, Sale } from '../types/bakery';
import { formatDateTime, formatPKRDecimal } from '../utils/formatters';

interface ReceiptModalProps {
  sale: Sale | null;
  settings: BakerySettings;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ sale, settings, onClose }) => {
  if (!sale) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#513729]/50 flex items-center justify-center p-4">
      <div className="bg-white border border-[#EADCCB] rounded-2xl max-w-md w-full overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EADCCB] flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-[#513729]">Sales Receipt</h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-lg bg-[#513729] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#3f2a1f] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Receipt
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#513729]/60 hover:bg-[#FFF8EF] cursor-pointer"
              aria-label="Close receipt"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div id="cravebake-printable-receipt" className="p-6 text-[#513729] text-xs space-y-4">
          <div className="text-center border-b border-dashed border-[#EADCCB] pb-3">
            <p className="font-display text-lg font-bold tracking-wide">{settings.bakeryName}</p>
            {settings.receiptHeader && <p className="text-[11px] text-[#513729]/75 mt-0.5">{settings.receiptHeader}</p>}
            {settings.phone && <p className="text-[11px] text-[#513729]/75">{settings.phone}</p>}
          </div>

          <div className="grid grid-cols-2 gap-y-1 text-[11px] border-b border-dashed border-[#EADCCB] pb-3">
            <span className="text-[#513729]/70">Receipt #:</span>
            <span className="text-right font-mono-num font-medium">{sale.receiptNumber}</span>
            <span className="text-[#513729]/70">Date:</span>
            <span className="text-right">{formatDateTime(sale.createdAt)}</span>
            <span className="text-[#513729]/70">Customer:</span>
            <span className="text-right">{sale.customerName || 'Walk-in Customer'}</span>
            <span className="text-[#513729]/70">Cashier:</span>
            <span className="text-right">{sale.cashierName}</span>
            <span className="text-[#513729]/70">Payment:</span>
            <span className="text-right">{sale.paymentMethod}</span>
          </div>

          <div className="border-b border-dashed border-[#EADCCB] pb-3">
            <div className="grid grid-cols-12 font-semibold pb-1.5 border-b border-[#EADCCB]/60">
              <span className="col-span-6">Item</span>
              <span className="col-span-2 text-right">Qty</span>
              <span className="col-span-4 text-right">Amount</span>
            </div>
            <div className="divide-y divide-[#EADCCB]/40">
              {sale.items.map((item, idx) => (
                <div key={`${item.productId}_${idx}`} className="grid grid-cols-12 py-1.5 items-center">
                  <div className="col-span-6 pr-2">
                    <p className="font-medium leading-snug">{item.name}</p>
                    <p className="text-[10px] text-[#513729]/60 font-mono-num">
                      {formatPKRDecimal(item.unitPrice)} each
                    </p>
                  </div>
                  <span className="col-span-2 text-right font-mono-num">{item.quantity}</span>
                  <span className="col-span-4 text-right font-mono-num font-medium">
                    {formatPKRDecimal(item.lineTotal)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-[#513729]/75">Subtotal</span>
              <span className="font-mono-num">{formatPKRDecimal(sale.subtotal)}</span>
            </div>
            {sale.discount > 0 && (
              <div className="flex justify-between text-[#16A34A]">
                <span>Discount</span>
                <span className="font-mono-num">- {formatPKRDecimal(sale.discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#513729]/75">
                {settings.taxLabel || 'Tax'} ({sale.taxRate}%)
              </span>
              <span className="font-mono-num">{formatPKRDecimal(sale.taxAmount)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#EADCCB] text-sm font-bold">
              <span>Grand Total</span>
              <span className="font-mono-num">{formatPKRDecimal(sale.grandTotal)}</span>
            </div>
          </div>

          {settings.receiptFooter && (
            <p className="text-center text-[11px] text-[#513729]/70 pt-3 border-t border-dashed border-[#EADCCB]">
              {settings.receiptFooter}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
