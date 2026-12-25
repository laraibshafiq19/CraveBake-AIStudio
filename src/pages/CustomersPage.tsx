import React, { useMemo, useState } from 'react';
import { History, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useBakeryData } from '../context/BakeryDataContext';
import { Customer } from '../types/bakery';
import { formatDateShort, formatPKRDecimal, formatReadableError } from '../utils/formatters';

export const CustomersPage: React.FC = () => {
  const { customers, sales, orders, saveCustomer, deleteCustomer } = useBakeryData();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [historyCustomer, setHistoryCustomer] = useState<Customer | null>(null);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [saving, setSaving] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [loyaltyPoints, setLoyaltyPoints] = useState('0');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter(
      (c) =>
        !q ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
    );
  }, [customers, search]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setPhone('');
    setEmail('');
    setAddress('');
    setLoyaltyPoints('0');
    setModalError(null);
    setModalOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setName(c.name);
    setPhone(c.phone);
    setEmail(c.email || '');
    setAddress(c.address || '');
    setLoyaltyPoints(String(c.loyaltyPoints));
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
      await saveCustomer(
        {
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          address: address.trim(),
          loyaltyPoints: Number(loyaltyPoints),
          totalSpending: editing?.totalSpending ?? 0,
          ordersCount: editing?.ordersCount ?? 0,
        },
        editing?.id
      );
      setModalOpen(false);
    } catch (err) {
      setModalError(formatReadableError(err, 'Unable to save customer.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setPageError(null);
    try {
      await deleteCustomer(id);
    } catch (err) {
      setPageError(formatReadableError(err, 'Unable to delete customer.'));
    }
  };

  const customerHistory = useMemo(() => {
    if (!historyCustomer) return { custSales: [], custOrders: [] };
    const custSales = sales.filter(
      (s) => s.customerId === historyCustomer.id || s.customerName === historyCustomer.name
    );
    const custOrders = orders.filter(
      (o) => o.customerId === historyCustomer.id || o.customerName === historyCustomer.name
    );
    return { custSales, custOrders };
  }, [historyCustomer, sales, orders]);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#EADCCB] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-[#513729]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customers by name, phone or email..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/60 text-sm text-[#513729]"
          />
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="px-4 py-2 rounded-xl bg-[#513729] text-white text-xs font-medium hover:bg-[#3f2a1f] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Customer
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
                <th className="py-3 px-4 font-medium">Customer</th>
                <th className="py-3 px-4 font-medium">Phone & Email</th>
                <th className="py-3 px-4 font-medium">Address</th>
                <th className="py-3 px-4 font-medium text-right">Orders</th>
                <th className="py-3 px-4 font-medium text-right">Loyalty Pts</th>
                <th className="py-3 px-4 font-medium text-right">Total Spend (PKR)</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EADCCB]/70 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#513729]/60">
                    No customers registered yet.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FFF8EF]/50">
                    <td className="py-3 px-4 font-semibold text-[#513729]">{c.name}</td>
                    <td className="py-3 px-4">
                      <p className="font-mono-num text-[#513729]">{c.phone}</p>
                      <p className="text-[11px] text-[#513729]/60">{c.email || '—'}</p>
                    </td>
                    <td className="py-3 px-4 text-[#513729]/75 max-w-xs truncate">{c.address || '—'}</td>
                    <td className="py-3 px-4 text-right font-mono-num">{c.ordersCount}</td>
                    <td className="py-3 px-4 text-right font-mono-num text-[#C58B55] font-semibold">{c.loyaltyPoints} pts</td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#513729]">
                      {formatPKRDecimal(c.totalSpending)}
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setHistoryCustomer(c)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#EADCCB] text-[#513729] hover:bg-[#FFF8EF] cursor-pointer"
                      >
                        <History className="w-3.5 h-3.5" />
                        History
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="p-1.5 rounded-lg border border-[#EADCCB] text-[#513729] hover:bg-[#FFF8EF] cursor-pointer"
                        aria-label="Edit customer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c.id)}
                        className="p-1.5 rounded-lg border border-[#DC2626]/30 text-[#DC2626] hover:bg-[#DC2626]/5 cursor-pointer"
                        aria-label="Delete customer"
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

      {/* Purchase History Modal */}
      {historyCustomer && (
        <div className="fixed inset-0 z-50 bg-[#513729]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#EADCCB] rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#EADCCB]">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#513729]">{historyCustomer.name}</h3>
                <p className="text-xs text-[#513729]/65">
                  {historyCustomer.phone} · {historyCustomer.loyaltyPoints} Loyalty Points
                </p>
              </div>
              <button type="button" onClick={() => setHistoryCustomer(null)} className="p-1 text-[#513729]/60 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#513729] mb-2">POS Purchases ({customerHistory.custSales.length})</p>
              {customerHistory.custSales.length === 0 ? (
                <p className="text-xs text-[#513729]/60">No POS receipts recorded under this profile.</p>
              ) : (
                <div className="divide-y divide-[#EADCCB] text-xs">
                  {customerHistory.custSales.map((s) => (
                    <div key={s.id} className="py-2 flex justify-between">
                      <div>
                        <p className="font-mono-num font-medium text-[#513729]">{s.receiptNumber}</p>
                        <p className="text-[11px] text-[#513729]/60">{formatDateShort(s.createdAt)}</p>
                      </div>
                      <span className="font-mono-num font-semibold">{formatPKRDecimal(s.grandTotal)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="text-xs font-semibold text-[#513729] mb-2">Custom & Bakery Orders ({customerHistory.custOrders.length})</p>
              {customerHistory.custOrders.length === 0 ? (
                <p className="text-xs text-[#513729]/60">No bakery orders placed yet.</p>
              ) : (
                <div className="divide-y divide-[#EADCCB] text-xs">
                  {customerHistory.custOrders.map((o) => (
                    <div key={o.id} className="py-2 flex justify-between">
                      <div>
                        <p className="font-mono-num font-medium text-[#513729]">{o.orderCode} · {o.status}</p>
                        <p className="text-[11px] text-[#513729]/60">Delivery {o.deliveryDate}</p>
                      </div>
                      <span className="font-mono-num font-semibold">{formatPKRDecimal(o.totalAmount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Customer Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#513729]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#EADCCB] rounded-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#EADCCB] mb-4">
              <h3 className="font-display text-lg font-semibold text-[#513729]">
                {editing ? 'Edit Customer' : 'Add Customer'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-[#513729]/60 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-[#513729] mb-1">Full Name</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
              </div>
              <div>
                <label className="block font-medium text-[#513729] mb-1">Phone</label>
                <input required minLength={5} maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
              </div>
              <div>
                <label className="block font-medium text-[#513729] mb-1">Email</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
              </div>
              <div>
                <label className="block font-medium text-[#513729] mb-1">Address</label>
                <textarea rows={2} value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
              </div>
              <div>
                <label className="block font-medium text-[#513729] mb-1">Loyalty Points</label>
                <input type="number" min={0} value={loyaltyPoints} onChange={(e) => setLoyaltyPoints(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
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
                  {saving ? 'Saving...' : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
