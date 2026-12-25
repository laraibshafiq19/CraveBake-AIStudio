import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  ChevronDown,
  ClipboardList,
  Croissant,
  LogOut,
  MoreHorizontal,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  User as UserIcon,
  X,
} from 'lucide-react';
import { RouteConfig } from '../navigation/routes';
import { UserProfile } from '../types/bakery';
import { BakeryImage } from './BakeryImage';

export interface CustomerNavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface SidebarDrawerProps {
  open: boolean;
  onClose: () => void;
  isStorefrontMode: boolean;
  guestMode: boolean;
  homePath: string;
  bakeryName: string;
  logoUrl?: string;
  profile: UserProfile | null;
  initials: string;
  isAdmin: boolean;
  isCustomer: boolean;
  isPreviewMode: boolean;
  customerNavItems: CustomerNavItem[];
  cartItemCount: number;
  primaryAdminRoutes: RouteConfig[];
  secondaryAdminRoutes: RouteConfig[];
  unreadNotificationsCount: number;
  onOpenNotifications: () => void;
  onLogout: () => void;
}

export const SidebarDrawer: React.FC<SidebarDrawerProps> = ({
  open,
  onClose,
  isStorefrontMode,
  guestMode,
  homePath,
  bakeryName,
  logoUrl,
  profile,
  initials,
  isAdmin,
  isCustomer,
  isPreviewMode,
  customerNavItems,
  cartItemCount,
  primaryAdminRoutes,
  secondaryAdminRoutes,
  unreadNotificationsCount,
  onOpenNotifications,
  onLogout,
}) => {
  const location = useLocation();
  const isSecondaryActive = secondaryAdminRoutes.some((r) => location.pathname === r.path);
  const [moreExpanded, setMoreExpanded] = useState<boolean>(isSecondaryActive);

  useEffect(() => {
    if (isSecondaryActive) {
      setMoreExpanded(true);
    }
  }, [isSecondaryActive]);

  const roleLabel = isAdmin
    ? 'Administrator'
    : isCustomer
      ? 'Customer'
      : profile?.role === 'rider'
        ? 'Delivery Rider'
        : profile?.role || 'Staff';

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          {/* Outside-Click Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#513729]/55 backdrop-blur-[1px]"
            aria-hidden="true"
          />

          {/* Left Vertical Sidebar Panel */}
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            aria-label={isStorefrontMode ? 'Customer Navigation Sidebar' : 'Admin Navigation Sidebar'}
            className="fixed top-0 left-0 bottom-0 w-72 max-w-[85vw] bg-[#513729] text-[#FFF8EF] border-r border-[#3e291e] shadow-2xl flex flex-col z-10"
          >
            {/* Top Brand + Close Button */}
            <div className="px-4 h-16 border-b border-white/10 flex items-center justify-between shrink-0">
              <Link
                to={homePath}
                onClick={onClose}
                className="flex items-center gap-2.5 min-w-0 rounded-xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C58B55]"
              >
                {logoUrl ? (
                  <BakeryImage
                    src={logoUrl}
                    alt={bakeryName}
                    className="w-9 h-9 rounded-xl border border-[#C58B55]/40 shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-[#C58B55] flex items-center justify-center text-white shadow-xs shrink-0">
                    <Croissant className="w-5 h-5" />
                  </div>
                )}
                <span className="font-display text-lg font-bold tracking-tight text-[#FFF8EF] truncate">
                  {bakeryName || 'CRAVEBAKE'}
                </span>
              </Link>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close sidebar"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[#EADCCB] hover:bg-[#C58B55]/25 hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Navigation Items (Strictly Role-Separated) */}
            <nav
              aria-label={isStorefrontMode ? 'Customer Sidebar Links' : 'Admin Sidebar Links'}
              className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
            >
              {isStorefrontMode ? (
                <>
                  {customerNavItems.map((item) => {
                    const Icon = item.icon;
                    const isOrdersItem = item.to === '/my-orders';
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={onClose}
                        className={({ isActive }) => {
                          const active =
                            isActive ||
                            (isOrdersItem && location.pathname.startsWith('/track-order/'));
                          return `flex items-center justify-between px-3.5 min-h-[44px] rounded-xl text-sm font-medium transition-all duration-150 ${
                            active
                              ? 'bg-[#C58B55] text-white shadow-xs'
                              : 'text-[#FFF8EF]/85 hover:bg-[#C58B55]/25 hover:text-[#FFF8EF]'
                          }`;
                        }}
                      >
                        <span className="inline-flex items-center gap-3 min-w-0">
                          <Icon className="w-[18px] h-[18px] shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.to === '/cart' && cartItemCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-white/20 text-[11px] font-mono-num font-bold leading-none shrink-0">
                            {cartItemCount > 99 ? '99+' : cartItemCount}
                          </span>
                        )}
                      </NavLink>
                    );
                  })}
                </>
              ) : (
                <>
                  {primaryAdminRoutes.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.id}
                        to={item.path}
                        onClick={onClose}
                        className={({ isActive }) =>
                          `flex items-center gap-3 px-3.5 min-h-[42px] rounded-xl text-[13.5px] font-medium transition-all duration-150 ${
                            isActive
                              ? 'bg-[#C58B55] text-white shadow-xs'
                              : 'text-[#FFF8EF]/85 hover:bg-[#C58B55]/25 hover:text-[#FFF8EF]'
                          }`
                        }
                      >
                        <Icon className="w-[18px] h-[18px] shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </NavLink>
                    );
                  })}

                  {/* Notifications Action */}
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenNotifications();
                    }}
                    className="w-full flex items-center justify-between px-3.5 min-h-[42px] rounded-xl text-[13.5px] font-medium text-[#FFF8EF]/85 hover:bg-[#C58B55]/25 hover:text-[#FFF8EF] transition-all duration-150 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-3 min-w-0">
                      <Bell className="w-[18px] h-[18px] shrink-0" />
                      <span className="truncate">Notifications</span>
                    </span>
                    {unreadNotificationsCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#C58B55] text-white text-[11px] font-mono-num font-bold leading-none shrink-0">
                        {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                      </span>
                    )}
                  </button>

                  {/* More Modules (Ingredients, Purchases, Expenses, Employees, Attendance) */}
                  {secondaryAdminRoutes.length > 0 && (
                    <div className="pt-1">
                      <button
                        type="button"
                        aria-expanded={moreExpanded}
                        onClick={() => setMoreExpanded((v) => !v)}
                        className={`w-full flex items-center justify-between px-3.5 min-h-[42px] rounded-xl text-[13.5px] font-medium transition-all duration-150 cursor-pointer ${
                          isSecondaryActive
                            ? 'bg-[#C58B55]/30 text-[#FFF8EF] border border-[#C58B55]/50'
                            : 'text-[#FFF8EF]/85 hover:bg-[#C58B55]/25 hover:text-[#FFF8EF]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-3 min-w-0">
                          <MoreHorizontal className="w-[18px] h-[18px] shrink-0" />
                          <span className="truncate">More</span>
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                            moreExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      <AnimatePresence initial={false}>
                        {moreExpanded && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.16 }}
                            className="overflow-hidden"
                          >
                            <div className="mt-1 ml-3 pl-3 border-l border-white/15 space-y-1">
                              {secondaryAdminRoutes.map((item) => {
                                const Icon = item.icon;
                                return (
                                  <NavLink
                                    key={item.id}
                                    to={item.path}
                                    onClick={onClose}
                                    className={({ isActive }) =>
                                      `flex items-center gap-2.5 px-3 min-h-[38px] rounded-xl text-xs font-medium transition-all duration-150 ${
                                        isActive
                                          ? 'bg-[#C58B55] text-white shadow-xs'
                                          : 'text-[#FFF8EF]/80 hover:bg-[#C58B55]/25 hover:text-[#FFF8EF]'
                                      }`
                                    }
                                  >
                                    <Icon className="w-4 h-4 shrink-0" />
                                    <span className="truncate">{item.label}</span>
                                  </NavLink>
                                );
                              })}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </>
              )}
            </nav>

            {/* Bottom Profile & Logout Section */}
            <div className="p-3.5 border-t border-white/10 bg-[#3e291e]/55 shrink-0 space-y-2.5">
              {guestMode ? (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={onClose}
                    className="min-h-[42px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-[#FFF8EF] inline-flex items-center justify-center transition-colors"
                  >
                    Login
                  </Link>
                  <Link
                    to="/signup"
                    onClick={onClose}
                    className="min-h-[42px] px-3 rounded-xl bg-[#C58B55] hover:bg-[#b57a44] text-xs font-semibold text-white inline-flex items-center justify-center transition-colors"
                  >
                    Create Account
                  </Link>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-3 px-2 py-1.5 rounded-xl bg-white/5">
                    {profile?.photoURL ? (
                      <img
                        src={profile.photoURL}
                        alt={profile.displayName}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-xl object-cover shrink-0 border border-[#C58B55]/50"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-xl bg-[#C58B55] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                        {initials}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#FFF8EF] truncate">
                        {profile?.displayName || 'CRAVEBAKE User'}
                      </p>
                      <p className="text-[11px] text-[#EADCCB]/80 flex items-center gap-1 truncate capitalize">
                        <ShieldCheck className="w-3 h-3 text-[#C58B55] shrink-0" />
                        <span className="truncate">
                          {roleLabel} · {isPreviewMode ? 'Preview' : 'Synced'}
                        </span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onLogout}
                    className="w-full min-h-[42px] px-4 rounded-xl bg-white/10 hover:bg-[#C58B55] text-xs font-semibold text-[#FFF8EF] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>{isPreviewMode ? 'Exit Preview & Logout' : 'Logout'}</span>
                  </button>
                </>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};

export const CUSTOMER_GUEST_NAV: CustomerNavItem[] = [
  { label: 'Home & Menu', to: '/shop', icon: Croissant },
  { label: 'Customize Order', to: '/customize', icon: SlidersHorizontal },
  { label: 'Shopping Cart', to: '/cart', icon: ShoppingBag },
];

export const CUSTOMER_AUTH_NAV: CustomerNavItem[] = [
  { label: 'Home & Menu', to: '/home', icon: Croissant },
  { label: 'Customize Order', to: '/customize', icon: SlidersHorizontal },
  { label: 'Shopping Cart', to: '/cart', icon: ShoppingBag },
  { label: 'My Orders', to: '/my-orders', icon: ClipboardList },
  { label: 'My Profile', to: '/profile', icon: UserIcon },
];
