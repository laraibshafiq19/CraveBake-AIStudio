import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Loader2,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  ShoppingBag,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBakeryData } from '../context/BakeryDataContext';
import { useCart } from '../context/CartContext';
import { formatReadableError } from '../utils/formatters';

export const CustomerProfilePage: React.FC = () => {
  const { profile, updateOwnProfile, logout } = useAuth();
  const { orders } = useBakeryData();
  const { itemCount } = useCart();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(profile?.displayName || '');
    setPhone(profile?.phone || '');
  }, [profile?.displayName, profile?.phone]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError(null);
    setSavedNotice(null);

    if (displayName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (phone.trim() && phone.replace(/\D/g, '').length < 7) {
      setError('Please enter a valid phone number (at least 7 digits).');
      return;
    }

    setSaving(true);
    try {
      await updateOwnProfile({ displayName, phone });
      setSavedNotice('Your customer profile has been updated in Cloud Firestore.');
    } catch (err) {
      setError(formatReadableError(err, 'Unable to save profile.'));
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="max-w-3xl mx-auto grid md:grid-cols-12 gap-6 items-start">
      {/* Left Account Summary Card */}
      <div className="md:col-span-5 bg-white border border-[#EADCCB] rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#513729] text-[#FFF8EF] flex items-center justify-center font-display text-lg font-bold shrink-0">
            {(profile?.displayName || 'C').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-[#513729] truncate">
              {profile?.displayName}
            </h2>
            <p className="text-xs text-[#513729]/65 truncate">{profile?.email}</p>
          </div>
        </div>

        <div className="pt-4 border-t border-[#EADCCB] space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[#513729]/70">Account Type</span>
            <span className="inline-flex items-center gap-1 font-semibold text-[#513729]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#C58B55]" />
              Verified Customer
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#513729]/70">Placed Orders</span>
            <span className="font-mono-num font-semibold text-[#513729]">{orders.length}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#513729]/70">Cart Items</span>
            <span className="font-mono-num font-semibold text-[#513729]">{itemCount}</span>
          </div>
        </div>

        <div className="pt-4 border-t border-[#EADCCB] space-y-2">
          <Link
            to="/my-orders"
            className="w-full py-2 px-3.5 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] text-xs font-medium text-[#513729] hover:border-[#C58B55] flex items-center justify-between"
          >
            <span className="inline-flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-[#C58B55]" />
              My Orders
            </span>
            <span className="font-mono-num text-[#513729]/70">{orders.length}</span>
          </Link>

          <Link
            to="/cart"
            className="w-full py-2 px-3.5 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] text-xs font-medium text-[#513729] hover:border-[#C58B55] flex items-center justify-between"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#C58B55]" />
              Shopping Cart
            </span>
            <span className="font-mono-num text-[#513729]/70">{itemCount}</span>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-2 px-3.5 rounded-xl bg-[#DC2626]/10 text-xs font-semibold text-[#DC2626] hover:bg-[#DC2626]/15 flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </div>

      {/* Right Edit Profile Form */}
      <div className="md:col-span-7 bg-white border border-[#EADCCB] rounded-2xl p-6 space-y-5">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#513729]">Profile Details</h3>
          <p className="text-xs text-[#513729]/65 mt-0.5">
            Update your name and phone number for faster bakery checkout.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#DC2626] flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {savedNotice && (
          <div
            role="status"
            className="p-3 rounded-xl bg-[#16A34A]/10 border border-[#16A34A]/25 text-xs text-[#16A34A] flex items-start gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{savedNotice}</span>
          </div>
        )}

        <form onSubmit={handleSave} noValidate className="space-y-4">
          <div>
            <label htmlFor="profile-name" className="block text-xs font-medium text-[#513729] mb-1">
              Full Name
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[#513729]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="profile-name"
                type="text"
                required
                maxLength={100}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/50 text-sm text-[#513729] focus:outline-none focus:border-[#C58B55] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="profile-email" className="block text-xs font-medium text-[#513729] mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#513729]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="profile-email"
                type="email"
                disabled
                value={profile?.email || ''}
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#EADCCB] bg-[#EADCCB]/30 text-sm text-[#513729]/70 cursor-not-allowed"
              />
            </div>
          </div>

          <div>
            <label htmlFor="profile-phone" className="block text-xs font-medium text-[#513729] mb-1">
              Phone Number
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-[#513729]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="profile-phone"
                type="tel"
                maxLength={30}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0300-1234567"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/50 text-sm text-[#513729] focus:outline-none focus:border-[#C58B55] focus:bg-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-[#513729] text-white text-xs font-semibold hover:bg-[#3e291e] disabled:opacity-60 transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {saving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </form>
      </div>
    </div>
  );
};
