import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  ChevronDown,
  ClipboardList,
  Croissant,
  LogOut,
  Menu,
  Package,
  Settings,
  ShieldCheck,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBakeryData } from '../context/BakeryDataContext';
import { useCart } from '../context/CartContext';
import { APP_ROUTES } from '../navigation/routes';
import { getCanonicalStatusLabel, isCounterPickupAddress } from '../utils/orderTracking';
import { BakeryImage } from './BakeryImage';
import { CUSTOMER_AUTH_NAV, CUSTOMER_GUEST_NAV, SidebarDrawer } from './SidebarDrawer';

interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  severity: 'warning' | 'info' | 'urgent';
  to: string;
}

interface NavbarProps {
  guestMode?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({ guestMode = false }) => {
  const { profile, isPreviewMode, exitPreviewMode, logout, canAccess, isAdmin, isRider, isCustomer } = useAuth();
  const { settings, products, ingredients, orders } = useBakeryData();
  const { itemCount } = useCart();
  const location = useLocation();
  const navigate = useNavigate();

  const isStorefrontMode = guestMode || isCustomer;

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [readIds, setReadIds] = useState<string[]>([]);

  const headerActionsRef = useRef<HTMLDivElement>(null);

  const permittedRoutes = useMemo(
    () => (isStorefrontMode ? [] : APP_ROUTES.filter((r) => canAccess(r.id))),
    [canAccess, isStorefrontMode]
  );
  const primaryDesktopRoutes = useMemo(
    () => permittedRoutes.filter((r) => r.primaryDesktop),
    [permittedRoutes]
  );
  const secondaryDesktopRoutes = useMemo(
    () => permittedRoutes.filter((r) => !r.primaryDesktop),
    [permittedRoutes]
  );

  // Live bakery operational notifications (Admin/Staff/Rider)
  const notifications = useMemo<NotificationItem[]>(() => {
    if (isStorefrontMode) return [];
    const items: NotificationItem[] = [];

    if (isRider) {
      orders.forEach((ord) => {
        const canonical = getCanonicalStatusLabel(ord.status);
        if (canonical === 'Rider Assigned' && ord.assignedRiderId === profile?.uid) {
          items.push({
            id: `rider_assigned_${ord.id}`,
            title: `New Delivery Assigned: ${ord.orderCode}`,
            detail: `${ord.customerName} · ${ord.deliveryAddress || 'Lahore delivery'}`,
            severity: 'urgent',
            to: '/deliveries',
          });
        }
      });
      return items.slice(0, 12);
    }

    orders.forEach((ord) => {
      const canonical = getCanonicalStatusLabel(ord.status);
      if (
        canonical === 'Ready for Pickup' &&
        ord.awaitingRider &&
        !ord.isCounterPickup &&
        !isCounterPickupAddress(ord.deliveryAddress) &&
        (canAccess('orders') || canAccess('kitchen'))
      ) {
        items.push({
          id: `ord_waiting_rider_${ord.id}`,
          title: `Waiting for Rider: ${ord.orderCode}`,
          detail: `${ord.customerName} · Order ready, no rider currently available`,
          severity: 'urgent',
          to: canAccess('kitchen') ? '/kitchen' : '/orders',
        });
      } else if (canonical === 'Order Placed' && (canAccess('orders') || canAccess('kitchen'))) {
        items.push({
          id: `ord_pending_${ord.id}`,
          title: `New Order ${ord.orderCode}`,
          detail: `${ord.customerName} · Due ${ord.deliveryDate}`,
          severity: 'info',
          to: canAccess('kitchen') ? '/kitchen' : '/orders',
        });
      }
    });

    products.forEach((p) => {
      if ((p.stockQuantity ?? 0) <= (p.lowStockThreshold ?? 0) && canAccess('products')) {
        items.push({
          id: `prod_low_${p.id}`,
          title: `Low Product Stock: ${p.name}`,
          detail: `${p.stockQuantity ?? 0} unit(s) remaining (min ${p.lowStockThreshold ?? 0})`,
          severity: (p.stockQuantity ?? 0) === 0 ? 'urgent' : 'warning',
          to: '/products',
        });
      }
    });

    const todayMs = new Date().setHours(0, 0, 0, 0);
    ingredients.forEach((ing) => {
      const expTime = ing.expiryDate ? new Date(ing.expiryDate).getTime() : NaN;
      const expDays = Number.isFinite(expTime) ? Math.ceil((expTime - todayMs) / 86400000) : 999;
      if (expDays <= 7 && canAccess('ingredients')) {
        items.push({
          id: `ing_exp_${ing.id}`,
          title: expDays < 0 ? `Expired Ingredient: ${ing.name}` : `Expiring Soon: ${ing.name}`,
          detail: expDays < 0 ? `Expired on ${ing.expiryDate}` : `Expires in ${expDays} day(s) (${ing.expiryDate})`,
          severity: expDays <= 2 ? 'urgent' : 'warning',
          to: '/ingredients',
        });
      } else if ((ing.stockQuantity ?? 0) <= (ing.lowStockThreshold ?? 0) && canAccess('ingredients')) {
        items.push({
          id: `ing_low_${ing.id}`,
          title: `Low Ingredient: ${ing.name}`,
          detail: `${ing.stockQuantity ?? 0} ${ing.unit || 'units'} remaining (min ${ing.lowStockThreshold ?? 0})`,
          severity: 'warning',
          to: '/ingredients',
        });
      }
    });

    return items.slice(0, 12);
  }, [products, ingredients, orders, canAccess, isStorefrontMode, isRider, profile?.uid]);

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !readIds.includes(n.id)),
    [notifications, readIds]
  );

  // Close menus on route change
  useEffect(() => {
    setSidebarOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  // Close dropdowns/drawer on outside click or Escape
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (headerActionsRef.current && !headerActionsRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSidebarOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const handleLogout = async () => {
    setProfileOpen(false);
    setSidebarOpen(false);
    setNotifOpen(false);
    if (isPreviewMode) {
      exitPreviewMode();
    } else {
      await logout();
    }
    navigate('/login');
  };

  const markAllRead = () => {
    setReadIds(notifications.map((n) => n.id));
  };

  const handleNotificationClick = (item: NotificationItem) => {
    if (!readIds.includes(item.id)) {
      setReadIds((prev) => [...prev, item.id]);
    }
    setNotifOpen(false);
    navigate(item.to);
  };

  const initials =
    (profile?.displayName || 'CB')
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'CB';

  const customerNavItems = useMemo(
    () => (guestMode ? CUSTOMER_GUEST_NAV : CUSTOMER_AUTH_NAV),
    [guestMode]
  );

  const homePath = guestMode
    ? '/shop'
    : isCustomer
      ? '/home'
      : isRider
        ? '/deliveries'
        : permittedRoutes[0]?.path || '/dashboard';

  return (
    <>
      <header className="sticky top-0 z-40 w-full bg-[#513729] text-[#FFF8EF] border-b border-[#3e291e] shadow-md">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Left: Consistent Hamburger Menu Toggle + CRAVEBAKE Logo */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSidebarOpen((v) => !v);
                setNotifOpen(false);
                setProfileOpen(false);
              }}
              aria-label={sidebarOpen ? 'Close navigation sidebar' : 'Open navigation sidebar'}
              aria-expanded={sidebarOpen}
              className={`inline-flex items-center justify-center w-10 h-10 rounded-xl transition-colors cursor-pointer shrink-0 ${
                sidebarOpen
                  ? 'bg-[#C58B55] text-white'
                  : 'text-[#FFF8EF] hover:bg-[#C58B55]/25'
              }`}
            >
              {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <Link
              to={homePath}
              className="flex items-center gap-2.5 rounded-xl py-1 pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C58B55] shrink-0"
            >
              {settings.logoUrl ? (
                <BakeryImage
                  src={settings.logoUrl}
                  alt={settings.bakeryName}
                  className="w-9 h-9 rounded-xl border border-[#C58B55]/40 shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-xl bg-[#C58B55] flex items-center justify-center text-white shadow-xs shrink-0">
                  <Croissant className="w-5 h-5" />
                </div>
              )}
              <span className="font-display text-lg font-bold tracking-tight text-[#FFF8EF] whitespace-nowrap">
                {settings.bakeryName || 'CRAVEBAKE'}
              </span>
            </Link>
          </div>

          {/* Right: Appropriate Utility Icons (Cart for Customer, Notifications for Admin, Profile / Auth) */}
          <div ref={headerActionsRef} className="flex items-center gap-2 shrink-0">
            {isStorefrontMode && (
              <Link
                to="/cart"
                aria-label={`Shopping Cart (${itemCount} items)`}
                className={`relative inline-flex items-center justify-center w-10 h-10 rounded-xl transition-colors ${
                  location.pathname === '/cart' || location.pathname === '/checkout'
                    ? 'bg-[#C58B55] text-white'
                    : 'text-[#FFF8EF] hover:bg-[#C58B55]/25'
                }`}
              >
                <ShoppingBag className="w-4 h-4" />
                {itemCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C58B55] border-2 border-[#513729] text-[10px] font-mono-num font-bold text-white flex items-center justify-center leading-none">
                    {itemCount > 99 ? '99+' : itemCount}
                  </span>
                )}
              </Link>
            )}

            {/* Notification Bell (Admin & Staff only) */}
            {!isStorefrontMode && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setProfileOpen(false);
                  }}
                  aria-label={`Notifications (${unreadNotifications.length} unread)`}
                  aria-expanded={notifOpen}
                  className={`relative inline-flex items-center justify-center w-10 h-10 rounded-xl transition-colors cursor-pointer ${
                    notifOpen ? 'bg-[#C58B55] text-white' : 'text-[#FFF8EF] hover:bg-[#C58B55]/25'
                  }`}
                >
                  <Bell className="w-4 h-4" />
                  {unreadNotifications.length > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C58B55] border-2 border-[#513729] text-[10px] font-mono-num font-bold text-white flex items-center justify-center leading-none">
                      {unreadNotifications.length > 9 ? '9+' : unreadNotifications.length}
                    </span>
                  )}
                </button>

                <AnimatePresence>
                  {notifOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-24px)] bg-[#FFF8EF] text-[#513729] border border-[#EADCCB] rounded-2xl shadow-xl overflow-hidden z-50"
                    >
                      <div className="px-4 py-3 border-b border-[#EADCCB] bg-white flex items-center justify-between gap-2">
                        <div>
                          <h3 className="font-display text-sm font-semibold text-[#513729]">Notifications</h3>
                          <p className="text-[11px] text-[#513729]/65">
                            {unreadNotifications.length} unread alert(s)
                          </p>
                        </div>
                        {unreadNotifications.length > 0 && (
                          <button
                            type="button"
                            onClick={markAllRead}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C58B55] hover:underline cursor-pointer"
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                            Mark all read
                          </button>
                        )}
                      </div>

                      <div className="max-h-80 overflow-y-auto divide-y divide-[#EADCCB]/80">
                        {notifications.length === 0 ? (
                          <div className="py-10 px-4 text-center text-xs text-[#513729]/65">
                            All bakery stock levels and order queues look healthy.
                          </div>
                        ) : (
                          notifications.map((item) => {
                            const isUnread = !readIds.includes(item.id);
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => handleNotificationClick(item)}
                                className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                                  isUnread ? 'bg-white hover:bg-[#EADCCB]/30' : 'bg-[#FFF8EF]/60 opacity-75 hover:opacity-100'
                                }`}
                              >
                                <div
                                  className={`mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                    item.severity === 'urgent'
                                      ? 'bg-[#DC2626]/10 text-[#DC2626]'
                                      : item.severity === 'warning'
                                        ? 'bg-[#D97706]/10 text-[#D97706]'
                                        : 'bg-[#C58B55]/15 text-[#C58B55]'
                                  }`}
                                >
                                  {item.to === '/orders' ? (
                                    <ClipboardList className="w-3.5 h-3.5" />
                                  ) : item.to === '/products' ? (
                                    <Package className="w-3.5 h-3.5" />
                                  ) : (
                                    <AlertTriangle className="w-3.5 h-3.5" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-semibold text-[#513729] truncate">{item.title}</p>
                                  <p className="text-[11px] text-[#513729]/70 mt-0.5">{item.detail}</p>
                                </div>
                                {isUnread && (
                                  <span className="text-[10px] font-semibold text-[#C58B55] shrink-0">New</span>
                                )}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* User Profile Dropdown or Guest Auth Buttons */}
            {guestMode ? (
              <div className="flex items-center gap-1.5">
                <Link
                  to="/login"
                  className="px-3 py-1.5 rounded-xl border border-[#FFF8EF]/25 text-xs font-medium text-[#FFF8EF] hover:bg-[#C58B55]/25 transition-colors whitespace-nowrap"
                >
                  Login
                </Link>
                <Link
                  to="/signup"
                  className="px-3 py-1.5 rounded-xl bg-[#C58B55] text-xs font-semibold text-white hover:bg-[#b57a44] transition-colors whitespace-nowrap"
                >
                  Sign Up
                </Link>
              </div>
            ) : (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  aria-label="Open user profile menu"
                  aria-expanded={profileOpen}
                  className={`inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-xl border transition-colors cursor-pointer ${
                    profileOpen
                      ? 'bg-[#C58B55] border-[#C58B55] text-white'
                      : 'border-[#FFF8EF]/20 bg-[#3e291e]/60 hover:bg-[#C58B55]/25 text-[#FFF8EF]'
                  }`}
                >
                  {profile?.photoURL ? (
                    <img
                      src={profile.photoURL}
                      alt={profile.displayName}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-lg object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-lg bg-[#C58B55] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                      {initials}
                    </div>
                  )}
                  <div className="hidden sm:block text-left leading-tight max-w-[130px]">
                    <p className="text-xs font-semibold truncate">{profile?.displayName || 'User'}</p>
                    <p className="text-[10px] text-[#EADCCB]/85 capitalize truncate">
                      {isAdmin ? 'Admin' : isCustomer ? 'Customer' : profile?.role || 'Staff'}
                    </p>
                  </div>
                  <ChevronDown
                    className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                      profileOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 mt-2 w-64 bg-[#FFF8EF] text-[#513729] border border-[#EADCCB] rounded-2xl shadow-xl overflow-hidden z-50"
                    >
                      <div className="p-4 bg-white border-b border-[#EADCCB]">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-[#513729] text-[#FFF8EF] text-sm font-semibold flex items-center justify-center shrink-0">
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#513729] truncate">{profile?.displayName}</p>
                            <p className="text-xs text-[#513729]/65 truncate">{profile?.email}</p>
                          </div>
                        </div>
                        <div className="mt-3 pt-2.5 border-t border-[#EADCCB]/70 flex items-center justify-between text-[11px] text-[#513729]/75">
                          <span className="inline-flex items-center gap-1 capitalize font-medium text-[#513729]">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#C58B55]" />
                            {isAdmin ? 'Administrator' : isCustomer ? 'Customer' : profile?.role}
                          </span>
                          <span>{isPreviewMode ? 'Preview Mode' : 'Cloud Synced'}</span>
                        </div>
                      </div>

                      <div className="p-1.5 space-y-0.5">
                        {isCustomer && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setProfileOpen(false);
                                navigate('/my-orders');
                              }}
                              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#513729] hover:bg-[#EADCCB]/50 transition-colors cursor-pointer"
                            >
                              <ClipboardList className="w-4 h-4 text-[#C58B55]" />
                              <span>My Orders</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setProfileOpen(false);
                                navigate('/profile');
                              }}
                              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#513729] hover:bg-[#EADCCB]/50 transition-colors cursor-pointer"
                            >
                              <UserIcon className="w-4 h-4 text-[#C58B55]" />
                              <span>My Profile</span>
                            </button>
                          </>
                        )}

                        {!isStorefrontMode && canAccess('settings') && (
                          <button
                            type="button"
                            onClick={() => {
                              setProfileOpen(false);
                              navigate('/settings');
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#513729] hover:bg-[#EADCCB]/50 transition-colors cursor-pointer"
                          >
                            <Settings className="w-4 h-4 text-[#C58B55]" />
                            <span>Bakery & Account Settings</span>
                          </button>
                        )}

                        {isPreviewMode && (
                          <button
                            type="button"
                            onClick={handleLogout}
                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#513729] hover:bg-[#EADCCB]/50 transition-colors cursor-pointer"
                          >
                            <UserIcon className="w-4 h-4 text-[#C58B55]" />
                            <span>Sign in with Firebase</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#DC2626] hover:bg-[#DC2626]/10 transition-colors cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>{isPreviewMode ? 'Exit Preview & Logout' : 'Logout'}</span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Role-Based Left-Side Vertical Hamburger Sidebar Drawer */}
      <SidebarDrawer
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        isStorefrontMode={isStorefrontMode}
        guestMode={guestMode}
        homePath={homePath}
        bakeryName={settings.bakeryName || 'CRAVEBAKE'}
        logoUrl={settings.logoUrl}
        profile={profile}
        initials={initials}
        isAdmin={isAdmin}
        isCustomer={isCustomer}
        isPreviewMode={isPreviewMode}
        customerNavItems={customerNavItems}
        cartItemCount={itemCount}
        primaryAdminRoutes={primaryDesktopRoutes}
        secondaryAdminRoutes={secondaryDesktopRoutes}
        unreadNotificationsCount={unreadNotifications.length}
        onOpenNotifications={() => setNotifOpen(true)}
        onLogout={handleLogout}
      />
    </>
  );
};
