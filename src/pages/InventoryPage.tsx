import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Plus, X } from 'lucide-react';
import { useBakeryData } from '../context/BakeryDataContext';
import { formatDateTime, formatPKRDecimal, formatReadableError, toDateObject } from '../utils/formatters';

export const InventoryPage: React.FC = () => {
  const { products, ingredients, inventoryMovements, recordStockMovement } = useBakeryData();
  const [modalOpen, setModalOpen] = useState(false);
  const [itemType, setItemType] = useState<'ingredient' | 'product'>('ingredient');
  const [itemId, setItemId] = useState('');
  const [movementType, setMovementType] = useState<'IN' | 'OUT' | 'ADJUSTMENT'>('IN');
  const [quantity, setQuantity] = useState('10');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const valuation = useMemo(() => {
    const rawValue = ingredients.reduce((s, i) => s + i.stockQuantity * i.costPerUnit, 0);
    const finishedCostValue = products.reduce((s, p) => s + p.stockQuantity * p.costPrice, 0);
    const finishedRetailValue = products.reduce((s, p) => s + p.stockQuantity * p.sellingPrice, 0);
    return { rawValue, finishedCostValue, finishedRetailValue, totalCostValue: rawValue + finishedCostValue };
  }, [ingredients, products]);

  const openMovementModal = () => {
    const defaultType = ingredients.length > 0 ? 'ingredient' : 'product';
    setItemType(defaultType);
    setItemId(defaultType === 'ingredient' ? ingredients[0]?.id || '' : products[0]?.id || '');
    setMovementType('IN');
    setQuantity('10');
    setReason('');
    setModalError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemId) return;
    setModalError(null);
    setSaving(true);
    try {
      await recordStockMovement({
        itemType,
        itemId,
        movementType,
        quantity: Number(quantity),
        reason: reason || `Manual ${movementType} update`,
      });
      setModalOpen(false);
    } catch (err) {
      setModalError(formatReadableError(err, 'Unable to record stock movement.'));
    } finally {
      setSaving(false);
    }
  };

  const sortedMovements = useMemo(
    () => [...inventoryMovements].sort((a, b) => toDateObject(b.createdAt).getTime() - toDateObject(a.createdAt).getTime()),
    [inventoryMovements]
  );

  const options = itemType === 'ingredient' ? ingredients : products;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#EADCCB] rounded-2xl p-5">
          <p className="text-xs text-[#513729]/65">Raw Ingredient Value</p>
          <p className="font-mono-num text-xl font-semibold text-[#513729] mt-2">{formatPKRDecimal(valuation.rawValue)}</p>
        </div>
        <div className="bg-white border border-[#EADCCB] rounded-2xl p-5">
          <p className="text-xs text-[#513729]/65">Finished Goods (Cost)</p>
          <p className="font-mono-num text-xl font-semibold text-[#513729] mt-2">{formatPKRDecimal(valuation.finishedCostValue)}</p>
        </div>
        <div className="bg-white border border-[#EADCCB] rounded-2xl p-5">
          <p className="text-xs text-[#513729]/65">Finished Goods (Retail)</p>
          <p className="font-mono-num text-xl font-semibold text-[#513729] mt-2">{formatPKRDecimal(valuation.finishedRetailValue)}</p>
        </div>
        <div className="bg-white border border-[#EADCCB] rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs text-[#513729]/65">Total Inventory Valuation</p>
            <p className="font-mono-num text-xl font-semibold text-[#C58B55] mt-2">{formatPKRDecimal(valuation.totalCostValue)}</p>
          </div>
          <button
            type="button"
            onClick={openMovementModal}
            className="mt-3 w-full py-2 px-3 rounded-xl bg-[#513729] text-white text-xs font-medium hover:bg-[#3f2a1f] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Record Stock In / Out
          </button>
        </div>
      </div>

      {/* Stock Movement History Ledger */}
      <div className="bg-white border border-[#EADCCB] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EADCCB] flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-[#513729]">Stock Movement History</h2>
          <span className="text-xs text-[#513729]/65 font-mono-num">{sortedMovements.length} entries</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#EADCCB] bg-[#FFF8EF]/60 text-xs text-[#513729]/70">
                <th className="py-3 px-4 font-medium">Date</th>
                <th className="py-3 px-4 font-medium">Item</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium">Movement</th>
                <th className="py-3 px-4 font-medium text-right">Quantity</th>
                <th className="py-3 px-4 font-medium">Reason</th>
                <th className="py-3 px-4 font-medium">Recorded By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EADCCB]/70 text-xs">
              {sortedMovements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#513729]/60">
                    No stock movements logged yet.
                  </td>
                </tr>
              ) : (
                sortedMovements.map((m) => (
                  <tr key={m.id} className="hover:bg-[#FFF8EF]/50">
                    <td className="py-3 px-4 text-[#513729]/75">{formatDateTime(m.createdAt)}</td>
                    <td className="py-3 px-4 font-medium text-[#513729]">{m.itemName}</td>
                    <td className="py-3 px-4 capitalize text-[#513729]/75">{m.itemType}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          m.movementType === 'IN'
                            ? 'text-[#16A34A]'
                            : m.movementType === 'OUT'
                              ? 'text-[#DC2626]'
                              : 'text-[#D97706]'
                        }`}
                      >
                        {m.movementType === 'IN' ? (
                          <ArrowDownLeft className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        )}
                        {m.movementType}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#513729]">
                      {m.quantity} {m.unit}
                    </td>
                    <td className="py-3 px-4 text-[#513729]/80">{m.reason}</td>
                    <td className="py-3 px-4 text-[#513729]/70">{m.recordedBy}</td>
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
              <h3 className="font-display text-lg font-semibold text-[#513729]">Record Stock Movement</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-[#513729]/60 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setItemType('ingredient');
                    setItemId(ingredients[0]?.id || '');
                  }}
                  className={`py-2 rounded-xl border font-medium cursor-pointer ${
                    itemType === 'ingredient' ? 'bg-[#513729] text-white border-[#513729]' : 'border-[#EADCCB] text-[#513729]'
                  }`}
                >
                  Raw Ingredient
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setItemType('product');
                    setItemId(products[0]?.id || '');
                  }}
                  className={`py-2 rounded-xl border font-medium cursor-pointer ${
                    itemType === 'product' ? 'bg-[#513729] text-white border-[#513729]' : 'border-[#EADCCB] text-[#513729]'
                  }`}
                >
                  Finished Product
                </button>
              </div>
              <div>
                <label className="block font-medium text-[#513729] mb-1">Select Item</label>
                <select value={itemId} onChange={(e) => setItemId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm">
                  {options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name} (Current: {o.stockQuantity})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Movement Type</label>
                  <select
                    value={movementType}
                    onChange={(e) => setMovementType(e.target.value as 'IN' | 'OUT' | 'ADJUSTMENT')}
                    className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm"
                  >
                    <option value="IN">Stock IN (+)</option>
                    <option value="OUT">Stock OUT (-)</option>
                    <option value="ADJUSTMENT">Exact Count Override</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Quantity</label>
                  <input type="number" min={0} step="0.1" required value={quantity} onChange={(e) => setQuantity(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
                </div>
              </div>
              <div>
                <label className="block font-medium text-[#513729] mb-1">Reason / Batch Note</label>
                <input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g., Morning baking batch or wastage" className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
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
                <button type="submit" disabled={saving || !itemId} className="px-5 py-2 rounded-xl bg-[#513729] text-white font-medium cursor-pointer">
                  {saving ? 'Updating...' : 'Apply Stock Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
