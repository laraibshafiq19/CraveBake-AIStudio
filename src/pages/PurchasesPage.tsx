import React, { useState } from 'react';
import { CheckCircle2, Plus, X } from 'lucide-react';
import { useBakeryData } from '../context/BakeryDataContext';
import { formatPKRDecimal, formatReadableError, toISODate } from '../utils/formatters';

export const PurchasesPage: React.FC = () => {
  const { purchases, suppliers, ingredients, recordPurchase, updatePurchasePayment } = useBakeryData();
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [settlingId, setSettlingId] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [ingredientId, setIngredientId] = useState('');
  const [customIngredientName, setCustomIngredientName] = useState('');
  const [quantity, setQuantity] = useState('25');
  const [unit, setUnit] = useState('kg');
  const [unitCost, setUnitCost] = useState('200');
  const [paidAmount, setPaidAmount] = useState('5000');
  const [purchaseDate, setPurchaseDate] = useState(toISODate());

  const openNewPurchase = () => {
    setInvoiceNumber(`PINV-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`);
    setSupplierId(suppliers[0]?.id || '');
    const firstIng = ingredients[0];
    setIngredientId(firstIng?.id || '');
    setCustomIngredientName(firstIng?.name || 'Flour');
    setUnit(firstIng?.unit || 'kg');
    setUnitCost(String(firstIng?.costPerUnit || 180));
    setQuantity('25');
    setPaidAmount(String(25 * (firstIng?.costPerUnit || 180)));
    setPurchaseDate(toISODate());
    setModalError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sup = suppliers.find((s) => s.id === supplierId);
    if (!sup) return;
    const ing = ingredients.find((i) => i.id === ingredientId);
    setModalError(null);
    setSaving(true);
    try {
      await recordPurchase({
        invoiceNumber,
        supplierId: sup.id,
        supplierName: sup.name,
        ingredientId: ing?.id,
        ingredientName: ing?.name || customIngredientName,
        quantity: Number(quantity),
        unit: ing?.unit || unit,
        unitCost: Number(unitCost),
        paidAmount: Number(paidAmount),
        purchaseDate,
      });
      setModalOpen(false);
    } catch (err) {
      setModalError(formatReadableError(err, 'Unable to record purchase.'));
    } finally {
      setSaving(false);
    }
  };

  const handleSettle = async (id: string, totalCost: number) => {
    if (settlingId) return;
    setPageError(null);
    setSettlingId(id);
    try {
      await updatePurchasePayment(id, totalCost);
    } catch (err) {
      setPageError(formatReadableError(err, 'Unable to settle purchase invoice.'));
    } finally {
      setSettlingId(null);
    }
  };

  const totalCostPreview = (Number(quantity) || 0) * (Number(unitCost) || 0);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#EADCCB] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-[#513729]/75">
          Logging a purchase automatically increments ingredient stock, records an inventory IN entry, and updates supplier payables.
        </p>
        <button
          type="button"
          disabled={suppliers.length === 0}
          onClick={openNewPurchase}
          className="px-4 py-2 rounded-xl bg-[#513729] text-white text-xs font-medium hover:bg-[#3f2a1f] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Record Purchase
        </button>
      </div>

      {pageError && (
        <div
          role="alert"
          className="px-4 py-2.5 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#DC2626] flex items-center justify-between gap-3"
        >
          <span>{pageError}</span>
          <button
            type="button"
            onClick={() => setPageError(null)}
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
                <th className="py-3 px-4 font-medium">Invoice #</th>
                <th className="py-3 px-4 font-medium">Date</th>
                <th className="py-3 px-4 font-medium">Supplier</th>
                <th className="py-3 px-4 font-medium">Material</th>
                <th className="py-3 px-4 font-medium text-right">Qty</th>
                <th className="py-3 px-4 font-medium text-right">Total (PKR)</th>
                <th className="py-3 px-4 font-medium text-right">Paid (PKR)</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EADCCB]/70 text-xs">
              {purchases.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[#513729]/60">
                    No purchase invoices recorded yet.
                  </td>
                </tr>
              ) : (
                purchases.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FFF8EF]/50">
                    <td className="py-3 px-4 font-mono-num font-semibold text-[#513729]">{p.invoiceNumber}</td>
                    <td className="py-3 px-4 font-mono-num text-[#513729]/75">{p.purchaseDate}</td>
                    <td className="py-3 px-4 text-[#513729]">{p.supplierName}</td>
                    <td className="py-3 px-4 text-[#513729]/85">{p.ingredientName}</td>
                    <td className="py-3 px-4 text-right font-mono-num">
                      {p.quantity} {p.unit}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold">{formatPKRDecimal(p.totalCost)}</td>
                    <td className="py-3 px-4 text-right font-mono-num text-[#16A34A]">{formatPKRDecimal(p.paidAmount)}</td>
                    <td className="py-3 px-4">
                      <span className={p.status === 'Paid' ? 'text-[#16A34A] font-medium' : 'text-[#D97706] font-medium'}>
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {p.paidAmount < p.totalCost && (
                        <button
                          type="button"
                          disabled={settlingId === p.id}
                          onClick={() => handleSettle(p.id, p.totalCost)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#EADCCB] text-[#513729] hover:bg-[#FFF8EF] disabled:opacity-60 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
                          {settlingId === p.id ? 'Settling...' : 'Settle'}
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#513729]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#EADCCB] rounded-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#EADCCB] mb-4">
              <h3 className="font-display text-lg font-semibold text-[#513729]">Record Supplier Purchase</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-[#513729]/60 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Invoice #</label>
                  <input required value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Purchase Date</label>
                  <input type="date" required value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#513729] mb-1">Supplier</label>
                <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm">
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-[#513729] mb-1">Raw Ingredient</label>
                <select
                  value={ingredientId}
                  onChange={(e) => {
                    setIngredientId(e.target.value);
                    const ing = ingredients.find((i) => i.id === e.target.value);
                    if (ing) {
                      setUnit(ing.unit);
                      setUnitCost(String(ing.costPerUnit));
                      setCustomIngredientName(ing.name);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm"
                >
                  {ingredients.map((i) => (
                    <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Quantity ({unit})</label>
                  <input type="number" min={0.1} step="0.1" required value={quantity} onChange={(e) => setQuantity(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Unit Cost</label>
                  <input type="number" min={0} required value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Paid (PKR)</label>
                  <input type="number" min={0} required value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] flex justify-between text-xs font-semibold text-[#513729]">
                <span>Total Invoice Cost:</span>
                <span className="font-mono-num">{formatPKRDecimal(totalCostPreview)}</span>
              </div>

              {modalError && (
                <div
                  role="alert"
                  className="p-2.5 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#DC2626]"
                >
                  {modalError}
                </div>
              )}

              <div className="pt-3 border-t border-[#EADCCB] flex justify-end gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-[#EADCCB] text-[#513729] cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#513729] text-white font-medium cursor-pointer">
                  {saving ? 'Recording...' : 'Save Purchase'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
