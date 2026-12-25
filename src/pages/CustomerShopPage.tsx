import React from 'react';
import { useAuth } from '../context/AuthContext';
import { Layout } from '../components/Layout';
import { Navbar } from '../components/Navbar';
import { CustomerCatalogView } from './CustomerHomePage';

export const CustomerShopPage: React.FC = () => {
  const { profile, needsEmailVerification } = useAuth();
  const isAuthenticatedCustomer = Boolean(profile && profile.role === 'customer' && !needsEmailVerification);

  if (isAuthenticatedCustomer) {
    return (
      <Layout>
        <CustomerCatalogView />
      </Layout>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFF8EF] flex flex-col">
      <Navbar guestMode />
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
        <CustomerCatalogView isGuest />
      </main>
    </div>
  );
};
