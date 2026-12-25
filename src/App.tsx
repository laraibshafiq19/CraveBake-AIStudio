import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Croissant, LogOut, ShieldAlert } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './context/AuthContext';
import { BakeryDataProvider, useBakeryData } from './context/BakeryDataContext';
import { CartProvider } from './context/CartContext';
import { EmailVerificationCard } from './components/EmailVerificationCard';
import { Layout } from './components/Layout';
import { APP_ROUTES, getRoutePath } from './navigation/routes';
import { NavPageId } from './types/bakery';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { CustomerHomePage } from './pages/CustomerHomePage';
import { CustomerShopPage } from './pages/CustomerShopPage';
import { CustomerCustomizePage } from './pages/CustomerCustomizePage';
import { CustomerCartCheckoutPage } from './pages/CustomerCartCheckoutPage';
import { CustomerOrdersPage } from './pages/CustomerOrdersPage';
import { CustomerOrderTrackingPage } from './pages/CustomerOrderTrackingPage';
import { CustomerProfilePage } from './pages/CustomerProfilePage';
import { DashboardPage } from './pages/DashboardPage';
import { POSPage } from './pages/POSPage';
import { SalesHistoryPage } from './pages/SalesHistoryPage';
import { ProductsPage } from './pages/ProductsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { InventoryPage } from './pages/InventoryPage';
import { IngredientsPage } from './pages/IngredientsPage';
import { OrdersPage } from './pages/OrdersPage';
import { StaffKitchenPage } from './pages/StaffKitchenPage';
import { RiderDeliveriesPage } from './pages/RiderDeliveriesPage';
import { CustomersPage } from './pages/CustomersPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { PurchasesPage } from './pages/PurchasesPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { EmployeesPage } from './pages/EmployeesPage';
import { AttendancePage } from './pages/AttendancePage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

const ProtectedModule: React.FC<{ pageId: NavPageId; children: React.ReactNode }> = ({
  pageId,
  children,
}) => {
  const { canAccess, isCustomer, isPreviewMode } = useAuth();
  const { dataLoading } = useBakeryData();

  if (isCustomer) {
    return <Navigate to="/home" replace />;
  }

  if (!canAccess(pageId)) {
    return (
      <div className="bg-white border border-[#EADCCB] rounded-2xl p-10 text-center max-w-md mx-auto mt-10">
        <ShieldAlert className="w-8 h-8 text-[#D97706] mx-auto mb-3" />
        <h2 className="font-display text-lg font-semibold text-[#513729]">Access Restricted</h2>
        <p className="text-xs text-[#513729]/70 mt-1">
          Your role does not have permission to view this module. Contact your bakery administrator.
        </p>
      </div>
    );
  }

  if (dataLoading && !isPreviewMode) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-[#EADCCB] animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-white border border-[#EADCCB] animate-pulse" />
      </div>
    );
  }

  return <>{children}</>;
};

const CustomerOnlyRoute: React.FC<{ homeRedirect: string; children: React.ReactNode }> = ({
  homeRedirect,
  children,
}) => {
  const { isCustomer } = useAuth();
  if (!isCustomer) {
    return <Navigate to={homeRedirect} replace />;
  }
  return <Layout>{children}</Layout>;
};

const WorkspaceShell: React.FC = () => {
  const {
    profile,
    loading,
    isPreviewMode,
    needsEmailVerification,
    canAccess,
    isAdmin,
    isRider,
    isCustomer,
    logout,
  } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFF8EF] flex flex-col items-center justify-center p-6">
        <div className="w-12 h-12 rounded-2xl bg-[#513729] flex items-center justify-center text-[#FFF8EF] mb-3">
          <Croissant className="w-6 h-6" />
        </div>
        <p className="font-display text-lg font-semibold text-[#513729]">CRAVEBAKE</p>
        <p className="text-xs text-[#513729]/65 mt-1">Connecting bakery workspace...</p>
      </div>
    );
  }

  const isAuthenticated = Boolean((profile || isPreviewMode) && !needsEmailVerification);

  const firstStaffRoute =
    APP_ROUTES.find((r) => canAccess(r.id))?.path || getRoutePath('pos');
  const roleHomePath = isAdmin
    ? '/dashboard'
    : isRider
      ? '/deliveries'
      : isCustomer
        ? '/home'
        : firstStaffRoute;

  const renderAuthGate = (AuthComponent: React.ReactNode) => {
    if (needsEmailVerification) return <EmailVerificationCard />;
    if (isAuthenticated) return <Navigate to={roleHomePath} replace />;
    return <>{AuthComponent}</>;
  };

  const renderCustomerProtected = (element: React.ReactNode) => {
    if (needsEmailVerification) return <EmailVerificationCard />;
    if (!isAuthenticated) return <Navigate to="/login" replace />;
    return <CustomerOnlyRoute homeRedirect={roleHomePath}>{element}</CustomerOnlyRoute>;
  };

  const renderProtected = (pageId: NavPageId, element: React.ReactNode) => {
    if (needsEmailVerification) return <EmailVerificationCard />;
    if (!isAuthenticated) return <Navigate to="/login" replace />;
    if (profile && !profile.active && !isPreviewMode) {
      return (
        <div className="min-h-screen bg-[#FFF8EF] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#EADCCB] rounded-2xl p-8 text-center space-y-3">
            <ShieldAlert className="w-9 h-9 text-[#DC2626] mx-auto" />
            <h2 className="font-display text-xl font-semibold text-[#513729]">Account Inactive</h2>
            <p className="text-xs text-[#513729]/75 leading-relaxed">
              Your CRAVEBAKE account is currently deactivated. Please contact an administrator to restore access.
            </p>
            <button
              type="button"
              onClick={logout}
              className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#513729] text-white text-xs font-medium hover:bg-[#3f2a1f] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Back to Login
            </button>
          </div>
        </div>
      );
    }
    return (
      <Layout>
        <ProtectedModule pageId={pageId}>{element}</ProtectedModule>
      </Layout>
    );
  };

  return (
    <Routes>
      {/* Public Authentication & Guest Storefront Routes (browse products without admin login) */}
      <Route path="/login" element={renderAuthGate(<LoginPage />)} />
      <Route path="/signup" element={renderAuthGate(<SignupPage />)} />
      <Route path="/shop" element={<CustomerShopPage />} />
      <Route path="/menu" element={<CustomerShopPage />} />
      <Route path="/customize" element={<CustomerCustomizePage />} />
      <Route path="/cart" element={<CustomerCartCheckoutPage />} />
      <Route path="/checkout" element={<CustomerCartCheckoutPage />} />

      {/* Customer Protected Storefront Routes */}
      <Route path="/home" element={renderCustomerProtected(<CustomerHomePage />)} />
      <Route path="/my-orders" element={renderCustomerProtected(<CustomerOrdersPage />)} />
      <Route path="/my-orders/:orderId" element={renderCustomerProtected(<CustomerOrderTrackingPage />)} />
      <Route path="/track-order/:orderId" element={renderCustomerProtected(<CustomerOrderTrackingPage />)} />
      <Route path="/profile" element={renderCustomerProtected(<CustomerProfilePage />)} />

      {/* Root Redirect */}
      <Route
        path="/"
        element={
          needsEmailVerification ? (
            <EmailVerificationCard />
          ) : !isAuthenticated ? (
            <Navigate to="/login" replace />
          ) : (
            <Navigate to={roleHomePath} replace />
          )
        }
      />

      {/* Protected Admin & Staff Operational Routes */}
      <Route path="/dashboard" element={renderProtected('dashboard', <DashboardPage />)} />
      <Route path="/pos" element={renderProtected('pos', <POSPage />)} />
      <Route path="/sales-history" element={renderProtected('sales_history', <SalesHistoryPage />)} />
      <Route path="/products" element={renderProtected('products', <ProductsPage />)} />
      <Route path="/categories" element={renderProtected('categories', <CategoriesPage />)} />
      <Route path="/inventory" element={renderProtected('inventory', <InventoryPage />)} />
      <Route path="/ingredients" element={renderProtected('ingredients', <IngredientsPage />)} />
      <Route path="/orders" element={renderProtected('orders', <OrdersPage />)} />
      <Route path="/kitchen" element={renderProtected('kitchen', <StaffKitchenPage />)} />
      <Route path="/deliveries" element={renderProtected('deliveries', <RiderDeliveriesPage />)} />
      <Route path="/customers" element={renderProtected('customers', <CustomersPage />)} />
      <Route path="/suppliers" element={renderProtected('suppliers', <SuppliersPage />)} />
      <Route path="/purchases" element={renderProtected('purchases', <PurchasesPage />)} />
      <Route path="/expenses" element={renderProtected('expenses', <ExpensesPage />)} />
      <Route path="/employees" element={renderProtected('employees', <EmployeesPage />)} />
      <Route path="/attendance" element={renderProtected('attendance', <AttendancePage />)} />
      <Route path="/reports" element={renderProtected('reports', <ReportsPage />)} />
      <Route path="/settings" element={renderProtected('settings', <SettingsPage />)} />

      <Route
        path="*"
        element={
          needsEmailVerification ? (
            <EmailVerificationCard />
          ) : !isAuthenticated ? (
            <Navigate to="/login" replace />
          ) : (
            <Navigate to={roleHomePath} replace />
          )
        }
      />
    </Routes>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <BakeryDataProvider>
            <CartProvider>
              <WorkspaceShell />
            </CartProvider>
          </BakeryDataProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

