import React, { useEffect, useState } from 'react';
import { Check, Database, Upload, UserPlus, X } from 'lucide-react';
import { useBakeryData } from '../context/BakeryDataContext';
import { ALL_NAV_PAGES, DEFAULT_RIDER_PERMISSIONS, DEFAULT_STAFF_PERMISSIONS, useAuth } from '../context/AuthContext';
import { uploadImageToFirebaseStorage } from '../lib/firebase';
import { NavPageId, UserRole } from '../types/bakery';
import { BakeryImage } from '../components/BakeryImage';
import { formatReadableError } from '../utils/formatters';

export const SettingsPage: React.FC = () => {
  const { settings, users, saveSettings, updateUserAccess, seedSampleDataToFirestore } = useBakeryData();
  const { isPreviewMode, isAdmin, createStaffAccount } = useAuth();

  const [bakeryName, setBakeryName] = useState(settings.bakeryName);
  const [tagline, setTagline] = useState(settings.tagline || '');
  const [phone, setPhone] = useState(settings.phone || '');
  const [email, setEmail] = useState(settings.email || '');
  const [address, setAddress] = useState(settings.address || '');
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl || '');
  const [taxRate, setTaxRate] = useState(String(settings.taxRate));
  const [taxLabel, setTaxLabel] = useState(settings.taxLabel || 'GST');
  const [receiptHeader, setReceiptHeader] = useState(settings.receiptHeader || '');
  const [receiptFooter, setReceiptFooter] = useState(settings.receiptFooter || '');

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedNotice, setSeedNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [accessError, setAccessError] = useState<string | null>(null);

  const [showStaffForm, setShowStaffForm] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState<'staff' | 'manager' | 'cashier' | 'baker' | 'rider'>('staff');
  const [creatingStaff, setCreatingStaff] = useState(false);
  const [staffMsg, setStaffMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setBakeryName(settings.bakeryName);
    setTagline(settings.tagline || '');
    setPhone(settings.phone || '');
    setEmail(settings.email || '');
    setAddress(settings.address || '');
    setLogoUrl(settings.logoUrl || '');
    setTaxRate(String(settings.taxRate));
    setTaxLabel(settings.taxLabel || 'GST');
    setReceiptHeader(settings.receiptHeader || '');
    setReceiptFooter(settings.receiptFooter || '');
  }, [settings]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoError(null);
    if (isPreviewMode) {
      const reader = new FileReader();
      reader.onload = () => setLogoUrl(String(reader.result || '').slice(0, 999));
      reader.readAsDataURL(file);
      return;
    }
    setUploading(true);
    try {
      const url = await uploadImageToFirebaseStorage(file, 'logo');
      setLogoUrl(url);
    } catch (err) {
      setLogoError(formatReadableError(err, 'Unable to upload logo image.'));
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsError(null);
    setSaving(true);
    setSavedMsg(false);
    try {
      await saveSettings({
        bakeryName,
        tagline,
        phone,
        email,
        address,
        logoUrl,
        taxRate: Number(taxRate),
        taxLabel,
        receiptHeader,
        receiptFooter,
      });
      setSavedMsg(true);
      setTimeout(() => setSavedMsg(false), 3000);
    } catch (err) {
      setSettingsError(formatReadableError(err, 'Unable to save bakery settings.'));
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateAccess = async (
    userId: string,
    payload: { role: UserRole; permissions: NavPageId[]; active: boolean }
  ) => {
    setAccessError(null);
    try {
      await updateUserAccess(userId, payload);
    } catch (err) {
      setAccessError(formatReadableError(err, 'Unable to update user permissions.'));
    }
  };

  const toggleUserPerm = async (
    userId: string,
    currentRole: UserRole,
    currentPerms: NavPageId[] | undefined,
    active: boolean,
    perm: NavPageId
  ) => {
    const safePerms = Array.isArray(currentPerms) ? currentPerms : [];
    const next = safePerms.includes(perm) ? safePerms.filter((p) => p !== perm) : [...safePerms, perm];
    await handleUpdateAccess(userId, { role: currentRole, permissions: next, active });
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingStaff) return;
    setStaffMsg(null);
    if (staffName.trim().length < 2) {
      setStaffMsg({ type: 'err', text: 'Enter staff member full name.' });
      return;
    }
    if (staffPassword.length < 6) {
      setStaffMsg({ type: 'err', text: 'Temporary password must be at least 6 characters.' });
      return;
    }
    setCreatingStaff(true);
    try {
      await createStaffAccount({
        name: staffName,
        email: staffEmail,
        phone: staffPhone,
        password: staffPassword,
        role: staffRole,
        permissions: staffRole === 'rider' ? DEFAULT_RIDER_PERMISSIONS : DEFAULT_STAFF_PERMISSIONS,
      });
      setStaffMsg({
        type: 'ok',
        text: `Staff account created for ${staffEmail.trim()}. A verification email has been sent to their inbox.`,
      });
      setStaffName('');
      setStaffEmail('');
      setStaffPhone('');
      setStaffPassword('');
      setShowStaffForm(false);
    } catch (err) {
      setStaffMsg({
        type: 'err',
        text: formatReadableError(err, 'Unable to create staff account.'),
      });
    } finally {
      setCreatingStaff(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Business, Tax & Receipt Settings */}
      <form onSubmit={handleSave} className="bg-white border border-[#EADCCB] rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EADCCB] pb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#513729]">Bakery Profile & Receipt Settings</h2>
            <p className="text-xs text-[#513729]/65">Currency locked to Pakistani Rupees (PKR)</p>
          </div>
          {savedMsg && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16A34A]">
              <Check className="w-4 h-4" />
              Settings saved
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-medium text-[#513729] mb-1">Bakery Name</label>
            <input required value={bakeryName} onChange={(e) => setBakeryName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
          </div>
          <div>
            <label className="block font-medium text-[#513729] mb-1">Tagline</label>
            <input value={tagline} onChange={(e) => setTagline(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
          </div>
          <div>
            <label className="block font-medium text-[#513729] mb-1">Business Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
          </div>
          <div>
            <label className="block font-medium text-[#513729] mb-1">Business Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium text-[#513729] mb-1">Bakery Address</label>
            <input value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
          </div>

          <div>
            <label className="block font-medium text-[#513729] mb-1">Logo Upload</label>
            <div className="flex items-center gap-3">
              <BakeryImage src={logoUrl} alt={bakeryName} className="w-12 h-12 rounded-xl shrink-0" />
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF] text-[#513729] font-medium cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploading ? 'Uploading...' : 'Upload Logo'}
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
            </div>
            {logoError && <p className="text-[11px] text-[#DC2626] mt-1">{logoError}</p>}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-medium text-[#513729] mb-1">Currency</label>
              <input disabled value="PKR (Rs.)" className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF] font-mono-num text-sm text-[#513729]/75" />
            </div>
            <div>
              <label className="block font-medium text-[#513729] mb-1">Tax Label</label>
              <input value={taxLabel} onChange={(e) => setTaxLabel(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
            </div>
            <div>
              <label className="block font-medium text-[#513729] mb-1">Tax Rate (%)</label>
              <input type="number" min={0} step="0.5" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] font-mono-num text-sm" />
            </div>
          </div>

          <div>
            <label className="block font-medium text-[#513729] mb-1">Receipt Header Line</label>
            <input value={receiptHeader} onChange={(e) => setReceiptHeader(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
          </div>
          <div>
            <label className="block font-medium text-[#513729] mb-1">Receipt Footer Message</label>
            <input value={receiptFooter} onChange={(e) => setReceiptFooter(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] text-sm" />
          </div>
        </div>

        {settingsError && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#DC2626]"
          >
            {settingsError}
          </div>
        )}

        {seedNotice && (
          <div
            role="status"
            className={`p-3 rounded-xl text-xs border flex items-center justify-between gap-2 ${
              seedNotice.type === 'ok'
                ? 'bg-[#16A34A]/10 border-[#16A34A]/25 text-[#16A34A]'
                : 'bg-[#DC2626]/10 border-[#DC2626]/25 text-[#DC2626]'
            }`}
          >
            <span>{seedNotice.text}</span>
            <button type="button" onClick={() => setSeedNotice(null)} className="cursor-pointer" aria-label="Dismiss seed notice">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="pt-3 border-t border-[#EADCCB] flex flex-wrap items-center justify-between gap-3">
          {!isPreviewMode && (
            <button
              type="button"
              disabled={seeding}
              onClick={async () => {
                setSeedNotice(null);
                setSeeding(true);
                try {
                  await seedSampleDataToFirestore();
                  setSeedNotice({ type: 'ok', text: 'Starter bakery catalog and settings synced to Firestore.' });
                } catch (err) {
                  setSeedNotice({ type: 'err', text: formatReadableError(err, 'Unable to seed sample data.') });
                } finally {
                  setSeeding(false);
                }
              }}
              className="px-3.5 py-2 rounded-xl border border-[#EADCCB] bg-[#FFF8EF] text-[#513729] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#EADCCB]/50 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-[#C58B55]" />
              {seeding ? 'Seeding Cloud Database...' : 'Seed Starter Bakery Data to Firestore'}
            </button>
          )}
          <button
            type="submit"
            disabled={saving || uploading}
            className="ml-auto px-5 py-2.5 rounded-xl bg-[#513729] text-white text-xs font-medium hover:bg-[#3f2a1f] cursor-pointer"
          >
            {saving ? 'Saving Settings...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* User Management & Role Permissions */}
      <div className="bg-white border border-[#EADCCB] rounded-2xl p-6 space-y-4">
        <div className="border-b border-[#EADCCB] pb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#513729]">User & Role Access Management</h2>
            <p className="text-xs text-[#513729]/65">
              Control role-based access and module permissions for authenticated Firebase users. Public signups default to Customer.
            </p>
          </div>
          {isAdmin && !isPreviewMode && (
            <button
              type="button"
              onClick={() => {
                setStaffMsg(null);
                setShowStaffForm((v) => !v);
              }}
              className="px-3.5 py-2 rounded-xl bg-[#513729] text-white text-xs font-medium hover:bg-[#3f2a1f] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {showStaffForm ? 'Cancel' : 'Create Staff Account'}
            </button>
          )}
        </div>

        {staffMsg && (
          <div
            className={`p-3 rounded-xl text-xs border ${
              staffMsg.type === 'ok'
                ? 'bg-[#16A34A]/10 border-[#16A34A]/25 text-[#16A34A]'
                : 'bg-[#DC2626]/10 border-[#DC2626]/25 text-[#DC2626]'
            }`}
          >
            {staffMsg.text}
          </div>
        )}

        {accessError && (
          <div
            role="alert"
            className="p-3 rounded-xl text-xs bg-[#DC2626]/10 border border-[#DC2626]/25 text-[#DC2626] flex items-center justify-between gap-2"
          >
            <span>{accessError}</span>
            <button type="button" onClick={() => setAccessError(null)} className="cursor-pointer" aria-label="Dismiss error">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {showStaffForm && isAdmin && !isPreviewMode && (
          <form
            onSubmit={handleCreateStaff}
            className="p-4 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs"
          >
            <div>
              <label className="block font-medium text-[#513729] mb-1">Staff Full Name</label>
              <input
                required
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                placeholder="Sana Mir"
                className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] bg-white text-sm"
              />
            </div>
            <div>
              <label className="block font-medium text-[#513729] mb-1">Staff Email</label>
              <input
                type="email"
                required
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
                placeholder="sana@cravebake.pk"
                className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] bg-white text-sm"
              />
            </div>
            <div>
              <label className="block font-medium text-[#513729] mb-1">Phone (Optional)</label>
              <input
                value={staffPhone}
                onChange={(e) => setStaffPhone(e.target.value)}
                placeholder="0300-1234567"
                className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] bg-white text-sm"
              />
            </div>
            <div>
              <label className="block font-medium text-[#513729] mb-1">Staff Role</label>
              <select
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value as 'staff' | 'manager' | 'cashier' | 'baker' | 'rider')}
                className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] bg-white text-sm"
              >
                <option value="staff">Staff</option>
                <option value="manager">Manager</option>
                <option value="cashier">Cashier</option>
                <option value="baker">Baker</option>
                <option value="rider">Delivery Rider</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#513729] mb-1">Initial Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={staffPassword}
                onChange={(e) => setStaffPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full px-3 py-2 rounded-xl border border-[#EADCCB] bg-white text-sm"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={creatingStaff}
                className="w-full py-2.5 px-4 rounded-xl bg-[#C58B55] text-white font-medium hover:bg-[#b07946] disabled:opacity-60 cursor-pointer"
              >
                {creatingStaff ? 'Creating Staff...' : 'Provision Staff User'}
              </button>
            </div>
          </form>
        )}

        {users.length === 0 ? (
          <p className="text-xs text-[#513729]/60 py-4">No user accounts loaded.</p>
        ) : (
          <div className="divide-y divide-[#EADCCB]">
            {users.map((u) => {
              const userPerms = Array.isArray(u.permissions) ? u.permissions : [];
              return (
              <div key={u.id} className="py-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#513729]">{u.displayName}</p>
                    <p className="text-xs text-[#513729]/65">
                      {u.email}
                      {u.phone ? ` · ${u.phone}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <select
                      disabled={!isAdmin}
                      value={u.role}
                      onChange={(e) => {
                        const nextRole = e.target.value as UserRole;
                        const nextPerms =
                          nextRole === 'customer'
                            ? []
                            : nextRole === 'admin'
                              ? ALL_NAV_PAGES
                              : nextRole === 'rider'
                                ? DEFAULT_RIDER_PERMISSIONS
                                : userPerms.length === 0
                                  ? DEFAULT_STAFF_PERMISSIONS
                                  : userPerms;
                        handleUpdateAccess(u.id, {
                          role: nextRole,
                          permissions: nextPerms,
                          active: u.active,
                        });
                      }}
                      className="px-3 py-1.5 rounded-xl border border-[#EADCCB] bg-[#FFF8EF] text-[#513729] font-medium"
                    >
                      <option value="admin">Admin</option>
                      <option value="manager">Manager</option>
                      <option value="cashier">Cashier</option>
                      <option value="baker">Baker</option>
                      <option value="staff">Staff</option>
                      <option value="rider">Delivery Rider</option>
                      <option value="customer">Customer</option>
                    </select>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!isAdmin}
                        checked={u.active}
                        onChange={(e) =>
                          handleUpdateAccess(u.id, {
                            role: u.role,
                            permissions: userPerms,
                            active: e.target.checked,
                          })
                        }
                      />
                      <span>Active</span>
                    </label>
                  </div>
                </div>

                {u.role !== 'admin' && u.role !== 'customer' && isAdmin && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-3 rounded-xl bg-[#FFF8EF]/70 border border-[#EADCCB] text-[11px]">
                    {ALL_NAV_PAGES.map((perm) => (
                      <label key={perm} className="flex items-center gap-1.5 capitalize cursor-pointer">
                        <input
                          type="checkbox"
                          checked={userPerms.includes(perm)}
                          onChange={() => toggleUserPerm(u.id, u.role, userPerms, u.active, perm)}
                        />
                        <span>{perm.replace('_', ' ')}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
