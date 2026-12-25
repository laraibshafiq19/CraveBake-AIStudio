import React from 'react';
import {
  BarChart3,
  Bike,
  Boxes,
  CalendarCheck,
  ChefHat,
  ClipboardList,
  Flame,
  LayoutDashboard,
  Package,
  Receipt,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Truck,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { NavPageId } from '../types/bakery';

export interface RouteConfig {
  id: NavPageId;
  path: string;
  label: string;
  section: string;
  primaryDesktop: boolean;
  icon: React.ComponentType<{ className?: string }>;
}

export const APP_ROUTES: RouteConfig[] = [
  { id: 'dashboard', path: '/dashboard', label: 'Dashboard', section: 'Operations', primaryDesktop: true, icon: LayoutDashboard },
  { id: 'pos', path: '/pos', label: 'POS', section: 'Operations', primaryDesktop: true, icon: ShoppingCart },
  { id: 'sales_history', path: '/sales-history', label: 'Sales History', section: 'Operations', primaryDesktop: true, icon: Receipt },
  { id: 'products', path: '/products', label: 'Products', section: 'Catalog & Stock', primaryDesktop: true, icon: Package },
  { id: 'categories', path: '/categories', label: 'Categories', section: 'Catalog & Stock', primaryDesktop: true, icon: Tag },
  { id: 'inventory', path: '/inventory', label: 'Inventory', section: 'Catalog & Stock', primaryDesktop: true, icon: Boxes },
  { id: 'orders', path: '/orders', label: 'Orders', section: 'Operations', primaryDesktop: true, icon: ClipboardList },
  { id: 'kitchen', path: '/kitchen', label: 'Kitchen Queue', section: 'Operations', primaryDesktop: true, icon: Flame },
  { id: 'deliveries', path: '/deliveries', label: 'Rider Deliveries', section: 'Operations', primaryDesktop: true, icon: Bike },
  { id: 'customers', path: '/customers', label: 'Customers', section: 'Relations & Supply', primaryDesktop: true, icon: Users },
  { id: 'suppliers', path: '/suppliers', label: 'Suppliers', section: 'Relations & Supply', primaryDesktop: true, icon: Truck },
  { id: 'reports', path: '/reports', label: 'Reports', section: 'Finance & Team', primaryDesktop: true, icon: BarChart3 },
  { id: 'settings', path: '/settings', label: 'Settings', section: 'Finance & Team', primaryDesktop: true, icon: Settings },
  { id: 'ingredients', path: '/ingredients', label: 'Ingredients', section: 'Catalog & Stock', primaryDesktop: false, icon: ChefHat },
  { id: 'purchases', path: '/purchases', label: 'Purchases', section: 'Relations & Supply', primaryDesktop: false, icon: ShoppingBag },
  { id: 'expenses', path: '/expenses', label: 'Expenses', section: 'Finance & Team', primaryDesktop: false, icon: Wallet },
  { id: 'employees', path: '/employees', label: 'Employees', section: 'Finance & Team', primaryDesktop: false, icon: UserCheck },
  { id: 'attendance', path: '/attendance', label: 'Attendance', section: 'Finance & Team', primaryDesktop: false, icon: CalendarCheck },
];

export function getRoutePath(pageId: NavPageId): string {
  return APP_ROUTES.find((r) => r.id === pageId)?.path || '/dashboard';
}
