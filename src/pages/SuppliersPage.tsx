import React, { useMemo, useState } from 'react';
import { Banknote, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useBakeryData } from '../context/BakeryDataContext';
import { Supplier } from '../types/bakery';
import { formatPKRDecimal, formatReadableError } from '../utils/formatters';

export const SuppliersPage: React.FC = () => {
  const { suppliers, saveSupplier, deleteSupplier, recordSupplierPayment } = useBakeryData();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [payModalSupplier, setPayModalSupplier] = useState<Supplier | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [payError, setPayError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [supplyCategory, setSupplyCategory] = useState('');

  const totalOutstanding = useMemo(
    () => suppliers.reduce((s, sup) => s + sup.outstandingBalance, 0),
    [suppliers]
  );

  const openCreate = () => {
    setEditing(null);
    setName('');
    setContactPerson('');
    setPhone('');
    setEmail('');
    setAddress('');
    setSupplyCategory('Dairy & Butter');
    setModalError(null);
    setModalOpen(true);
  };

  const openEdit = (s: Supplier) => {
    setEditing(s);
    setName(s.name);
    setContactPerson(s.contactPerson || '');
    setPhone(s.phone);
    setEmail(s.email || '');
    setAddress(s.address || '');
    setSupplyCategory(s.supplyCategory || '');
    setModalError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    if (phone.trim().length < 5) {
      setModalError('Phone number must be at least 5 characters.');
      return;
    }
    setSaving(true);
    try {
      await saveSupplier(
        {
          name: name.trim(),
          contactPerson: contactPerson.trim(),
          phone: phone.trim(),
          email: email.trim(),
          address: address.trim(),
          supplyCategory: supplyCategory.trim(),
          totalPurchased: editing?.totalPurchased ?? 0,
          totalPaid: editing?.totalPaid ?? 0,
          outstandingBalance: editing?.outstandingBalance ?? 0,
        },
        editing?.id
      );
      setModalOpen(false);
    } catch (err) {
      setModalError(formatReadableError(err, 'Unable to save supplier.'));
    } finally {
      setSaving(false);
    }
  };

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalSupplier) return;
    setPayError(null);
    setSaving(true);
    try {
      await recordSupplierPayment(payModalSupplier.id, Number(payAmount));
      setPayModalSupplier(null);
    } catch (err) {
      setPayError(formatReadableError(err, 'Unable to record supplier payment.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setPageError(null);
    try {
      await deleteSupplier(id);
    } catch (err) {
      setPageError(formatReadableError(err, 'Unable to delete supplier.'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#EADCCB] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-6 text-xs">
          <div>
            <span className="text-[#513729]/65 block">Active Suppliers</span>
            <span className="font-mono-num text-base font-semibold text-[#513729]">{suppliers.length}</span>
          </div>
          <div className="h-8 w-px bg-[#EADCCB]" />
          <div>
            <span className="text-[#513729]/65 block">Total Outstanding Payables</span>
            <span className="font-mono-num text-base font-semibold text-[#D97706]">{formatPKRDecimal(totalOutstanding)}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="px-4 py-2 rounded-xl bg-[#513729] text-white text-xs font-medium hover:bg-[#3f2a1f] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Supplier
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
                <th className="py-3 px-4 font-medium">Supplier</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium">Contact</th>
                <th className="py-3 px-4 font-medium text-right">Purchased (PKR)</th>
                <th className="py-3 px-4 font-medium text-right">Paid (PKR)</th>
                <th className="py-3 px-4 font-medium text-right">Balance Due</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EADCCB]/70 text-xs">
              {suppliers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#513729]/60">
                    No suppliers added yet.
                  </td>
                </tr>
              ) : (
                suppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-[#FFF8EF]/50">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#513729]">{s.name}</p>
                      <p className="text-[11px] text-[#513729]/60">{s.address || '—'}</p>
                    </td>
                    <td className="py-3 px-4 text-[#513729]/80">{s.supplyCategory || '—'}</td>
                    <td className="py-3 px-4">
                      <p className="text-[#513729]">{s.contactPerson || '—'}</p>
                      <p className="font-mono-num text-[11px] text-[#513729]/65">{s.phone}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num">{formatPKRDecimal(s.totalPurchased)}</td>
                    <td className="py-3 px-4 text-right font-mono-num text-[#16A34A]">{formatPKRDecimal(s.totalPaid)}</td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold">
                      <span className={s.outstandingBalance > 0 ? 'text-[#D97706]' : 'text-[#16A34A]'}>
                        {formatPKRDecimal(s.outstandingBalance)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      {s.outstandingBalance > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayError(null);
                            setPayModalSupplier(s);
                            setPayAmount(String(s.outstandingBalance));
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#C58B55] text-white hover:bg-[#b07946] cursor-pointer"
                        >
                          <Banknote className="w-3.5 h-3.5" />
                          Pay
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(s)}
                        className="p-1.5 rounded-lg border border-[#EADCCB] text-[#513729] hover:bg-[#FFF8EF] cursor-pointer"
                        aria-label="Edit supplier"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(s.id)}
                        className="p-1.5 rounded-lg border border-[#DC2626]/30 text-[#DC2626] hover:bg-[#DC2626]/5 cursor-pointer"
                        aria-label="Delete supplier"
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
                {editing ? 'Edit Supplier' : 'Add Supplier'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-[#513729]/60 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-[#513729] mb-1">Company / Supplier Name</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Contact Person</label>
                  <input value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Phone</label>
                  <input required minLength={5} maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Supply Category</label>
                  <input value={supplyCategory} onChange={(e) => setSupplyCategory(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Email</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
                </div>
              </div>
              <div>
                <label className="block font-medium text-[#513729] mb-1">Address</label>
                <textarea rows={2} value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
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
                  {saving ? 'Saving...' : 'Save Supplier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {payModalSupplier && (
        <div className="fixed inset-0 z-50 bg-[#513729]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#EADCCB] rounded-2xl max-w-sm w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#EADCCB] mb-4">
              <h3 className="font-display text-base font-semibold text-[#513729]">Record Supplier Payment</h3>
              <button type="button" onClick={() => setPayModalSupplier(null)} className="p-1 text-[#513729]/60 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handlePayment} className="space-y-4 text-xs">
              <p className="text-[#513729]/80">
                Paying <span className="font-semibold text-[#513729]">{payModalSupplier.name}</span> · Balance due:{' '}
                <span className="font-mono-num font-semibold text-[#D97706]">
                  {formatPKRDecimal(payModalSupplier.outstandingBalance)}
                </span>
              </p>
              <div>
                <label className="block font-medium text-[#513729] mb-1">Payment Amount (PKR)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm"
                />
              </div>
              {payError && (
                <div
                  role="alert"
                  className="p-2.5 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#DC2626]"
                >
                  {payError}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setPayModalSupplier(null)} className="px-4 py-2 rounded-xl border border-[#EADCCB] cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#513729] text-white font-medium cursor-pointer">
                  {saving ? 'Recording...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
