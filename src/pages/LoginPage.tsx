import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Croissant,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  ShoppingBag,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BAKERY_IMAGE_GALLERY } from '../data/sampleData';
import { BakeryImage } from '../components/BakeryImage';
import { EmailVerificationCard } from '../components/EmailVerificationCard';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const LoginPage: React.FC = () => {
  const {
    needsEmailVerification,
    firestoreConnected,
    authError,
    clearAuthError,
    signInWithEmail,
    signInWithGoogle,
    resetPassword,
    enterPreviewMode,
  } = useAuth();

  const [portal, setPortal] = useState<'customer' | 'admin'>('customer');
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  if (needsEmailVerification) {
    return <EmailVerificationCard />;
  }

  const displayError = formError || authError;

  const switchPortal = (nextPortal: 'customer' | 'admin') => {
    setPortal(nextPortal);
    setMode('login');
    clearAuthError();
    setFormError(null);
    setSuccessNotice(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    clearAuthError();
    setFormError(null);
    setSuccessNotice(null);

    const trimmedEmail = email.trim();
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setFormError('Password must be at least 6 characters long.');
      return;
    }

    setBusy(true);
    try {
      await signInWithEmail(trimmedEmail, password, rememberMe, portal);
    } catch {
      // Error surfaced via authError
    } finally {
      setBusy(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    clearAuthError();
    setFormError(null);
    setSuccessNotice(null);

    const trimmedEmail = email.trim();
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setFormError('Please enter a valid email address to receive a password reset link.');
      return;
    }

    setBusy(true);
    try {
      await resetPassword(trimmedEmail);
      setSuccessNotice(
        `Password reset link sent to ${trimmedEmail}. Please check your inbox and spam folder.`
      );
    } catch {
      // Error surfaced via authError
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (busy) return;
    clearAuthError();
    setFormError(null);
    setSuccessNotice(null);
    setBusy(true);
    try {
      await signInWithGoogle(rememberMe, portal);
    } catch {
      // Error surfaced via authError
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF8EF] grid lg:grid-cols-12 items-stretch">
      {/* Left Bakery Brand Panel */}
      <div className="hidden lg:flex lg:col-span-6 bg-[#513729] text-[#FFF8EF] p-12 flex-col justify-between relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center justify-between gap-3 mb-10">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#C58B55] flex items-center justify-center text-white shadow-sm">
                <Croissant className="w-6 h-6" />
              </div>
              <div>
                <span className="font-display text-2xl font-bold tracking-tight block leading-none">
                  CRAVEBAKE
                </span>
                <span className="text-[11px] uppercase tracking-[0.18em] text-[#EADCCB]/80">
                  Artisan Bakery & Patisserie
                </span>
              </div>
            </div>

            <Link
              to="/shop"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-[#C58B55] text-xs font-medium text-[#FFF8EF] transition-colors"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Browse Bakery Menu
            </Link>
          </div>

          <h1 className="font-display text-4xl font-semibold leading-tight max-w-md mb-4">
            Freshly Baked Perfection, Every Day
          </h1>
          <p className="text-[#EADCCB] text-base max-w-md leading-relaxed">
            Order handcrafted cakes, cupcakes, flaky pastries, soft cookies, and artisan bread online, or sign in as an authorized bakery administrator.
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-2 gap-4 my-8">
          <div className="rounded-2xl overflow-hidden border border-white/10 bg-white/5">
            <BakeryImage
              src={BAKERY_IMAGE_GALLERY.chocolateCake}
              alt="Belgian Chocolate Cake"
              className="w-full h-44"
            />
            <div className="p-3.5">
              <p className="text-sm font-medium text-white">Belgian Truffle Cakes</p>
              <p className="text-xs text-[#EADCCB]/80">Handcrafted Daily</p>
            </div>
          </div>
          <div className="rounded-2xl overflow-hidden border border-white/10 bg-white/5">
            <BakeryImage
              src={BAKERY_IMAGE_GALLERY.butterCroissants}
              alt="French Butter Croissants"
              className="w-full h-44"
            />
            <div className="p-3.5">
              <p className="text-sm font-medium text-white">Morning Boulangerie</p>
              <p className="text-xs text-[#EADCCB]/80">Warm Out of the Oven</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-[#EADCCB]/80 border-t border-white/15 pt-5">
          <span>Gulberg III, Lahore · Open 8 AM – 11 PM</span>
          <span>Separate Customer & Admin Access</span>
        </div>
      </div>

      {/* Right Login Card */}
      <div className="lg:col-span-6 flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md bg-white border border-[#EADCCB] rounded-2xl p-7 sm:p-8 shadow-sm">
          {/* Brand Header */}
          <div className="flex items-center justify-between gap-2.5 mb-5">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#513729] flex items-center justify-center text-[#FFF8EF] shrink-0">
                <Croissant className="w-5 h-5" />
              </div>
              <div>
                <span className="font-display text-xl font-bold text-[#513729] tracking-tight block leading-none">
                  CRAVEBAKE
                </span>
                <span className="text-[11px] text-[#513729]/60">
                  {portal === 'customer' ? 'Customer Storefront Portal' : 'Authorized Admin Portal'}
                </span>
              </div>
            </div>

            <Link
              to="/shop"
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] text-xs font-medium text-[#513729] hover:border-[#C58B55]"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#C58B55]" />
              Menu
            </Link>
          </div>

          {/* Separate Customer Login vs Admin Login Switcher */}
          <div
            role="tablist"
            aria-label="Login Portal Selection"
            className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={portal === 'customer'}
              onClick={() => switchPortal('customer')}
              className={`py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                portal === 'customer'
                  ? 'bg-[#513729] text-white shadow-xs'
                  : 'text-[#513729]/75 hover:text-[#513729]'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              Customer Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={portal === 'admin'}
              onClick={() => switchPortal('admin')}
              className={`py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                portal === 'admin'
                  ? 'bg-[#513729] text-white shadow-xs'
                  : 'text-[#513729]/75 hover:text-[#513729]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin Login
            </button>
          </div>

          {mode === 'login' ? (
            <>
              <div className="mb-5">
                <h2 className="font-display text-2xl font-semibold text-[#513729]">
                  {portal === 'customer' ? 'Welcome Back' : 'Administrator Sign In'}
                </h2>
                <p className="text-sm text-[#513729]/70 mt-1">
                  {portal === 'customer'
                    ? 'Sign in to get an automatic 6% Member Discount, customize your order, and track deliveries.'
                    : 'Authorized CRAVEBAKE administrators and staff only.'}
                </p>
              </div>

              {!firestoreConnected && (
                <div
                  role="alert"
                  className="mb-4 p-3.5 rounded-xl bg-[#D97706]/10 border border-[#D97706]/30 text-xs text-[#92400E] flex items-start gap-2.5 leading-relaxed"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
                  <span>
                    Unable to reach Cloud Firestore right now. Please check your internet connection and verify Firebase database configuration.
                  </span>
                </div>
              )}

              {displayError && (
                <div
                  role="alert"
                  className="mb-4 p-3.5 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#DC2626] flex items-start gap-2.5 leading-relaxed"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{displayError}</span>
                </div>
              )}

              {successNotice && (
                <div
                  role="status"
                  className="mb-4 p-3.5 rounded-xl bg-[#16A34A]/10 border border-[#16A34A]/25 text-xs text-[#16A34A] flex items-start gap-2.5 leading-relaxed"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{successNotice}</span>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-medium text-[#513729] mb-1.5">
                    {portal === 'customer' ? 'Customer Email Address' : 'Admin / Staff Email Address'}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#513729]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder={portal === 'customer' ? 'customer@example.com' : 'admin@cravebake.pk'}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/50 text-sm text-[#513729] placeholder:text-[#513729]/40 focus:outline-none focus:border-[#C58B55] focus:bg-white transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-xs font-medium text-[#513729] mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#513729]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/50 text-sm text-[#513729] placeholder:text-[#513729]/40 focus:outline-none focus:border-[#C58B55] focus:bg-white transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#513729]/55 hover:text-[#513729] p-1 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <label className="inline-flex items-center gap-2 text-[#513729]/80 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded border-[#EADCCB] accent-[#513729] cursor-pointer"
                    />
                    <span>Remember me</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      clearAuthError();
                      setFormError(null);
                      setSuccessNotice(null);
                      setMode('forgot');
                    }}
                    className="font-medium text-[#C58B55] hover:text-[#a8703d] hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#513729] text-white text-sm font-medium hover:bg-[#3e291e] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  {busy
                    ? 'Signing in...'
                    : portal === 'customer'
                      ? 'Login as Customer'
                      : 'Login to Admin Dashboard'}
                </button>
              </form>

              <div className="my-5 flex items-center gap-3">
                <div className="flex-1 h-px bg-[#EADCCB]" />
                <span className="text-xs text-[#513729]/55">or</span>
                <div className="flex-1 h-px bg-[#EADCCB]" />
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleLogin}
                className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#EADCCB] text-[#513729] text-sm font-medium hover:bg-[#FFF8EF] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                {portal === 'customer' ? 'Continue with Google' : 'Admin Login with Google'}
              </button>

              <div className="mt-5 p-3.5 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] text-center">
                <p className="text-xs text-[#513729]/80">
                  New Customer?{' '}
                  <Link
                    to="/signup"
                    onClick={() => clearAuthError()}
                    className="text-[#C58B55] font-semibold hover:underline"
                  >
                    Create Account
                  </Link>
                </p>
                <p className="text-[11px] text-[#513729]/60 mt-1">
                  Or{' '}
                  <Link to="/shop" className="text-[#513729] font-medium underline hover:text-[#C58B55]">
                    browse cakes, pastries & bread
                  </Link>{' '}
                  without signing in.
                </p>
              </div>

              {/* Admin / Staff Operations Preview Mode */}
              {portal === 'admin' && (
                <div className="mt-5 pt-4 border-t border-[#EADCCB]">
                  <p className="text-[11px] text-[#513729]/65 mb-2.5 text-center">
                    Preview bakery operations without modifying live records:
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => enterPreviewMode('admin')}
                      className="py-2 px-2.5 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] text-xs font-medium text-[#513729] hover:bg-[#EADCCB]/50 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#C58B55]" />
                      Preview Admin
                    </button>
                    <button
                      type="button"
                      onClick={() => enterPreviewMode('staff')}
                      className="py-2 px-2.5 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] text-xs font-medium text-[#513729] hover:bg-[#EADCCB]/50 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#C58B55]" />
                      Preview Staff
                    </button>
                    <button
                      type="button"
                      onClick={() => enterPreviewMode('rider')}
                      className="py-2 px-2.5 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] text-xs font-medium text-[#513729] hover:bg-[#EADCCB]/50 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#C58B55]" />
                      Preview Rider
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="mb-6">
                <button
                  type="button"
                  onClick={() => {
                    clearAuthError();
                    setFormError(null);
                    setSuccessNotice(null);
                    setMode('login');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C58B55] hover:underline mb-3 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Login
                </button>
                <h2 className="font-display text-2xl font-semibold text-[#513729]">Reset Password</h2>
                <p className="text-sm text-[#513729]/70 mt-1">
                  Enter your account email and we will send you a password reset link.
                </p>
              </div>

              {displayError && (
                <div
                  role="alert"
                  className="mb-4 p-3.5 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/25 text-xs text-[#DC2626] flex items-start gap-2.5 leading-relaxed"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{displayError}</span>
                </div>
              )}

              {successNotice && (
                <div
                  role="status"
                  className="mb-4 p-3.5 rounded-xl bg-[#16A34A]/10 border border-[#16A34A]/25 text-xs text-[#16A34A] flex items-start gap-2.5 leading-relaxed"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{successNotice}</span>
                </div>
              )}

              <form onSubmit={handleForgotSubmit} noValidate className="space-y-4">
                <div>
                  <label htmlFor="reset-email" className="block text-xs font-medium text-[#513729] mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#513729]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reset-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/50 text-sm text-[#513729] placeholder:text-[#513729]/40 focus:outline-none focus:border-[#C58B55] focus:bg-white transition-colors"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#513729] text-white text-sm font-medium hover:bg-[#3e291e] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  {busy ? 'Sending Reset Link...' : 'Send Password Reset Email'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

