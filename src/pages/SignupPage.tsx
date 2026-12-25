import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Croissant,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BAKERY_IMAGE_GALLERY } from '../data/sampleData';
import { BakeryImage } from '../components/BakeryImage';
import { EmailVerificationCard } from '../components/EmailVerificationCard';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const SignupPage: React.FC = () => {
  const {
    needsEmailVerification,
    firestoreConnected,
    authError,
    clearAuthError,
    registerWithEmail,
    signInWithGoogle,
  } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);

  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  if (needsEmailVerification) {
    return <EmailVerificationCard />;
  }

  const displayError = formError || authError;

  const validateForm = (): string | null => {
    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();

    if (cleanName.length < 2) {
      return 'Please enter your full name (at least 2 characters).';
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      return 'Please enter a valid email address.';
    }
    const digitsOnly = cleanPhone.replace(/\D/g, '');
    if (digitsOnly.length < 7 || cleanPhone.length > 30) {
      return 'Please enter a valid phone number (at least 7 digits).';
    }
    if (password.length < 6) {
      return 'Password must be at least 6 characters long.';
    }
    if (password !== confirmPassword) {
      return 'Passwords do not match. Please re-enter carefully.';
    }
    if (!acceptTerms) {
      return 'Please accept the Terms and Conditions to create your account.';
    }
    return null;
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    clearAuthError();
    setFormError(null);
    setSuccessNotice(null);

    const validationError = validateForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setBusy(true);
    try {
      await registerWithEmail(fullName, email, phone, password);
      setSuccessNotice('Account created! Please verify your email address to continue.');
    } catch {
      // Handled by authError
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignUp = async () => {
    if (busy) return;
    clearAuthError();
    setFormError(null);
    setSuccessNotice(null);
    setBusy(true);
    try {
      await signInWithGoogle(true);
    } catch {
      // Handled by authError
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF8EF] grid lg:grid-cols-12 items-stretch">
      {/* Left Bakery Brand Showcase */}
      <div className="hidden lg:flex lg:col-span-6 bg-[#513729] text-[#FFF8EF] p-12 flex-col justify-between relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-10">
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

          <h1 className="font-display text-4xl font-semibold leading-tight max-w-md mb-4">
            Join the CRAVEBAKE Bakery Family
          </h1>
          <p className="text-[#EADCCB] text-base max-w-md leading-relaxed">
            Create your customer account to browse our freshly baked menu, plan custom celebration cakes, and enjoy personalized bakery updates.
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-2 gap-4 my-8">
          <div className="rounded-2xl overflow-hidden border border-white/10 bg-white/5">
            <BakeryImage
              src={BAKERY_IMAGE_GALLERY.redVelvetCupcakes}
              alt="Red Velvet Cupcakes"
              className="w-full h-44"
            />
            <div className="p-3.5">
              <p className="text-sm font-medium text-white">Signature Cupcakes</p>
              <p className="text-xs text-[#EADCCB]/80">Cream Cheese Frosting</p>
            </div>
          </div>
          <div className="rounded-2xl overflow-hidden border border-white/10 bg-white/5">
            <BakeryImage
              src={BAKERY_IMAGE_GALLERY.sourdoughBread}
              alt="Artisan Sourdough Loaf"
              className="w-full h-44"
            />
            <div className="p-3.5">
              <p className="text-sm font-medium text-white">Artisan Loaves</p>
              <p className="text-xs text-[#EADCCB]/80">Stone-Baked Fresh</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-[#EADCCB]/80 border-t border-white/15 pt-5">
          <span>Customer Account · Quick Registration</span>
          <span>Powered by Firebase Auth</span>
        </div>
      </div>

      {/* Right Signup Card */}
      <div className="lg:col-span-6 flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md bg-white border border-[#EADCCB] rounded-2xl p-7 sm:p-8 shadow-sm">
          <div className="flex items-center justify-between gap-2.5 mb-6">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#513729] flex items-center justify-center text-[#FFF8EF] shrink-0">
                <Croissant className="w-5 h-5" />
              </div>
              <div>
                <span className="font-display text-xl font-bold text-[#513729] tracking-tight block leading-none">
                  CRAVEBAKE
                </span>
                <span className="text-[11px] text-[#513729]/60">Customer Registration</span>
              </div>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFF8EF] border border-[#EADCCB] text-xs font-medium text-[#513729] hover:border-[#C58B55]"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#C58B55]" />
              Browse Menu
            </Link>
          </div>

          <div className="mb-5">
            <h2 className="font-display text-2xl font-semibold text-[#513729]">Create Customer Account</h2>
            <p className="text-sm text-[#513729]/70 mt-1">
              Sign up for a CRAVEBAKE customer account to order treats and track deliveries.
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

          <form onSubmit={handleSignupSubmit} noValidate className="space-y-3.5">
            <div>
              <label htmlFor="signup-name" className="block text-xs font-medium text-[#513729] mb-1">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#513729]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="signup-name"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={100}
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Ayesha Khan"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/50 text-sm text-[#513729] placeholder:text-[#513729]/40 focus:outline-none focus:border-[#C58B55] focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-email" className="block text-xs font-medium text-[#513729] mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#513729]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={160}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="ayesha@example.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/50 text-sm text-[#513729] placeholder:text-[#513729]/40 focus:outline-none focus:border-[#C58B55] focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-phone" className="block text-xs font-medium text-[#513729] mb-1">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#513729]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="signup-phone"
                  type="tel"
                  autoComplete="tel"
                  required
                  maxLength={30}
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="0300-1234567"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/50 text-sm text-[#513729] placeholder:text-[#513729]/40 focus:outline-none focus:border-[#C58B55] focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-password" className="block text-xs font-medium text-[#513729] mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#513729]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="At least 6 characters"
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

            <div>
              <label htmlFor="signup-confirm-password" className="block text-xs font-medium text-[#513729] mb-1">
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#513729]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="signup-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Re-enter your password"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#EADCCB] bg-[#FFF8EF]/50 text-sm text-[#513729] placeholder:text-[#513729]/40 focus:outline-none focus:border-[#C58B55] focus:bg-white transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((v) => !v)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#513729]/55 hover:text-[#513729] p-1 cursor-pointer"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="pt-1">
              <label className="flex items-start gap-2.5 text-xs text-[#513729]/80 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={acceptTerms}
                  onChange={(e) => {
                    setAcceptTerms(e.target.checked);
                    if (formError) setFormError(null);
                  }}
                  className="w-4 h-4 mt-0.5 rounded border-[#EADCCB] accent-[#513729] cursor-pointer shrink-0"
                />
                <span>
                  I agree to the{' '}
                  <button
                    type="button"
                    onClick={() => setShowTermsModal(true)}
                    className="text-[#C58B55] font-medium hover:underline cursor-pointer"
                  >
                    Terms and Conditions
                  </button>{' '}
                  for CRAVEBAKE customer accounts.
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 rounded-xl bg-[#513729] text-white text-sm font-medium hover:bg-[#3e291e] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              {busy ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <div className="my-4 flex items-center gap-3">
            <div className="flex-1 h-px bg-[#EADCCB]" />
            <span className="text-xs text-[#513729]/55">or</span>
            <div className="flex-1 h-px bg-[#EADCCB]" />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleSignUp}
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
            Google Sign Up
          </button>

          <p className="mt-5 text-center text-xs text-[#513729]/75">
            Already have an account?{' '}
            <Link
              to="/login"
              onClick={() => clearAuthError()}
              className="text-[#C58B55] font-semibold hover:underline"
            >
              Login
            </Link>
          </p>
        </div>
      </div>

      {/* Terms and Conditions Modal */}
      {showTermsModal && (
        <div
          className="fixed inset-0 z-50 bg-[#513729]/50 flex items-center justify-center p-4"
          onClick={() => setShowTermsModal(false)}
        >
          <div
            className="max-w-md w-full bg-white border border-[#EADCCB] rounded-2xl p-6 shadow-xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EADCCB] pb-3">
              <h3 className="font-display text-lg font-semibold text-[#513729]">
                Terms & Conditions
              </h3>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                aria-label="Close terms dialog"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#513729]/70 hover:bg-[#FFF8EF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-[#513729]/80 space-y-2 leading-relaxed">
              <p>
                By creating a CRAVEBAKE customer account, you agree to provide accurate contact information so our bakery team can assist with orders and inquiries.
              </p>
              <p>
                Customer accounts grant access to your personal customer portal only. Staff and administrative permissions are assigned exclusively by authorized CRAVEBAKE administrators.
              </p>
              <p>
                Your email and phone number are kept private in Cloud Firestore under strict owner-only access rules.
              </p>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setAcceptTerms(true);
                  setShowTermsModal(false);
                }}
                className="px-4 py-2 rounded-xl bg-[#513729] text-white text-xs font-medium hover:bg-[#3e291e] cursor-pointer"
              >
                Accept & Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
