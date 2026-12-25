import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Croissant, Eye, LogOut, MailCheck, RefreshCw, Send, ShoppingBag } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const EmailVerificationCard: React.FC = () => {
  const {
    firebaseUser,
    authError,
    clearAuthError,
    resendVerification,
    refreshVerification,
    enterPreviewMode,
    logout,
  } = useAuth();

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handleRefresh = async () => {
    if (busy) return;
    clearAuthError();
    setNotice(null);
    setBusy(true);
    try {
      await refreshVerification();
      setNotice('Checked verification status. If you already clicked the link, you will be redirected momentarily.');
    } catch {
      // handled in authError
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (busy) return;
    clearAuthError();
    setNotice(null);
    setBusy(true);
    try {
      await resendVerification();
      setNotice('Verification link resent to your email inbox.');
    } catch {
      // handled in authError
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF8EF] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-[#EADCCB] rounded-2xl p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-[#513729] flex items-center justify-center text-[#FFF8EF]">
            <Croissant className="w-5 h-5" />
          </div>
          <span className="font-display text-xl font-bold tracking-tight text-[#513729]">CRAVEBAKE</span>
        </div>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-11 h-11 rounded-xl bg-[#EADCCB]/60 flex items-center justify-center text-[#513729] shrink-0">
            <MailCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-xl font-semibold text-[#513729]">Verify Your Email</h1>
            <p className="text-xs text-[#513729]/70 truncate">{firebaseUser?.email}</p>
          </div>
        </div>

        <p className="text-sm text-[#513729]/80 leading-relaxed mb-6">
          We sent a verification link to your email address. Please open the link in your inbox, then click Refresh Status to complete your CRAVEBAKE sign-in.
        </p>

        {authError && (
          <div className="mb-4 p-3 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/20 text-xs text-[#DC2626]">
            {authError}
          </div>
        )}
        {notice && (
          <div className="mb-4 p-3 rounded-xl bg-[#16A34A]/10 border border-[#16A34A]/20 text-xs text-[#16A34A]">
            {notice}
          </div>
        )}

        <div className="flex flex-col gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={handleRefresh}
            className="w-full py-2.5 px-4 rounded-xl bg-[#513729] text-white text-sm font-medium hover:bg-[#3f2a1f] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
            I Verified My Email — Refresh Status
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleResend}
            className="w-full py-2.5 px-4 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] text-[#513729] text-sm font-medium hover:bg-[#EADCCB]/40 disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Send className="w-4 h-4 text-[#C58B55]" />
            Resend Verification Email
          </button>

          <div className="pt-3 mt-1 border-t border-[#EADCCB] flex flex-wrap items-center justify-between gap-2 text-xs">
            <Link
              to="/shop"
              className="text-[#513729] font-medium hover:text-[#C58B55] inline-flex items-center gap-1"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#C58B55]" />
              Browse Bakery Menu
            </Link>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => enterPreviewMode('admin')}
                className="text-[#C58B55] font-medium hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Preview
              </button>
              <button
                type="button"
                onClick={logout}
                className="text-[#513729]/70 hover:text-[#513729] inline-flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Back to Login
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
