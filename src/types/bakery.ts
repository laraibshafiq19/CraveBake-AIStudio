export type UserRole = 'admin' | 'manager' | 'cashier' | 'baker' | 'staff' | 'rider' | 'customer';

export type NavPageId =
  | 'dashboard'
  | 'pos'
  | 'sales_history'
  | 'products'
  | 'categories'
  | 'inventory'
  | 'ingredients'
  | 'orders'
  | 'kitchen'
  | 'deliveries'
  | 'customers'
  | 'suppliers'
  | 'purchases'
  | 'expenses'
  | 'employees'
  | 'attendance'
  | 'reports'
  | 'settings';

export interface UserProfile {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  role: UserRole;
  permissions: NavPageId[];
  active: boolean;
  riderAvailable?: boolean;
  photoURL?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  description?: string;
  displayOrder: number;
  active: boolean;
  ownerId: string;
  memberUids: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  description?: string;
  sellingPrice: number;
  costPrice: number;
  stockQuantity: number;
  lowStockThreshold: number;
  imageUrl?: string;
  active: boolean;
  ownerId: string;
  memberUids: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SaleItem {
  productId: string;
  name: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  costPrice: number;
  lineTotal: number;
}

export type PaymentMethod = 'Cash' | 'Card' | 'Online / JazzCash / EasyPaisa' | 'Other';

export interface Sale {
  id: string;
  receiptNumber: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  taxRate: number;
  taxAmount: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  customerId?: string;
  customerName?: string;
  cashierName: string;
  status: 'completed' | 'refunded';
  ownerId: string;
  memberUids: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type OrderStatus =
  | 'New'
  | 'Pending'
  | 'Order Placed'
  | 'Confirmed'
  | 'Order Confirmed'
  | 'Processing'
  | 'Preparing'
  | 'Ready'
  | 'Ready for Pickup'
  | 'Rider Assigned'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';
export type OrderPaymentStatus = 'Unpaid' | 'Partial' | 'Paid';

export interface CustomCakeDetails {
  size: string;
  flavor: string;
  creamType?: string;
  design: string;
  toppings?: string[];
  message: string;
  referenceImageUrl?: string;
}

export interface CustomizationChargeItem {
  label: string;
  amount: number;
}

export type CustomizationCategoryType =
  | 'cake'
  | 'mithai'
  | 'brownie'
  | 'donut'
  | 'biscuit'
  | 'bread'
  | 'other';

export interface ItemCustomization {
  categoryType?: CustomizationCategoryType;
  portionSize?: string;
  flavorOrFilling?: string;
  creamType?: string;
  cakeDesign?: string;
  toppings?: string[];
  requestedChanges?: string[];
  sweetnessOrDietary?: string;
  packagingOption?: string;
  customMessage?: string;
  specialNote?: string;
  extraPrice?: number;
  chargeBreakdown?: CustomizationChargeItem[];
}

export interface OrderItem {
  productId?: string;
  name: string;
  quantity: number;
  unitPrice: number;
  baseUnitPrice?: number;
  imageUrl?: string;
  customization?: ItemCustomization;
}

export interface OrderTrackingEvent {
  status: string;
  timestamp: string;
  note?: string;
  actorRole?: string;
  actorName?: string;
}

export interface RiderLocation {
  lat: number;
  lng: number;
  accuracy?: number;
  updatedAt: string;
}

export interface OrderSecret {
  id: string;
  orderId: string;
  ownerId: string;
  otpCode: string;
  verified: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BakeryOrder {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  customerId?: string;
  items: OrderItem[];
  subtotal?: number;
  discountRate?: number;
  discountAmount?: number;
  totalAmount: number;
  advancePaid: number;
  orderDate: string;
  deliveryDate: string;
  status: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  specialInstructions?: string;
  deliveryAddress?: string;
  paymentMethod?: string;
  isCustomCake: boolean;
  customCake?: CustomCakeDetails;
  isCounterPickup?: boolean;
  trackingHistory?: OrderTrackingEvent[];
  assignedRiderId?: string;
  assignedRiderName?: string;
  assignedRiderPhone?: string;
  riderAssignedAt?: unknown;
  awaitingRider?: boolean;
  prepStartedAt?: unknown;
  readyAt?: unknown;
  outForDeliveryAt?: unknown;
  deliveredAt?: unknown;
  otpVerified?: boolean;
  estimatedPrepMinutes?: number;
  estimatedDeliveryMinutes?: number;
  estimatedArrivalStart?: string;
  estimatedArrivalEnd?: string;
  etaNote?: string;
  riderLocation?: RiderLocation;
  deliveryCoordinates?: { lat: number; lng: number };
  ownerId: string;
  memberUids: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  totalSpending: number;
  ordersCount: number;
  loyaltyPoints: number;
  ownerId: string;
  memberUids: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson?: string;
  phone: string;
  email?: string;
  address?: string;
  supplyCategory?: string;
  totalPurchased: number;
  totalPaid: number;
  outstandingBalance: number;
  ownerId: string;
  memberUids: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Purchase {
  id: string;
  invoiceNumber: string;
  supplierId: string;
  supplierName: string;
  ingredientId?: string;
  ingredientName: string;
  quantity: number;
  unit: string;
  unitCost: number;
  totalCost: number;
  paidAmount: number;
  purchaseDate: string;
  status: 'Received' | 'Partial Payment' | 'Paid' | 'Pending';
  ownerId: string;
  memberUids: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Ingredient {
  id: string;
  name: string;
  unit: string;
  stockQuantity: number;
  lowStockThreshold: number;
  costPerUnit: number;
  expiryDate: string;
  supplierName?: string;
  ownerId: string;
  memberUids: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InventoryMovement {
  id: string;
  itemType: 'ingredient' | 'product';
  itemId: string;
  itemName: string;
  movementType: 'IN' | 'OUT' | 'ADJUSTMENT';
  quantity: number;
  unit: string;
  reason: string;
  recordedBy: string;
  ownerId: string;
  memberUids: string[];
  createdAt?: unknown;
}

export type ExpenseCategory =
  | 'Electricity'
  | 'Gas'
  | 'Rent'
  | 'Salaries'
  | 'Raw Materials'
  | 'Packaging'
  | 'Transportation'
  | 'Other';

export interface Expense {
  id: string;
  category: ExpenseCategory;
  title: string;
  amount: number;
  expenseDate: string;
  paymentMethod?: string;
  notes?: string;
  ownerId: string;
  memberUids: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type EmployeeRole =
  | 'Manager'
  | 'Head Baker'
  | 'Pastry Chef'
  | 'Cashier'
  | 'Decorator'
  | 'Delivery Rider'
  | 'Helper';

export interface Employee {
  id: string;
  name: string;
  role: EmployeeRole;
  phone: string;
  email?: string;
  monthlySalary: number;
  joinDate: string;
  status: 'Active' | 'On Leave' | 'Inactive';
  permissions: NavPageId[];
  leaveBalance: number;
  ownerId: string;
  memberUids: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  date: string;
  status: 'Present' | 'Absent' | 'Late' | 'Leave';
  checkIn?: string;
  checkOut?: string;
  notes?: string;
  ownerId: string;
  memberUids: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BakerySettings {
  id: string;
  bakeryName: string;
  tagline?: string;
  phone?: string;
  email?: string;
  address?: string;
  logoUrl?: string;
  currency: 'PKR';
  taxRate: number;
  taxLabel?: string;
  receiptHeader?: string;
  receiptFooter?: string;
  ownerId: string;
  memberUids: string[];
  updatedAt?: unknown;
}
