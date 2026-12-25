import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useBakeryData } from '../context/BakeryDataContext';
import { APP_ROUTES } from '../navigation/routes';
import { Navbar } from './Navbar';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { isPreviewMode, exitPreviewMode, isCustomer, isRider } = useAuth();
  const { products, seedSampleDataToFirestore } = useBakeryData();
  const location = useLocation();
  const [seeding, setSeeding] = useState(false);

  const customerRouteHeaders: Record<string, { section: string; label: string }> = {
    '/home': { section: 'Bakery Storefront', label: 'Fresh Bakery Menu' },
    '/shop': { section: 'Bakery Storefront', label: 'Fresh Bakery Menu' },
    '/customize': { section: 'Bakery Storefront', label: 'Customize Your Order' },
    '/cart': { section: 'Bakery Storefront', label: 'Shopping Cart & Checkout' },
    '/checkout': { section: 'Bakery Storefront', label: 'Shopping Cart & Checkout' },
    '/my-orders': { section: 'Customer Account', label: 'My Orders' },
    '/profile': { section: 'Customer Account', label: 'My Profile' },
  };

  const isOrderTrackingRoute =
    location.pathname.startsWith('/track-order/') ||
    location.pathname.startsWith('/my-orders/');

  const currentRoute =
    customerRouteHeaders[location.pathname] ||
    (isOrderTrackingRoute
      ? { section: 'Customer Account', label: 'Track My Order' }
      : isCustomer
        ? customerRouteHeaders['/home']
        : APP_ROUTES.find((r) => r.path === location.pathname) || APP_ROUTES[0]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedSampleDataToFirestore();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF8EF] flex flex-col">
      <Navbar />

      {isPreviewMode && (
        <div className="bg-[#EADCCB]/65 border-b border-[#EADCCB] px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-[#513729]">
          <span>
            Sample Preview Mode · Exploring sample Pakistani bakery records (not saved to Cloud Firestore).
          </span>
          <button
            type="button"
            onClick={exitPreviewMode}
            className="font-semibold text-[#513729] underline hover:text-[#C58B55] cursor-pointer"
          >
            Sign in with Firebase for Cloud Persistence
          </button>
        </div>
      )}

      {!isPreviewMode && !isCustomer && !isRider && products.length === 0 && (
        <div className="bg-white border-b border-[#EADCCB] px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#513729]">
          <span>
            Your live Cloud Firestore database is connected and empty. Add your own items or load starter bakery items.
          </span>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeed}
            className="px-3.5 py-1.5 rounded-lg bg-[#C58B55] text-white font-medium hover:bg-[#b07946] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {seeding ? 'Seeding Cloud Database...' : 'Load Starter Bakery Catalog'}
          </button>
        </div>
      )}

      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto min-w-0">
        <div className="mb-5 flex items-center justify-between gap-4 border-b border-[#EADCCB] pb-3.5">
          <div className="min-w-0">
            <p className="text-xs text-[#513729]/60">{currentRoute.section}</p>
            <h1 className="font-display text-2xl font-semibold text-[#513729] tracking-tight truncate">
              {currentRoute.label}
            </h1>
          </div>
        </div>
        {children}
      </main>
    </div>
  );
};
