import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { useBakeryData } from '../context/BakeryDataContext';
import { Expense, ExpenseCategory } from '../types/bakery';
import { formatPKRDecimal, formatReadableError, toISODate } from '../utils/formatters';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Electricity',
  'Gas',
  'Rent',
  'Salaries',
  'Raw Materials',
  'Packaging',
  'Transportation',
  'Other',
];

export const ExpensesPage: React.FC = () => {
  const { expenses, saveExpense, deleteExpense } = useBakeryData();
  const [catFilter, setCatFilter] = useState<'All' | ExpenseCategory>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [saving, setSaving] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const [category, setCategory] = useState<ExpenseCategory>('Electricity');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(toISODate());
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    return [...expenses]
      .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate))
      .filter((e) => catFilter === 'All' || e.category === catFilter);
  }, [expenses, catFilter]);

  const totalFiltered = useMemo(
    () => filtered.reduce((sum, e) => sum + e.amount, 0),
    [filtered]
  );

  const openCreate = () => {
    setEditing(null);
    setCategory('Electricity');
    setTitle('');
    setAmount('');
    setExpenseDate(toISODate());
    setPaymentMethod('Cash');
    setNotes('');
    setModalError(null);
    setModalOpen(true);
  };

  const openEdit = (e: Expense) => {
    setEditing(e);
    setCategory(e.category);
    setTitle(e.title);
    setAmount(String(e.amount));
    setExpenseDate(e.expenseDate);
    setPaymentMethod(e.paymentMethod || 'Cash');
    setNotes(e.notes || '');
    setModalError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSaving(true);
    try {
      await saveExpense(
        {
          category,
          title,
          amount: Number(amount),
          expenseDate,
          paymentMethod,
          notes,
        },
        editing?.id
      );
      setModalOpen(false);
    } catch (err) {
      setModalError(formatReadableError(err, 'Unable to save expense.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setPageError(null);
    try {
      await deleteExpense(id);
    } catch (err) {
      setPageError(formatReadableError(err, 'Unable to delete expense.'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#EADCCB] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as 'All' | ExpenseCategory)}
            className="px-3 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/60 text-xs font-medium text-[#513729]"
          >
            <option value="All">All Expense Categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <span className="text-xs text-[#513729]/75 font-mono-num px-2">
            Total: <strong className="text-[#513729]">{formatPKRDecimal(totalFiltered)}</strong>
          </span>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="px-4 py-2 rounded-xl bg-[#513729] text-white text-xs font-medium hover:bg-[#3f2a1f] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Log Expense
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
                <th className="py-3 px-4 font-medium">Date</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium">Description</th>
                <th className="py-3 px-4 font-medium">Method</th>
                <th className="py-3 px-4 font-medium text-right">Amount (PKR)</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EADCCB]/70 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#513729]/60">
                    No expenses logged for this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((exp) => (
                  <tr key={exp.id} className="hover:bg-[#FFF8EF]/50">
                    <td className="py-3 px-4 font-mono-num text-[#513729]/75">{exp.expenseDate}</td>
                    <td className="py-3 px-4 font-medium text-[#C58B55]">{exp.category}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#513729]">{exp.title}</p>
                      {exp.notes && <p className="text-[11px] text-[#513729]/60">{exp.notes}</p>}
                    </td>
                    <td className="py-3 px-4 text-[#513729]/75">{exp.paymentMethod || 'Cash'}</td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#513729]">
                      {formatPKRDecimal(exp.amount)}
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(exp)}
                        className="p-1.5 rounded-lg border border-[#EADCCB] text-[#513729] hover:bg-[#FFF8EF] cursor-pointer"
                        aria-label="Edit expense"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(exp.id)}
                        className="p-1.5 rounded-lg border border-[#DC2626]/30 text-[#DC2626] hover:bg-[#DC2626]/5 cursor-pointer"
                        aria-label="Delete expense"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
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
              <h3 className="font-display text-lg font-semibold text-[#513729]">
                {editing ? 'Edit Expense' : 'Log Bakery Expense'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-[#513729]/60 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Category</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm">
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Date</label>
                  <input type="date" required value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
                </div>
              </div>
              <div>
                <label className="block font-medium text-[#513729] mb-1">Expense Title</label>
                <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Monthly LESCO Electricity Bill" className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Amount (PKR)</label>
                  <input type="number" min={0} required value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Payment Method</label>
                  <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm">
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Card">Card</option>
                    <option value="Online">Online</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-medium text-[#513729] mb-1">Notes</label>
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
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
                  {saving ? 'Saving...' : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
