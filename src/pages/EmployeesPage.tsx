import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { useBakeryData } from '../context/BakeryDataContext';
import { ALL_NAV_PAGES } from '../context/AuthContext';
import { Employee, EmployeeRole, NavPageId } from '../types/bakery';
import { formatPKRDecimal, formatReadableError, toISODate } from '../utils/formatters';

const ROLES: EmployeeRole[] = ['Manager', 'Head Baker', 'Pastry Chef', 'Cashier', 'Decorator', 'Delivery Rider', 'Helper'];

export const EmployeesPage: React.FC = () => {
  const { employees, saveEmployee, deleteEmployee } = useBakeryData();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [saving, setSaving] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [role, setRole] = useState<EmployeeRole>('Cashier');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [monthlySalary, setMonthlySalary] = useState('50000');
  const [joinDate, setJoinDate] = useState(toISODate());
  const [status, setStatus] = useState<Employee['status']>('Active');
  const [leaveBalance, setLeaveBalance] = useState('12');
  const [permissions, setPermissions] = useState<NavPageId[]>(['pos', 'orders']);

  const monthlyPayroll = useMemo(
    () => employees.filter((e) => e.status !== 'Inactive').reduce((sum, e) => sum + e.monthlySalary, 0),
    [employees]
  );

  const openCreate = () => {
    setEditing(null);
    setName('');
    setRole('Cashier');
    setPhone('');
    setEmail('');
    setMonthlySalary('50000');
    setJoinDate(toISODate());
    setStatus('Active');
    setLeaveBalance('12');
    setPermissions(['pos', 'sales_history', 'orders']);
    setModalError(null);
    setModalOpen(true);
  };

  const openEdit = (emp: Employee) => {
    setEditing(emp);
    setName(emp.name);
    setRole(emp.role);
    setPhone(emp.phone);
    setEmail(emp.email || '');
    setMonthlySalary(String(emp.monthlySalary));
    setJoinDate(emp.joinDate);
    setStatus(emp.status);
    setLeaveBalance(String(emp.leaveBalance));
    setPermissions(Array.isArray(emp.permissions) ? emp.permissions : []);
    setModalError(null);
    setModalOpen(true);
  };

  const togglePerm = (p: NavPageId) => {
    setPermissions((prev) => {
      const safe = Array.isArray(prev) ? prev : [];
      return safe.includes(p) ? safe.filter((x) => x !== p) : [...safe, p];
    });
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
      await saveEmployee(
        {
          name: name.trim(),
          role,
          phone: phone.trim(),
          email: email.trim(),
          monthlySalary: Number(monthlySalary),
          joinDate,
          status,
          leaveBalance: Number(leaveBalance),
          permissions,
        },
        editing?.id
      );
      setModalOpen(false);
    } catch (err) {
      setModalError(formatReadableError(err, 'Unable to save employee.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setPageError(null);
    try {
      await deleteEmployee(id);
    } catch (err) {
      setPageError(formatReadableError(err, 'Unable to delete employee.'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#EADCCB] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-6 text-xs">
          <div>
            <span className="text-[#513729]/65 block">Team Members</span>
            <span className="font-mono-num text-base font-semibold text-[#513729]">{employees.length} staff</span>
          </div>
          <div className="h-8 w-px bg-[#EADCCB]" />
          <div>
            <span className="text-[#513729]/65 block">Monthly Payroll Commitment</span>
            <span className="font-mono-num text-base font-semibold text-[#513729]">{formatPKRDecimal(monthlyPayroll)}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="px-4 py-2 rounded-xl bg-[#513729] text-white text-xs font-medium hover:bg-[#3f2a1f] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Employee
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
                <th className="py-3 px-4 font-medium">Employee</th>
                <th className="py-3 px-4 font-medium">Job Role</th>
                <th className="py-3 px-4 font-medium">Contact</th>
                <th className="py-3 px-4 font-medium text-right">Salary (PKR)</th>
                <th className="py-3 px-4 font-medium text-right">Leave Bal.</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EADCCB]/70 text-xs">
              {employees.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#513729]/60">
                    No employees added yet.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-[#FFF8EF]/50">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#513729]">{emp.name}</p>
                      <p className="text-[11px] text-[#513729]/60">Joined {emp.joinDate}</p>
                    </td>
                    <td className="py-3 px-4 text-[#513729]/85">{emp.role}</td>
                    <td className="py-3 px-4">
                      <p className="font-mono-num">{emp.phone}</p>
                      <p className="text-[11px] text-[#513729]/60">{emp.email || '—'}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#513729]">
                      {formatPKRDecimal(emp.monthlySalary)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num">{emp.leaveBalance} days</td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-medium ${
                          emp.status === 'Active'
                            ? 'text-[#16A34A]'
                            : emp.status === 'On Leave'
                              ? 'text-[#D97706]'
                              : 'text-[#DC2626]'
                        }`}
                      >
                        {emp.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(emp)}
                        className="p-1.5 rounded-lg border border-[#EADCCB] text-[#513729] hover:bg-[#FFF8EF] cursor-pointer"
                        aria-label="Edit employee"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(emp.id)}
                        className="p-1.5 rounded-lg border border-[#DC2626]/30 text-[#DC2626] hover:bg-[#DC2626]/5 cursor-pointer"
                        aria-label="Delete employee"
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
          <div className="bg-white border border-[#EADCCB] rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#EADCCB] mb-4">
              <h3 className="font-display text-lg font-semibold text-[#513729]">
                {editing ? 'Edit Employee Profile' : 'Add Employee'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-[#513729]/60 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Full Name</label>
                  <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Job Role</label>
                  <select value={role} onChange={(e) => setRole(e.target.value as EmployeeRole)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm">
                    {ROLES.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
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
                  <label className="block font-medium text-[#513729] mb-1">Monthly Salary (PKR)</label>
                  <input type="number" min={0} required value={monthlySalary} onChange={(e) => setMonthlySalary(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Join Date</label>
                  <input type="date" required value={joinDate} onChange={(e) => setJoinDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Status</label>
                  <select value={status} onChange={(e) => setStatus(e.target.value as Employee['status'])} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm">
                    <option value="Active">Active</option>
                    <option value="On Leave">On Leave</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#513729] mb-1">Annual Leave Balance</label>
                  <input type="number" min={0} required value={leaveBalance} onChange={(e) => setLeaveBalance(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#513729] mb-1.5">Module Permissions</label>
                <div className="grid grid-cols-3 gap-1.5 p-3 rounded-xl bg-[#FFF8EF] border border-[#EADCCB]">
                  {ALL_NAV_PAGES.map((p) => (
                    <label key={p} className="flex items-center gap-1.5 cursor-pointer text-[11px] capitalize">
                      <input type="checkbox" checked={Array.isArray(permissions) && permissions.includes(p)} onChange={() => togglePerm(p)} />
                      <span>{p.replace('_', ' ')}</span>
                    </label>
                  ))}
                </div>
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
                  {saving ? 'Saving...' : 'Save Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
