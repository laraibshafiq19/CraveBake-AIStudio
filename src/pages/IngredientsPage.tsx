import React, { useMemo, useState } from 'react';
import { AlertTriangle, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useBakeryData } from '../context/BakeryDataContext';
import { Ingredient } from '../types/bakery';
import { formatPKRDecimal, formatReadableError } from '../utils/formatters';

export const IngredientsPage: React.FC = () => {
  const { ingredients, suppliers, saveIngredient, deleteIngredient } = useBakeryData();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Ingredient | null>(null);
  const [saving, setSaving] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [unit, setUnit] = useState('kg');
  const [stockQuantity, setStockQuantity] = useState('0');
  const [lowStockThreshold, setLowStockThreshold] = useState('10');
  const [costPerUnit, setCostPerUnit] = useState('0');
  const [expiryDate, setExpiryDate] = useState(new Date().toISOString().slice(0, 10));
  const [supplierName, setSupplierName] = useState('');

  const totalValuation = useMemo(
    () => ingredients.reduce((sum, i) => sum + i.stockQuantity * i.costPerUnit, 0),
    [ingredients]
  );

  const daysUntil = (dateStr: string): number | null => {
    if (!dateStr) return null;
    const target = new Date(dateStr).getTime();
    if (Number.isNaN(target)) return null;
    const now = new Date().setHours(0, 0, 0, 0);
    return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
  };

  const openCreate = () => {
    setEditing(null);
    setName('');
    setUnit('kg');
    setStockQuantity('25');
    setLowStockThreshold('10');
    setCostPerUnit('200');
    setExpiryDate(new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
    setSupplierName(suppliers[0]?.name || '');
    setModalError(null);
    setModalOpen(true);
  };

  const openEdit = (ing: Ingredient) => {
    setEditing(ing);
    setName(ing.name);
    setUnit(ing.unit);
    setStockQuantity(String(ing.stockQuantity));
    setLowStockThreshold(String(ing.lowStockThreshold));
    setCostPerUnit(String(ing.costPerUnit));
    setExpiryDate(ing.expiryDate);
    setSupplierName(ing.supplierName || '');
    setModalError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSaving(true);
    try {
      await saveIngredient(
        {
          name,
          unit,
          stockQuantity: Number(stockQuantity),
          lowStockThreshold: Number(lowStockThreshold),
          costPerUnit: Number(costPerUnit),
          expiryDate,
          supplierName,
        },
        editing?.id
      );
      setModalOpen(false);
    } catch (err) {
      setModalError(formatReadableError(err, 'Unable to save ingredient.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setPageError(null);
    try {
      await deleteIngredient(id);
    } catch (err) {
      setPageError(formatReadableError(err, 'Unable to delete ingredient.'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#EADCCB] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-6 text-xs">
          <div>
            <span className="text-[#513729]/65 block">Raw Ingredients</span>
            <span className="font-mono-num text-base font-semibold text-[#513729]">{ingredients.length} tracked</span>
          </div>
          <div className="h-8 w-px bg-[#EADCCB]" />
          <div>
            <span className="text-[#513729]/65 block">Raw Material Valuation</span>
            <span className="font-mono-num text-base font-semibold text-[#513729]">{formatPKRDecimal(totalValuation)}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="px-4 py-2 rounded-xl bg-[#513729] text-white text-xs font-medium hover:bg-[#3f2a1f] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Ingredient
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
                <th className="py-3 px-4 font-medium">Ingredient</th>
                <th className="py-3 px-4 font-medium">Supplier</th>
                <th className="py-3 px-4 font-medium text-right">Stock</th>
                <th className="py-3 px-4 font-medium text-right">Cost / Unit</th>
                <th className="py-3 px-4 font-medium text-right">Value (PKR)</th>
                <th className="py-3 px-4 font-medium">Expiry Date</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EADCCB]/70 text-xs">
              {ingredients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#513729]/60">
                    No raw ingredients tracked yet.
                  </td>
                </tr>
              ) : (
                ingredients.map((ing) => {
                  const isLow = ing.stockQuantity <= ing.lowStockThreshold;
                  const daysLeft = daysUntil(ing.expiryDate);
                  const expiringSoon = daysLeft !== null && daysLeft <= 7;
                  return (
                    <tr key={ing.id} className="hover:bg-[#FFF8EF]/50">
                      <td className="py-3 px-4 font-medium text-[#513729]">
                        {ing.name}
                        {isLow && (
                          <span className="ml-2 text-[11px] font-medium text-[#D97706] inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" /> Low stock
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#513729]/75">{ing.supplierName || '—'}</td>
                      <td className="py-3 px-4 text-right font-mono-num">
                        <span className={isLow ? 'text-[#D97706] font-semibold' : 'text-[#513729]'}>
                          {ing.stockQuantity} {ing.unit}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-[#513729]/80">
                        {formatPKRDecimal(ing.costPerUnit)}/{ing.unit}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#513729]">
                        {formatPKRDecimal(ing.stockQuantity * ing.costPerUnit)}
                      </td>
                      <td className="py-3 px-4 font-mono-num">
                        <span className={daysLeft === null ? 'text-[#513729]/60' : daysLeft < 0 ? 'text-[#DC2626] font-semibold' : expiringSoon ? 'text-[#D97706] font-semibold' : 'text-[#513729]/80'}>
                          {ing.expiryDate || '—'}{daysLeft === null ? '' : ` (${daysLeft < 0 ? 'Expired' : `${daysLeft}d`})`}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(ing)}
                          className="p-1.5 rounded-lg border border-[#EADCCB] text-[#513729] hover:bg-[#FFF8EF] cursor-pointer"
                          aria-label="Edit ingredient"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(ing.id)}
                          className="p-1.5 rounded-lg border border-[#DC2626]/30 text-[#DC2626] hover:bg-[#DC2626]/5 cursor-pointer"
                          aria-label="Delete ingredient"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#513729]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#EADCCB] rounded-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#EADCCB] mb-4">
              <h3 className="font-display text-lg font-semibold text-[#513729]">
                {editing ? 'Edit Ingredient' : 'Add Raw Ingredient'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-[#513729]/60 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-[#513729] mb-1">Ingredient Name</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Flour, Sugar, Butter" className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Unit</label>
                  <select value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm">
                    <option value="kg">kg</option>
                    <option value="grams">grams</option>
                    <option value="liters">liters</option>
                    <option value="dozen">dozen</option>
                    <option value="pcs">pcs</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Cost per Unit (PKR)</label>
                  <input type="number" min={0} required value={costPerUnit} onChange={(e) => setCostPerUnit(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Current Stock</label>
                  <input type="number" min={0} step="0.1" required value={stockQuantity} onChange={(e) => setStockQuantity(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Low Stock Threshold</label>
                  <input type="number" min={0} required value={lowStockThreshold} onChange={(e) => setLowStockThreshold(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
                </div>
              </div>
              <div>
                <label className="block font-medium text-[#513729] mb-1">Expiry Date</label>
                <input type="date" required value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
              </div>
              <div>
                <label className="block font-medium text-[#513729] mb-1">Primary Supplier</label>
                <input value={supplierName} onChange={(e) => setSupplierName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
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
                  {saving ? 'Saving...' : 'Save Ingredient'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
