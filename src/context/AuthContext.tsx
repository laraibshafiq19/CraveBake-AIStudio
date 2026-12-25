import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../lib/firebase';
import { NavPageId, UserProfile, UserRole } from '../types/bakery';

export const ALL_NAV_PAGES: NavPageId[] = [
  'dashboard',
  'pos',
  'sales_history',
  'products',
  'categories',
  'inventory',
  'ingredients',
  'orders',
  'kitchen',
  'deliveries',
  'customers',
  'suppliers',
  'purchases',
  'expenses',
  'employees',
  'attendance',
  'reports',
  'settings',
];

export const DEFAULT_STAFF_PERMISSIONS: NavPageId[] = [
  'pos',
  'sales_history',
  'kitchen',
  'orders',
  'products',
  'inventory',
  'ingredients',
  'customers',
];

export const DEFAULT_RIDER_PERMISSIONS: NavPageId[] = ['deliveries'];

const PENDING_SIGNUP_PREFIX = 'cravebake_pending_signup_';

interface PendingSignupPayload {
  displayName?: string;
  phone?: string;
}

function savePendingSignup(uid: string, payload: PendingSignupPayload) {
  try {
    sessionStorage.setItem(`${PENDING_SIGNUP_PREFIX}${uid}`, JSON.stringify(payload));
  } catch {
    // Ignore storage unavailability
  }
}

function consumePendingSignup(uid: string): PendingSignupPayload | null {
  try {
    const raw = sessionStorage.getItem(`${PENDING_SIGNUP_PREFIX}${uid}`);
    if (!raw) return null;
    sessionStorage.removeItem(`${PENDING_SIGNUP_PREFIX}${uid}`);
    return JSON.parse(raw) as PendingSignupPayload;
  } catch {
    return null;
  }
}

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isPreviewMode: boolean;
  firestoreConnected: boolean;
  needsEmailVerification: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: (rememberMe?: boolean, expectedPortal?: 'customer' | 'admin') => Promise<void>;
  signInWithEmail: (
    email: string,
    password: string,
    rememberMe?: boolean,
    expectedPortal?: 'customer' | 'admin'
  ) => Promise<void>;
  registerWithEmail: (name: string, email: string, phone: string, password: string) => Promise<void>;
  updateOwnProfile: (updates: { displayName: string; phone: string }) => Promise<void>;
  updateRiderAvailability: (available: boolean) => Promise<void>;
  createStaffAccount: (input: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    role: 'manager' | 'cashier' | 'baker' | 'staff' | 'rider';
    permissions?: NavPageId[];
  }) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshVerification: () => Promise<void>;
  enterPreviewMode: (role: 'admin' | 'staff' | 'rider') => void;
  exitPreviewMode: () => void;
  logout: () => Promise<void>;
  canAccess: (page: NavPageId) => boolean;
  isAdmin: boolean;
  isStaff: boolean;
  isRider: boolean;
  isCustomer: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message : String(err);
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password authentication is not yet enabled in Firebase Console (Authentication → Sign-in method). Please enable Email/Password there, or continue with Google.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Invalid email or password. Please check your credentials or use Forgot Password.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/user-disabled') {
    return 'This account has been disabled. Please contact a CRAVEBAKE administrator.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Please log in instead.';
  }
  if (code === 'auth/weak-password') {
    return 'Password should be at least 6 characters long.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completing authentication.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Pop-up was blocked by your browser. Please allow pop-ups for this site and try again.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many failed attempts. Please wait a few minutes before trying again.';
  }
  if (code === 'auth/unauthorized-domain') {
    return `This app domain (${window.location.hostname}) is not yet listed under Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while contacting Firebase. Check your connection and try again.';
  }
  return msg;
}

function formatSyncError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
    if (parsed && typeof parsed.error === 'string' && parsed.operationType) {
      if (parsed.error.includes('Missing or insufficient permissions') || parsed.error.includes('permission-denied')) {
        return `Firestore permission denied during ${parsed.operationType} on "${parsed.path}". Ensure your email is verified and security rules are deployed.`;
      }
      return `Firestore ${parsed.operationType} on "${parsed.path}" failed: ${parsed.error}`;
    }
  } catch {
    // Not a JSON FirestoreErrorInfo
  }
  return raw;
}

const VALID_ROLES: UserRole[] = ['admin', 'manager', 'cashier', 'baker', 'staff', 'rider', 'customer'];

function normalizeUserProfile(
  id: string,
  data: Partial<Omit<UserProfile, 'id'>>,
  user: User,
  isBootAdmin: boolean,
  adminMarkerExists: boolean
): UserProfile {
  const rawRole = data.role;
  const role: UserRole =
    rawRole && VALID_ROLES.includes(rawRole)
      ? rawRole
      : isBootAdmin || adminMarkerExists
        ? 'admin'
        : 'customer';

  const permissions: NavPageId[] = Array.isArray(data.permissions)
    ? data.permissions
    : role === 'admin'
      ? ALL_NAV_PAGES
      : role === 'rider'
        ? DEFAULT_RIDER_PERMISSIONS
        : role === 'customer'
          ? []
          : DEFAULT_STAFF_PERMISSIONS;

  return {
    id,
    uid: data.uid || id,
    email: data.email || user.email || '',
    displayName: data.displayName || user.displayName || user.email?.split('@')[0] || 'CRAVEBAKE User',
    ...(data.phone ? { phone: data.phone } : {}),
    role,
    permissions,
    active: typeof data.active === 'boolean' ? data.active : true,
    ...(typeof data.riderAvailable === 'boolean'
      ? { riderAvailable: data.riderAvailable }
      : role === 'rider'
        ? { riderAvailable: true }
        : {}),
    ...(data.photoURL ? { photoURL: data.photoURL } : {}),
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [firestoreConnected, setFirestoreConnected] = useState(true);
  const [hasAdminMarker, setHasAdminMarker] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [, setAuthRevision] = useState(0);
  const expectedPortalRef = useRef<'customer' | 'admin' | null>(null);

  useEffect(() => {
    testFirestoreConnection().then((res) => {
      setFirestoreConnected(!res.offline);
    });
  }, []);

  const syncUserProfile = async (user: User) => {
    if (!user.emailVerified) {
      setProfile(null);
      setHasAdminMarker(false);
      return;
    }

    const portalExpectation = expectedPortalRef.current;
    expectedPortalRef.current = null;

    const isBootAdmin = (user.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
    const adminRef = doc(db, 'admins', user.uid);
    let adminMarkerExists = false;

    try {
      const adminSnap = await getDoc(adminRef);
      adminMarkerExists = adminSnap.exists();
    } catch (err) {
      console.warn('Admin marker lookup warning:', err);
    }

    const userRef = doc(db, 'users', user.uid);
    let snap;
    try {
      snap = await getDoc(userRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
    }

    if (snap.exists()) {
      consumePendingSignup(user.uid);
      const data = snap.data() as Partial<Omit<UserProfile, 'id'>>;
      const normalized = normalizeUserProfile(snap.id, data, user, isBootAdmin, adminMarkerExists);

      if (portalExpectation === 'admin' && !isBootAdmin && !adminMarkerExists && normalized.role === 'customer') {
        setProfile(null);
        setHasAdminMarker(false);
        await signOut(auth);
        setAuthError(
          'Access denied: This account is registered as a Customer account, not an Administrator. Please use Customer Login.'
        );
        return;
      }

      // Preserve existing role & permissions in Firestore while normalizing missing arrays/booleans
      setHasAdminMarker(adminMarkerExists);
      setProfile(normalized);

      if (normalized.role === 'rider') {
        try {
          const riderRef = doc(db, 'riderProfiles', user.uid);
          const riderSnap = await getDoc(riderRef);
          if (!riderSnap.exists()) {
            const settingsSnap = await getDoc(doc(db, 'settings', 'bakery')).catch(() => null);
            const bakeryMembers = settingsSnap?.exists() && Array.isArray(settingsSnap.data().memberUids)
              ? (settingsSnap.data().memberUids as string[])
              : [];
            await setDoc(riderRef, {
              uid: user.uid,
              displayName: normalized.displayName,
              phone: normalized.phone || '',
              available: normalized.riderAvailable ?? true,
              active: normalized.active,
              ownerId: user.uid,
              memberUids: Array.from(new Set([user.uid, ...bakeryMembers])).slice(0, 20),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.warn('Rider directory sync warning:', err);
        }
      }

      if (isBootAdmin && !adminMarkerExists) {
        try {
          await setDoc(adminRef, {
            uid: user.uid,
            email: user.email || BOOTSTRAPPED_ADMIN_EMAIL,
            grantedAt: serverTimestamp(),
          });
          setHasAdminMarker(true);
        } catch (err) {
          console.warn('Admin marker sync warning:', err);
        }
      }
      return;
    }

    // If a brand new user attempts to sign in on the Admin Login portal without admin rights, deny Admin access
    if (portalExpectation === 'admin' && !isBootAdmin && !adminMarkerExists) {
      setProfile(null);
      setHasAdminMarker(false);
      await signOut(auth);
      setAuthError(
        'Access denied: Only authorized CRAVEBAKE administrators and staff may sign in through Admin Login.'
      );
      return;
    }

    // Public self-registration creates 'customer' accounts only (unless bootstrapped admin or existing admins/{uid})
    const effectiveAdmin = isBootAdmin || adminMarkerExists;
    const pending = consumePendingSignup(user.uid);
    const initialRole: UserRole = effectiveAdmin ? 'admin' : 'customer';
    const initialPermissions: NavPageId[] = effectiveAdmin ? ALL_NAV_PAGES : [];
    const cleanName = (
      pending?.displayName ||
      user.displayName ||
      user.email?.split('@')[0] ||
      'CRAVEBAKE Customer'
    )
      .trim()
      .slice(0, 100);
    const cleanPhone = (pending?.phone || user.phoneNumber || '').trim().slice(0, 30);

    const newProfilePayload = {
      uid: user.uid,
      email: (user.email || '').slice(0, 160),
      displayName: cleanName,
      ...(cleanPhone ? { phone: cleanPhone } : {}),
      role: initialRole,
      permissions: initialPermissions,
      active: true,
      ...(user.photoURL ? { photoURL: user.photoURL.slice(0, 500) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(userRef, newProfilePayload);
      if (isBootAdmin && !adminMarkerExists) {
        await setDoc(adminRef, {
          uid: user.uid,
          email: user.email || BOOTSTRAPPED_ADMIN_EMAIL,
          grantedAt: serverTimestamp(),
        });
        adminMarkerExists = true;
      }
      setHasAdminMarker(adminMarkerExists);
      setProfile({
        id: user.uid,
        uid: user.uid,
        email: newProfilePayload.email,
        displayName: newProfilePayload.displayName,
        ...(cleanPhone ? { phone: cleanPhone } : {}),
        role: initialRole,
        permissions: initialPermissions,
        active: true,
        photoURL: user.photoURL || undefined,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}`);
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setIsPreviewMode(false);
        try {
          await syncUserProfile(user);
        } catch (err) {
          setAuthError(formatSyncError(err));
        } finally {
          setLoading(false);
        }
      } else {
        setProfile(null);
        setHasAdminMarker(false);
        setLoading(false);
      }
    });
    return () => unsub();
  }, []);

  const signInWithGoogle = async (rememberMe = true, expectedPortal?: 'customer' | 'admin') => {
    setAuthError(null);
    expectedPortalRef.current = expectedPortal || null;
    try {
      await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      expectedPortalRef.current = null;
      setAuthError(mapFirebaseAuthError(err));
      throw err;
    }
  };

  const signInWithEmail = async (
    email: string,
    password: string,
    rememberMe = true,
    expectedPortal?: 'customer' | 'admin'
  ) => {
    setAuthError(null);
    expectedPortalRef.current = expectedPortal || null;
    try {
      await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      expectedPortalRef.current = null;
      setAuthError(mapFirebaseAuthError(err));
      throw err;
    }
  };

  const registerWithEmail = async (name: string, email: string, phone: string, password: string) => {
    setAuthError(null);
    expectedPortalRef.current = 'customer';
    try {
      await setPersistence(auth, browserLocalPersistence);
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const cleanName = name.trim().slice(0, 100);
      const cleanPhone = phone.trim().slice(0, 30);
      savePendingSignup(cred.user.uid, { displayName: cleanName, phone: cleanPhone });
      if (cleanName) {
        await updateProfile(cred.user, { displayName: cleanName });
      }
      if (!cred.user.emailVerified) {
        await sendEmailVerification(cred.user);
      } else {
        await syncUserProfile(cred.user);
      }
      setFirebaseUser(cred.user);
      setAuthRevision((r) => r + 1);
    } catch (err) {
      expectedPortalRef.current = null;
      setAuthError(mapFirebaseAuthError(err));
      throw err;
    }
  };

  const updateOwnProfile: AuthContextValue['updateOwnProfile'] = async ({ displayName, phone }) => {
    if (!auth.currentUser || !profile) {
      throw new Error('You must be signed in to update your profile.');
    }
    const cleanName = displayName.trim().slice(0, 100);
    const cleanPhone = phone.trim().slice(0, 30);
    if (!cleanName) {
      throw new Error('Full name cannot be empty.');
    }

    try {
      await updateProfile(auth.currentUser, { displayName: cleanName });
    } catch {
      // Non-fatal if Auth displayName update fails; Firestore update below is authoritative
    }

    try {
      await updateDoc(doc(db, 'users', auth.currentUser.uid), {
        displayName: cleanName,
        phone: cleanPhone,
        updatedAt: serverTimestamp(),
      });
      setProfile((prev) =>
        prev ? { ...prev, displayName: cleanName, phone: cleanPhone || undefined } : prev
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
    }
  };

  const updateRiderAvailability: AuthContextValue['updateRiderAvailability'] = async (available) => {
    if (isPreviewMode) {
      setProfile((prev) => (prev ? { ...prev, riderAvailable: available } : prev));
      return;
    }
    if (!auth.currentUser || !profile) {
      throw new Error('You must be signed in to update rider availability.');
    }
    try {
      await updateDoc(doc(db, 'users', auth.currentUser.uid), {
        riderAvailable: available,
        updatedAt: serverTimestamp(),
      });
      const riderRef = doc(db, 'riderProfiles', auth.currentUser.uid);
      const riderSnap = await getDoc(riderRef).catch(() => null);
      if (riderSnap?.exists()) {
        await updateDoc(riderRef, {
          available,
          updatedAt: serverTimestamp(),
        });
      }
      setProfile((prev) => (prev ? { ...prev, riderAvailable: available } : prev));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
    }
  };

  const createStaffAccount: AuthContextValue['createStaffAccount'] = async ({
    name,
    email,
    phone,
    password,
    role,
    permissions,
  }) => {
    const adminNow =
      profile?.role === 'admin' ||
      (firebaseUser?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
        Boolean(firebaseUser?.emailVerified));
    if (!adminNow || isPreviewMode) {
      throw new Error('Only an authorized Administrator can create staff accounts.');
    }

    const appName = `cravebake-staff-${Date.now()}`;
    const secondaryApp = initializeApp(firebaseConfig, appName);
    const secondaryAuth = getAuth(secondaryApp);

    try {
      const cred = await createUserWithEmailAndPassword(secondaryAuth, email.trim(), password);
      const cleanName = name.trim().slice(0, 100);
      const cleanPhone = (phone || '').trim().slice(0, 30);
      if (cleanName) {
        await updateProfile(cred.user, { displayName: cleanName });
      }
      await sendEmailVerification(cred.user);

      const resolvedPermissions = (
        permissions && permissions.length > 0
          ? permissions
          : role === 'rider'
            ? DEFAULT_RIDER_PERMISSIONS
            : DEFAULT_STAFF_PERMISSIONS
      ).slice(0, 20);

      await setDoc(doc(db, 'users', cred.user.uid), {
        uid: cred.user.uid,
        email: email.trim().slice(0, 160),
        displayName: cleanName,
        ...(cleanPhone ? { phone: cleanPhone } : {}),
        role,
        permissions: resolvedPermissions,
        active: true,
        ...(role === 'rider' ? { riderAvailable: true } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const settingsSnap = await getDoc(doc(db, 'settings', 'bakery')).catch(() => null);
      const bakeryMembers = settingsSnap?.exists() && Array.isArray(settingsSnap.data().memberUids)
        ? (settingsSnap.data().memberUids as string[])
        : [];

      if (settingsSnap?.exists()) {
        const nextMembers = Array.from(
          new Set([firebaseUser?.uid || '', cred.user.uid, ...bakeryMembers].filter(Boolean))
        ).slice(0, 20);
        await setDoc(
          doc(db, 'settings', 'bakery'),
          { memberUids: nextMembers, updatedAt: serverTimestamp() },
          { merge: true }
        ).catch(() => undefined);
      }

      if (role === 'rider' && firebaseUser?.uid) {
        await setDoc(doc(db, 'riderProfiles', cred.user.uid), {
          uid: cred.user.uid,
          displayName: cleanName,
          phone: cleanPhone,
          available: true,
          active: true,
          ownerId: firebaseUser.uid,
          memberUids: Array.from(new Set([firebaseUser.uid, cred.user.uid, ...bakeryMembers])).slice(0, 20),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await signOut(secondaryAuth);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    } finally {
      await deleteApp(secondaryApp).catch(() => undefined);
    }
  };

  const resetPassword = async (email: string) => {
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      throw err;
    }
  };

  const resendVerification = async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      throw err;
    }
  };

  const refreshVerification = async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    await auth.currentUser.reload();
    const updated = auth.currentUser;
    setFirebaseUser(updated);
    setAuthRevision((r) => r + 1);
    if (updated.emailVerified) {
      try {
        await syncUserProfile(updated);
      } catch (err) {
        setAuthError(formatSyncError(err));
      }
    }
  };

  const enterPreviewMode = (role: 'admin' | 'staff' | 'rider') => {
    setAuthError(null);
    setIsPreviewMode(true);
    setHasAdminMarker(false);
    if (role === 'rider') {
      setProfile({
        id: 'emp_rider_1',
        uid: 'emp_rider_1',
        email: 'bilal.rider@cravebake.pk',
        displayName: 'Bilal Ahmed — Rider (Preview)',
        phone: '+92 302 8899001',
        role: 'rider',
        permissions: DEFAULT_RIDER_PERMISSIONS,
        active: true,
        riderAvailable: true,
      });
      return;
    }
    setProfile({
      id: role === 'admin' ? 'preview_admin' : 'preview_staff',
      uid: role === 'admin' ? 'preview_admin' : 'preview_staff',
      email: role === 'admin' ? 'admin@cravebake.pk' : 'sana@cravebake.pk',
      displayName: role === 'admin' ? 'Bakery Admin (Preview)' : 'Sana Mir — Staff (Preview)',
      role: role === 'admin' ? 'admin' : 'cashier',
      permissions: role === 'admin' ? ALL_NAV_PAGES : DEFAULT_STAFF_PERMISSIONS,
      active: true,
    });
  };

  const exitPreviewMode = () => {
    setIsPreviewMode(false);
    setHasAdminMarker(false);
    setProfile(null);
  };

  const logout = async () => {
    setAuthError(null);
    setIsPreviewMode(false);
    setHasAdminMarker(false);
    setProfile(null);
    if (auth.currentUser) {
      await signOut(auth);
    }
  };

  const needsEmailVerification = Boolean(
    firebaseUser && !firebaseUser.emailVerified && !isPreviewMode
  );
  const isAdmin =
    profile?.role === 'admin' ||
    hasAdminMarker ||
    (firebaseUser?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
      Boolean(firebaseUser?.emailVerified));
  const isCustomer = Boolean(profile && !isAdmin && profile.role === 'customer');
  const isRider = Boolean(profile && !isAdmin && profile.role === 'rider');
  const isStaff = Boolean(
    profile && !isAdmin && profile.role && ['manager', 'cashier', 'baker', 'staff'].includes(profile.role)
  );

  const canAccess = (page: NavPageId): boolean => {
    if (!profile || profile.active === false) return false;
    if (isAdmin || profile.role === 'admin') return true;
    if (profile.role === 'customer') return false;
    return Array.isArray(profile.permissions) && profile.permissions.includes(page);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        isPreviewMode,
        firestoreConnected,
        needsEmailVerification,
        authError,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        updateOwnProfile,
        updateRiderAvailability,
        createStaffAccount,
        resetPassword,
        resendVerification,
        refreshVerification,
        enterPreviewMode,
        exitPreviewMode,
        logout,
        canAccess,
        isAdmin,
        isStaff,
        isRider,
        isCustomer,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
