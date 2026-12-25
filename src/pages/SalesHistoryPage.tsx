import React, { useMemo, useState } from 'react';
import { Printer, RotateCcw, Search, X } from 'lucide-react';
import { useBakeryData } from '../context/BakeryDataContext';
import { useAuth } from '../context/AuthContext';
import { Sale } from '../types/bakery';
import { formatDateTime, formatPKRDecimal, formatReadableError, toDateObject } from '../utils/formatters';
import { ReceiptModal } from '../components/ReceiptModal';

export const SalesHistoryPage: React.FC = () => {
  const { sales, settings, refundSale } = useBakeryData();
  const { isAdmin } = useAuth();
  const [queryText, setQueryText] = useState('');
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [refundingId, setRefundingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleRefund = async (saleId: string) => {
    if (refundingId) return;
    setActionError(null);
    setRefundingId(saleId);
    try {
      await refundSale(saleId);
    } catch (err) {
      setActionError(formatReadableError(err, 'Unable to process refund.'));
    } finally {
      setRefundingId(null);
    }
  };

  const filteredSales = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return [...sales]
      .sort((a, b) => toDateObject(b.createdAt).getTime() - toDateObject(a.createdAt).getTime())
      .filter((s) => {
        if (!q) return true;
        return (
          (s.receiptNumber || '').toLowerCase().includes(q) ||
          (s.customerName || '').toLowerCase().includes(q) ||
          (s.paymentMethod || '').toLowerCase().includes(q) ||
          (s.cashierName || '').toLowerCase().includes(q)
        );
      });
  }, [sales, queryText]);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#EADCCB] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-[#513729]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search by receipt #, customer, cashier or payment method..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/60 text-sm text-[#513729] focus:outline-none focus:border-[#C58B55]"
          />
        </div>
        <div className="text-xs text-[#513729]/75 font-mono-num">
          {filteredSales.length} transaction(s)
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="px-4 py-2.5 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#DC2626] flex items-center justify-between gap-3"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-[#DC2626]/70 hover:text-[#DC2626] cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="bg-white border border-[#EADCCB] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#EADCCB] bg-[#FFF8EF]/60 text-xs text-[#513729]/70">
                <th className="py-3 px-4 font-medium">Receipt #</th>
                <th className="py-3 px-4 font-medium">Date & Time</th>
                <th className="py-3 px-4 font-medium">Customer</th>
                <th className="py-3 px-4 font-medium">Items</th>
                <th className="py-3 px-4 font-medium">Payment</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Total (PKR)</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EADCCB]/70 text-xs">
              {filteredSales.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#513729]/60">
                    No matching sales records found.
                  </td>
                </tr>
              ) : (
                filteredSales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-[#FFF8EF]/50">
                    <td className="py-3 px-4 font-mono-num font-semibold text-[#513729]">{sale.receiptNumber}</td>
                    <td className="py-3 px-4 text-[#513729]/75">{formatDateTime(sale.createdAt)}</td>
                    <td className="py-3 px-4 text-[#513729]">{sale.customerName || 'Walk-in Customer'}</td>
                    <td className="py-3 px-4 text-[#513729]/75">
                      {(Array.isArray(sale.items) ? sale.items : []).reduce((sum, i) => sum + i.quantity, 0)} item(s)
                    </td>
                    <td className="py-3 px-4 text-[#513729]/80">{sale.paymentMethod}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-medium ${
                          sale.status === 'completed' ? 'text-[#16A34A]' : 'text-[#DC2626]'
                        }`}
                      >
                        {sale.status === 'completed' ? 'Completed' : 'Refunded'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#513729]">
                      {formatPKRDecimal(sale.grandTotal)}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedSale(sale)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#EADCCB] text-[#513729] hover:bg-[#FFF8EF] cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Receipt
                      </button>
                      {isAdmin && sale.status === 'completed' && (
                        <button
                          type="button"
                          disabled={refundingId === sale.id}
                          onClick={() => handleRefund(sale.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DC2626]/30 text-[#DC2626] hover:bg-[#DC2626]/5 disabled:opacity-60 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          {refundingId === sale.id ? 'Refunding...' : 'Refund'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ReceiptModal sale={selectedSale} settings={settings} onClose={() => setSelectedSale(null)} />
    </div>
  );
};
