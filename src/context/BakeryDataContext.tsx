import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AttendanceRecord,
  BakeryOrder,
  BakerySettings,
  Category,
  Customer,
  Employee,
  Expense,
  Ingredient,
  InventoryMovement,
  ItemCustomization,
  NavPageId,
  OrderPaymentStatus,
  OrderSecret,
  OrderStatus,
  OrderTrackingEvent,
  PaymentMethod,
  Product,
  Purchase,
  RiderLocation,
  Sale,
  SaleItem,
  Supplier,
  UserProfile,
  UserRole,
} from '../types/bakery';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  BAKERY_IMAGE_GALLERY,
  DEFAULT_SETTINGS,
  LEGACY_SEED_CATEGORY_IDS,
  LEGACY_SEED_PRODUCT_IDS,
  SAMPLE_ATTENDANCE,
  SAMPLE_CATEGORIES,
  SAMPLE_CUSTOMERS,
  SAMPLE_EMPLOYEES,
  SAMPLE_EXPENSES,
  SAMPLE_INGREDIENTS,
  SAMPLE_INVENTORY_MOVEMENTS,
  SAMPLE_ORDERS,
  SAMPLE_PRODUCTS,
  SAMPLE_PURCHASES,
  SAMPLE_SALES,
  SAMPLE_SUPPLIERS,
} from '../data/sampleData';
import { generateSafeId, sanitizeCode, toDateObject } from '../utils/formatters';
import {
  generateDeliveryOtpCode,
  getCanonicalStatusLabel,
  isCounterPickupAddress,
  isOrderActiveQueue,
} from '../utils/orderTracking';
import { calculateOrderEta } from '../utils/orderEta';
import { sanitizeCustomization } from '../utils/itemCustomization';
import { calculateOrderPricing } from '../utils/orderPricing';
import { useAuth } from './AuthContext';

export interface RiderDirectoryEntry {
  id: string;
  uid: string;
  displayName: string;
  phone: string;
  available: boolean;
  active: boolean;
  activeOrderCount: number;
}

interface RawRiderProfileDoc {
  id: string;
  uid: string;
  displayName: string;
  phone?: string;
  available: boolean;
  active: boolean;
  ownerId: string;
  memberUids: string[];
}

interface BakeryDataContextValue {
  dataLoading: boolean;
  categories: Category[];
  products: Product[];
  storefrontCategories: Category[];
  storefrontProducts: Product[];
  sales: Sale[];
  orders: BakeryOrder[];
  orderSecrets: Record<string, OrderSecret>;
  riders: RiderDirectoryEntry[];
  mapsConfigured: boolean;
  customers: Customer[];
  suppliers: Supplier[];
  purchases: Purchase[];
  ingredients: Ingredient[];
  inventoryMovements: InventoryMovement[];
  expenses: Expense[];
  employees: Employee[];
  attendance: AttendanceRecord[];
  settings: BakerySettings;
  users: UserProfile[];

  // Actions
  seedSampleDataToFirestore: () => Promise<void>;
  syncMissingCatalogToFirestore: () => Promise<{ addedCategories: number; addedProducts: number }>;
  saveCategory: (input: Partial<Category> & { name: string }, id?: string) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  saveProduct: (input: Partial<Product> & { name: string; sku: string; category: string }, id?: string) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  completeSale: (input: {
    items: SaleItem[];
    subtotal: number;
    discount: number;
    taxRate: number;
    taxAmount: number;
    grandTotal: number;
    paymentMethod: PaymentMethod;
    customerId?: string;
    customerName?: string;
  }) => Promise<Sale>;
  refundSale: (saleId: string) => Promise<void>;
  saveOrder: (input: Omit<BakeryOrder, 'id' | 'ownerId' | 'memberUids' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<void>;
  placeCustomerOrder: (input: {
    customerName: string;
    customerPhone: string;
    deliveryAddress: string;
    deliveryDate: string;
    paymentMethod: string;
    specialInstructions?: string;
    items: Array<{
      productId?: string;
      name: string;
      quantity: number;
      unitPrice: number;
      baseUnitPrice?: number;
      imageUrl?: string;
      customization?: ItemCustomization;
    }>;
    subtotal?: number;
    discountRate?: number;
    discountAmount?: number;
    totalAmount: number;
  }) => Promise<BakeryOrder>;
  cancelCustomerOrder: (orderId: string) => Promise<void>;
  markOrderPaid: (id: string, paymentStatus: OrderPaymentStatus, advancePaid: number) => Promise<void>;
  confirmOrder: (orderId: string) => Promise<void>;
  startOrderPreparation: (orderId: string) => Promise<void>;
  markOrderReady: (orderId: string) => Promise<void>;
  retryRiderAssignment: (orderId: string) => Promise<boolean>;
  startOrderDelivery: (orderId: string) => Promise<void>;
  updateOrderStatus: (orderId: string, nextStatus: OrderStatus) => Promise<void>;
  updateOrderRiderLocation: (orderId: string, location: RiderLocation) => Promise<void>;
  verifyDeliveryOtpAndComplete: (orderId: string, otpInput: string) => Promise<void>;
  deleteOrder: (id: string) => Promise<void>;
  saveCustomer: (input: Partial<Customer> & { name: string; phone: string }, id?: string) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;
  saveSupplier: (input: Partial<Supplier> & { name: string; phone: string }, id?: string) => Promise<void>;
  deleteSupplier: (id: string) => Promise<void>;
  recordSupplierPayment: (supplierId: string, paymentAmount: number) => Promise<void>;
  recordPurchase: (input: {
    invoiceNumber: string;
    supplierId: string;
    supplierName: string;
    ingredientId?: string;
    ingredientName: string;
    quantity: number;
    unit: string;
    unitCost: number;
    paidAmount: number;
    purchaseDate: string;
  }) => Promise<void>;
  updatePurchasePayment: (purchaseId: string, paidAmount: number) => Promise<void>;
  saveIngredient: (input: Partial<Ingredient> & { name: string; unit: string }, id?: string) => Promise<void>;
  deleteIngredient: (id: string) => Promise<void>;
  recordStockMovement: (input: {
    itemType: 'ingredient' | 'product';
    itemId: string;
    movementType: 'IN' | 'OUT' | 'ADJUSTMENT';
    quantity: number;
    reason: string;
  }) => Promise<void>;
  saveExpense: (input: Partial<Expense> & { category: Expense['category']; title: string; amount: number; expenseDate: string }, id?: string) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  saveEmployee: (input: Partial<Employee> & { name: string; role: Employee['role']; phone: string }, id?: string) => Promise<void>;
  deleteEmployee: (id: string) => Promise<void>;
  markAttendance: (input: {
    employeeId: string;
    employeeName: string;
    date: string;
    status: AttendanceRecord['status'];
    checkIn?: string;
    checkOut?: string;
    notes?: string;
  }) => Promise<void>;
  saveSettings: (input: Partial<BakerySettings> & { bakeryName: string; taxRate: number }) => Promise<void>;
  updateUserAccess: (userId: string, updates: { role: UserRole; permissions: NavPageId[]; active: boolean }) => Promise<void>;
}

const BakeryDataContext = createContext<BakeryDataContextValue | null>(null);

export const BakeryDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { firebaseUser, profile, isPreviewMode } = useAuth();

  const [dataLoading, setDataLoading] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [orders, setOrders] = useState<BakeryOrder[]>([]);
  const [orderSecrets, setOrderSecrets] = useState<Record<string, OrderSecret>>({});
  const [riderProfiles, setRiderProfiles] = useState<RawRiderProfileDoc[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [inventoryMovements, setInventoryMovements] = useState<InventoryMovement[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [settings, setSettings] = useState<BakerySettings>(DEFAULT_SETTINGS);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [adminCatalogSyncedState, setAdminCatalogSyncedState] = useState<{ cats: boolean; prods: boolean }>({
    cats: false,
    prods: false,
  });
  const autoSyncedUidRef = useRef<string | null>(null);
  const sohanImageSyncedRef = useRef<string | null>(null);

  const mapsConfigured = Boolean((import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim());

  const isBootstrappedAdmin =
    Boolean(firebaseUser?.emailVerified) &&
    (firebaseUser?.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  const activeUid = firebaseUser?.uid || profile?.uid || 'preview_admin';
  const activeMemberUids = Array.from(
    new Set([activeUid, ...users.filter((u) => u.active && u.role !== 'customer').map((u) => u.uid)].slice(0, 20))
  );

  useEffect(() => {
    if (isPreviewMode) {
      setCategories(SAMPLE_CATEGORIES);
      setProducts(SAMPLE_PRODUCTS);
      setSales(SAMPLE_SALES);
      setOrders(SAMPLE_ORDERS);
      setOrderSecrets({
        ord_501: { id: 'ord_501', orderId: 'ord_501', ownerId: 'preview_admin', otpCode: '4821', verified: false },
        ord_502: { id: 'ord_502', orderId: 'ord_502', ownerId: 'preview_admin', otpCode: '5194', verified: false },
        ord_503: { id: 'ord_503', orderId: 'ord_503', ownerId: 'preview_admin', otpCode: '7362', verified: false },
        ord_504: { id: 'ord_504', orderId: 'ord_504', ownerId: 'preview_admin', otpCode: '9045', verified: true },
      });
      setRiderProfiles([]);
      setCustomers(SAMPLE_CUSTOMERS);
      setSuppliers(SAMPLE_SUPPLIERS);
      setPurchases(SAMPLE_PURCHASES);
      setIngredients(SAMPLE_INGREDIENTS);
      setInventoryMovements(SAMPLE_INVENTORY_MOVEMENTS);
      setExpenses(SAMPLE_EXPENSES);
      setEmployees(SAMPLE_EMPLOYEES);
      setAttendance(SAMPLE_ATTENDANCE);
      setSettings(DEFAULT_SETTINGS);
      setUsers(profile ? [profile] : []);
      setDataLoading(false);
      return;
    }

    if (!firebaseUser || !firebaseUser.emailVerified || !profile || !profile.active || profile.role === 'customer') {
      setSales([]);
      setCustomers([]);
      setSuppliers([]);
      setPurchases([]);
      setIngredients([]);
      setInventoryMovements([]);
      setExpenses([]);
      setEmployees([]);
      setAttendance([]);
      setUsers([]);
      setRiderProfiles([]);

      const guestUnsubs: Array<() => void> = [];
      let activeFlag = true;
      setDataLoading(true);

      const catUnsub = onSnapshot(
        query(collection(db, 'categories'), where('active', '==', true)),
        (snap) => {
          setCategories(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) })));
        },
        (err) => {
          console.warn('Public categories listener warning:', err);
        }
      );
      guestUnsubs.push(catUnsub);

      const prodUnsub = onSnapshot(
        query(collection(db, 'products'), where('active', '==', true)),
        (snap) => {
          setProducts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
          setDataLoading(false);
        },
        (err) => {
          console.warn('Public products listener warning:', err);
          setDataLoading(false);
        }
      );
      guestUnsubs.push(prodUnsub);

      getDoc(doc(db, 'settings', 'bakery'))
        .then((snap) => {
          if (activeFlag && snap.exists()) {
            setSettings({ id: snap.id, ...(snap.data() as Omit<BakerySettings, 'id'>) });
          } else if (activeFlag) {
            setSettings(DEFAULT_SETTINGS);
          }
        })
        .catch(() => {
          if (activeFlag) setSettings(DEFAULT_SETTINGS);
        });

      if (firebaseUser?.emailVerified && profile?.active && profile.role === 'customer') {
        const custOrdersUnsub = onSnapshot(
          query(collection(db, 'orders'), where('ownerId', '==', firebaseUser.uid)),
          (snap) => {
            setOrders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BakeryOrder, 'id'>) })));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
        );
        guestUnsubs.push(custOrdersUnsub);

        const custSecretsUnsub = onSnapshot(
          query(collection(db, 'orderSecrets'), where('ownerId', '==', firebaseUser.uid)),
          (snap) => {
            const nextMap: Record<string, OrderSecret> = {};
            snap.docs.forEach((d) => {
              nextMap[d.id] = { id: d.id, ...(d.data() as Omit<OrderSecret, 'id'>) };
            });
            setOrderSecrets(nextMap);
          },
          (err) => console.warn('Customer orderSecrets listener warning:', err)
        );
        guestUnsubs.push(custSecretsUnsub);
      } else {
        setOrders([]);
        setOrderSecrets({});
      }

      return () => {
        activeFlag = false;
        guestUnsubs.forEach((u) => u());
      };
    }

    // Dedicated Rider Workspace Subscriptions (strictly scoped to assigned deliveries)
    if (profile.role === 'rider') {
      setDataLoading(true);
      setSales([]);
      setCustomers([]);
      setSuppliers([]);
      setPurchases([]);
      setIngredients([]);
      setInventoryMovements([]);
      setExpenses([]);
      setEmployees([]);
      setAttendance([]);
      setOrderSecrets({});

      const riderUnsubs: Array<() => void> = [];
      const riderOrdersUnsub = onSnapshot(
        query(collection(db, 'orders'), where('assignedRiderId', '==', firebaseUser.uid)),
        (snap) => {
          setOrders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BakeryOrder, 'id'>) })));
          setDataLoading(false);
        },
        (err) => {
          setDataLoading(false);
          handleFirestoreError(err, OperationType.LIST, 'orders');
        }
      );
      riderUnsubs.push(riderOrdersUnsub);

      const riderDirUnsub = onSnapshot(
        query(collection(db, 'riderProfiles'), where('uid', '==', firebaseUser.uid)),
        (snap) => {
          setRiderProfiles(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RawRiderProfileDoc, 'id'>) })));
        },
        (err) => console.warn('Rider profile listener warning:', err)
      );
      riderUnsubs.push(riderDirUnsub);

      getDoc(doc(db, 'settings', 'bakery'))
        .then((snap) => {
          if (snap.exists()) {
            setSettings({ id: snap.id, ...(snap.data() as Omit<BakerySettings, 'id'>) });
          }
        })
        .catch(() => undefined);

      return () => {
        riderUnsubs.forEach((u) => u());
      };
    }

    setDataLoading(true);

    const buildQuery = (colName: string) => {
      const colRef = collection(db, colName);
      if (isBootstrappedAdmin) {
        return colRef;
      }
      return query(colRef, where('memberUids', 'array-contains', firebaseUser.uid));
    };

    const unsubs: Array<() => void> = [];

    const subscribe = <T extends { id: string }>(
      colName: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      onFirstLoad?: () => void
    ) => {
      let first = true;
      const unsub = onSnapshot(
        buildQuery(colName),
        (snap) => {
          const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) })) as T[];
          setter(rows);
          if (first) {
            first = false;
            onFirstLoad?.();
          }
        },
        (err) => {
          if (first) {
            first = false;
            onFirstLoad?.();
          }
          handleFirestoreError(err, OperationType.LIST, colName);
        }
      );
      unsubs.push(unsub);
    };

    setAdminCatalogSyncedState({ cats: false, prods: false });
    subscribe<Category>('categories', setCategories, () => {
      setAdminCatalogSyncedState((prev) => ({ ...prev, cats: true }));
      setDataLoading(false);
    });
    subscribe<Product>('products', setProducts, () => {
      setAdminCatalogSyncedState((prev) => ({ ...prev, prods: true }));
    });
    subscribe<Sale>('sales', setSales);
    subscribe<BakeryOrder>('orders', setOrders);
    subscribe<RawRiderProfileDoc>('riderProfiles', setRiderProfiles);
    subscribe<Customer>('customers', setCustomers);
    subscribe<Supplier>('suppliers', setSuppliers);
    subscribe<Purchase>('purchases', setPurchases);
    subscribe<Ingredient>('ingredients', setIngredients);
    subscribe<InventoryMovement>('inventory', setInventoryMovements);
    subscribe<Expense>('expenses', setExpenses);
    subscribe<Employee>('employees', setEmployees);
    subscribe<AttendanceRecord>('attendance', setAttendance);

    if (isBootstrappedAdmin || profile.role === 'admin') {
      const secretsUnsub = onSnapshot(
        collection(db, 'orderSecrets'),
        (snap) => {
          const nextMap: Record<string, OrderSecret> = {};
          snap.docs.forEach((d) => {
            nextMap[d.id] = { id: d.id, ...(d.data() as Omit<OrderSecret, 'id'>) };
          });
          setOrderSecrets(nextMap);
        },
        (err) => console.warn('Admin orderSecrets listener warning:', err)
      );
      unsubs.push(secretsUnsub);
    }

    // Settings subscription
    const settingsUnsub = onSnapshot(
      buildQuery('settings'),
      (snap) => {
        if (!snap.empty) {
          const docSnap = snap.docs[0];
          setSettings({ id: docSnap.id, ...(docSnap.data() as Omit<BakerySettings, 'id'>) });
        } else {
          setSettings({ ...DEFAULT_SETTINGS, ownerId: firebaseUser.uid, memberUids: [firebaseUser.uid] });
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'settings')
    );
    unsubs.push(settingsUnsub);

    // Users subscription (scoped by rules: bootstrapped admin sees all; staff sees own doc)
    const usersQuery = isBootstrappedAdmin
      ? collection(db, 'users')
      : query(collection(db, 'users'), where('uid', '==', firebaseUser.uid));
    const usersUnsub = onSnapshot(
      usersQuery,
      (snap) => {
        setUsers(
          snap.docs.map((d) => {
            const raw = d.data() as Partial<Omit<UserProfile, 'id'>>;
            const role: UserRole = raw.role || 'customer';
            return {
              id: d.id,
              uid: raw.uid || d.id,
              email: raw.email || '',
              displayName: raw.displayName || raw.email || 'Bakery User',
              ...(raw.phone ? { phone: raw.phone } : {}),
              role,
              permissions: Array.isArray(raw.permissions) ? raw.permissions : [],
              active: typeof raw.active === 'boolean' ? raw.active : true,
              ...(typeof raw.riderAvailable === 'boolean' ? { riderAvailable: raw.riderAvailable } : {}),
              ...(raw.photoURL ? { photoURL: raw.photoURL } : {}),
              createdAt: raw.createdAt,
              updatedAt: raw.updatedAt,
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );
    unsubs.push(usersUnsub);

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [firebaseUser, profile, isPreviewMode, isBootstrappedAdmin]);

  const seedSampleDataToFirestore = async () => {
    if (isPreviewMode || !firebaseUser?.emailVerified) return;
    const uid = firebaseUser.uid;
    const batch = writeBatch(db);

    for (const cat of SAMPLE_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), {
        name: cat.name,
        description: cat.description || '',
        displayOrder: cat.displayOrder,
        active: cat.active,
        ownerId: uid,
        memberUids: [uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const prod of SAMPLE_PRODUCTS) {
      batch.set(doc(db, 'products', prod.id), {
        name: prod.name,
        sku: prod.sku,
        category: prod.category,
        description: prod.description || '',
        sellingPrice: prod.sellingPrice,
        costPrice: prod.costPrice,
        stockQuantity: prod.stockQuantity,
        lowStockThreshold: prod.lowStockThreshold,
        imageUrl: prod.imageUrl || '',
        active: prod.active,
        ownerId: uid,
        memberUids: [uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const ing of SAMPLE_INGREDIENTS) {
      batch.set(doc(db, 'ingredients', ing.id), {
        name: ing.name,
        unit: ing.unit,
        stockQuantity: ing.stockQuantity,
        lowStockThreshold: ing.lowStockThreshold,
        costPerUnit: ing.costPerUnit,
        expiryDate: ing.expiryDate,
        supplierName: ing.supplierName || '',
        ownerId: uid,
        memberUids: [uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const sup of SAMPLE_SUPPLIERS) {
      batch.set(doc(db, 'suppliers', sup.id), {
        name: sup.name,
        contactPerson: sup.contactPerson || '',
        phone: sup.phone,
        email: sup.email || '',
        address: sup.address || '',
        supplyCategory: sup.supplyCategory || '',
        totalPurchased: sup.totalPurchased,
        totalPaid: sup.totalPaid,
        outstandingBalance: sup.outstandingBalance,
        ownerId: uid,
        memberUids: [uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const cust of SAMPLE_CUSTOMERS) {
      batch.set(doc(db, 'customers', cust.id), {
        name: cust.name,
        phone: cust.phone,
        email: cust.email || '',
        address: cust.address || '',
        totalSpending: cust.totalSpending,
        ordersCount: cust.ordersCount,
        loyaltyPoints: cust.loyaltyPoints,
        ownerId: uid,
        memberUids: [uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const emp of SAMPLE_EMPLOYEES) {
      batch.set(doc(db, 'employees', emp.id), {
        name: emp.name,
        role: emp.role,
        phone: emp.phone,
        email: emp.email || '',
        monthlySalary: emp.monthlySalary,
        joinDate: emp.joinDate,
        status: emp.status,
        permissions: emp.permissions,
        leaveBalance: emp.leaveBalance,
        ownerId: uid,
        memberUids: [uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const exp of SAMPLE_EXPENSES) {
      batch.set(doc(db, 'expenses', exp.id), {
        category: exp.category,
        title: exp.title,
        amount: exp.amount,
        expenseDate: exp.expenseDate,
        paymentMethod: exp.paymentMethod || 'Cash',
        notes: exp.notes || '',
        ownerId: uid,
        memberUids: [uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'settings', 'bakery'), {
      bakeryName: DEFAULT_SETTINGS.bakeryName,
      tagline: DEFAULT_SETTINGS.tagline || '',
      phone: DEFAULT_SETTINGS.phone || '',
      email: DEFAULT_SETTINGS.email || '',
      address: DEFAULT_SETTINGS.address || '',
      logoUrl: '',
      currency: 'PKR',
      taxRate: DEFAULT_SETTINGS.taxRate,
      taxLabel: DEFAULT_SETTINGS.taxLabel || 'GST',
      receiptHeader: DEFAULT_SETTINGS.receiptHeader || '',
      receiptFooter: DEFAULT_SETTINGS.receiptFooter || '',
      ownerId: uid,
      memberUids: [uid],
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
    }
  };

  const syncMissingCatalogToFirestore = useCallback(async (): Promise<{
    addedCategories: number;
    addedProducts: number;
  }> => {
    if (isPreviewMode || !firebaseUser?.emailVerified) {
      return { addedCategories: 0, addedProducts: 0 };
    }
    const uid = firebaseUser.uid;
    const legacyCatIdSet = new Set<string>(LEGACY_SEED_CATEGORY_IDS);
    const legacyProdIdSet = new Set<string>(LEGACY_SEED_PRODUCT_IDS);

    const catById = new Map(categories.map((c) => [c.id, c]));
    const catByName = new Map(
      categories.map((c) => [(c.name || '').trim().toLowerCase(), c])
    );

    const prodById = new Map(products.map((p) => [p.id, p]));
    const prodByName = new Map(
      products.map((p) => [(p.name || '').trim().toLowerCase(), p])
    );

    const batch = writeBatch(db);
    let addedCategories = 0;
    let addedProducts = 0;
    let opsCount = 0;

    for (const cat of SAMPLE_CATEGORIES) {
      const existingCat =
        catById.get(cat.id) ?? catByName.get(cat.name.trim().toLowerCase());
      if (!existingCat) {
        batch.set(doc(db, 'categories', cat.id), {
          name: cat.name,
          description: cat.description || '',
          displayOrder: cat.displayOrder,
          active: true,
          ownerId: uid,
          memberUids: [uid],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        addedCategories += 1;
        opsCount += 1;
      } else if (
        !existingCat.active ||
        existingCat.name !== cat.name ||
        existingCat.displayOrder !== cat.displayOrder ||
        (existingCat.description || '') !== (cat.description || '')
      ) {
        batch.update(doc(db, 'categories', existingCat.id), {
          name: cat.name,
          description: cat.description || '',
          displayOrder: cat.displayOrder,
          active: true,
          updatedAt: serverTimestamp(),
        });
        opsCount += 1;
      }
    }

    for (const cat of categories) {
      if (legacyCatIdSet.has(cat.id) && cat.active) {
        batch.update(doc(db, 'categories', cat.id), {
          active: false,
          updatedAt: serverTimestamp(),
        });
        opsCount += 1;
      }
    }

    for (const prod of SAMPLE_PRODUCTS) {
      const prodNorm = prod.name.trim().toLowerCase();
      const existingProd =
        prodById.get(prod.id) ??
        prodByName.get(prodNorm) ??
        ((prodNorm === 'sohan halwa' || prodNorm === 'soan halwa')
          ? prodByName.get('soan halwa') ?? prodByName.get('sohan halwa') ?? prodByName.get('multani sohan halwa')
          : undefined);
      if (!existingProd) {
        batch.set(doc(db, 'products', prod.id), {
          name: prod.name,
          sku: prod.sku,
          category: prod.category,
          description: prod.description || '',
          sellingPrice: prod.sellingPrice,
          costPrice: prod.costPrice,
          stockQuantity: prod.stockQuantity,
          lowStockThreshold: prod.lowStockThreshold,
          imageUrl: prod.imageUrl || '',
          active: true,
          ownerId: uid,
          memberUids: [uid],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        addedProducts += 1;
        opsCount += 1;
      } else {
        const isSohanHalwa = prodNorm === 'sohan halwa' || prodNorm === 'soan halwa';
        const shouldSyncImage =
          isSohanHalwa &&
          Boolean(prod.imageUrl) &&
          (existingProd.imageUrl || '').trim() !== (prod.imageUrl || '').trim();
        if (!existingProd.active || existingProd.category !== prod.category || shouldSyncImage) {
          batch.update(doc(db, 'products', existingProd.id), {
            category: prod.category,
            active: true,
            ...(shouldSyncImage ? { imageUrl: prod.imageUrl || '' } : {}),
            updatedAt: serverTimestamp(),
          });
          opsCount += 1;
        }
      }
    }

    for (const prod of products) {
      const norm = (prod.name || '').trim().toLowerCase();
      const shouldDelete =
        legacyProdIdSet.has(prod.id) ||
        prod.id === 'prod_mithai_kala_jamun' ||
        prod.id === 'prod_mithai_motichoor_laddu' ||
        norm === 'motichoor laddu' ||
        norm === 'kala jamun' ||
        norm.includes('motichoor') ||
        norm.includes('kala jamun');
      if (shouldDelete && prod.active) {
        batch.delete(doc(db, 'products', prod.id));
        opsCount += 1;
      }
    }

    if (opsCount === 0) {
      return { addedCategories: 0, addedProducts: 0 };
    }

    try {
      await batch.commit();
      return { addedCategories, addedProducts };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'sync_missing_catalog');
      return { addedCategories: 0, addedProducts: 0 };
    }
  }, [isPreviewMode, firebaseUser, categories, products]);

  // Automatically add missing Mithai & core categories/products once per Admin session when Firestore already has catalog data
  useEffect(() => {
    if (
      isPreviewMode ||
      !firebaseUser?.emailVerified ||
      (!isBootstrappedAdmin && profile?.role !== 'admin') ||
      !adminCatalogSyncedState.cats ||
      !adminCatalogSyncedState.prods
    ) {
      return;
    }
    if (categories.length === 0 && products.length === 0) {
      return;
    }
    if (autoSyncedUidRef.current === firebaseUser.uid) {
      return;
    }
    autoSyncedUidRef.current = firebaseUser.uid;
    void syncMissingCatalogToFirestore();
  }, [
    isPreviewMode,
    firebaseUser,
    isBootstrappedAdmin,
    profile?.role,
    adminCatalogSyncedState,
    categories.length,
    products.length,
    syncMissingCatalogToFirestore,
  ]);

  // Permanently save the Sohan Halwa photograph URL in its existing Firestore product record without altering other products
  useEffect(() => {
    if (
      isPreviewMode ||
      !firebaseUser?.emailVerified ||
      (!isBootstrappedAdmin && profile?.role !== 'admin') ||
      !adminCatalogSyncedState.prods ||
      products.length === 0
    ) {
      return;
    }
    const targetUrl = BAKERY_IMAGE_GALLERY.soanHalwa;
    const needingUpdate = products.filter((p) => {
      const norm = (p.name || '').trim().toLowerCase();
      const isSohan =
        p.id === 'prod_mithai_soan_halwa' ||
        norm.includes('sohan halwa') ||
        norm.includes('soan halwa');
      return isSohan && (p.imageUrl || '').trim() !== targetUrl;
    });
    if (needingUpdate.length === 0) return;

    const syncKey = `${firebaseUser.uid}:${needingUpdate.map((p) => `${p.id}:${p.imageUrl || ''}`).join(',')}`;
    if (sohanImageSyncedRef.current === syncKey) return;
    sohanImageSyncedRef.current = syncKey;

    Promise.all(
      needingUpdate.map((p) =>
        updateDoc(doc(db, 'products', p.id), {
          imageUrl: targetUrl,
          updatedAt: serverTimestamp(),
        })
      )
    ).catch((err) => {
      console.warn('Sohan Halwa Firestore image update warning:', err);
    });
  }, [
    isPreviewMode,
    firebaseUser,
    isBootstrappedAdmin,
    profile?.role,
    adminCatalogSyncedState.prods,
    products,
  ]);

  // Category CRUD
  const saveCategory = async (input: Partial<Category> & { name: string }, id?: string) => {
    const docId = id || generateSafeId('cat');
    const payload = {
      name: input.name.trim().slice(0, 60),
      description: (input.description || '').trim().slice(0, 240),
      displayOrder: Math.max(0, Number(input.displayOrder ?? categories.length + 1)),
      active: input.active ?? true,
    };
    if (isPreviewMode) {
      setCategories((prev) => {
        const exists = prev.some((c) => c.id === docId);
        if (exists) return prev.map((c) => (c.id === docId ? { ...c, ...payload, updatedAt: new Date() } : c));
        return [...prev, { id: docId, ...payload, ownerId: activeUid, memberUids: activeMemberUids, createdAt: new Date(), updatedAt: new Date() }];
      });
      return;
    }
    try {
      if (id) {
        await updateDoc(doc(db, 'categories', id), { ...payload, memberUids: activeMemberUids, updatedAt: serverTimestamp() });
      } else {
        await setDoc(doc(db, 'categories', docId), {
          ...payload,
          ownerId: activeUid,
          memberUids: activeMemberUids,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, id ? OperationType.UPDATE : OperationType.CREATE, `categories/${docId}`);
    }
  };

  const deleteCategory = async (id: string) => {
    if (isPreviewMode) {
      setCategories((prev) => prev.filter((c) => c.id !== id));
      return;
    }
    try {
      await deleteDoc(doc(db, 'categories', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `categories/${id}`);
    }
  };

  // Product CRUD
  const saveProduct = async (
    input: Partial<Product> & { name: string; sku: string; category: string },
    id?: string
  ) => {
    const docId = id || generateSafeId('prod');
    const payload = {
      name: input.name.trim().slice(0, 100),
      sku: sanitizeCode(input.sku, `CB-${Date.now().toString(36).toUpperCase()}`),
      category: input.category.trim().slice(0, 60),
      description: (input.description || '').trim().slice(0, 400),
      sellingPrice: Math.max(0, Number(input.sellingPrice ?? 0)),
      costPrice: Math.max(0, Number(input.costPrice ?? 0)),
      stockQuantity: Math.max(0, Number(input.stockQuantity ?? 0)),
      lowStockThreshold: Math.max(0, Number(input.lowStockThreshold ?? 5)),
      imageUrl: (input.imageUrl || '').slice(0, 1000),
      active: input.active ?? true,
    };

    if (isPreviewMode) {
      setProducts((prev) => {
        const exists = prev.some((p) => p.id === docId);
        if (exists) return prev.map((p) => (p.id === docId ? { ...p, ...payload, updatedAt: new Date() } : p));
        return [{ id: docId, ...payload, ownerId: activeUid, memberUids: activeMemberUids, createdAt: new Date(), updatedAt: new Date() }, ...prev];
      });
      return;
    }
    try {
      if (id) {
        await updateDoc(doc(db, 'products', id), { ...payload, memberUids: activeMemberUids, updatedAt: serverTimestamp() });
      } else {
        await setDoc(doc(db, 'products', docId), {
          ...payload,
          ownerId: activeUid,
          memberUids: activeMemberUids,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, id ? OperationType.UPDATE : OperationType.CREATE, `products/${docId}`);
    }
  };

  const deleteProduct = async (id: string) => {
    if (isPreviewMode) {
      setProducts((prev) => prev.filter((p) => p.id !== id));
      return;
    }
    try {
      await deleteDoc(doc(db, 'products', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${id}`);
    }
  };

  // POS Sale Checkout (Atomic Update of Sale + Product Stock + Inventory Movement + Customer Loyalty)
  const completeSale: BakeryDataContextValue['completeSale'] = async (input) => {
    const saleId = generateSafeId('sale');
    const receiptNumber = `CB-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const cashierName = (profile?.displayName || 'Cashier').slice(0, 100);

    const saleRecord: Sale = {
      id: saleId,
      receiptNumber,
      items: input.items.slice(0, 50),
      subtotal: Math.max(0, input.subtotal),
      discount: Math.max(0, input.discount),
      taxRate: Math.max(0, input.taxRate),
      taxAmount: Math.max(0, input.taxAmount),
      grandTotal: Math.max(0, input.grandTotal),
      paymentMethod: input.paymentMethod,
      customerId: input.customerId || '',
      customerName: (input.customerName || 'Walk-in Customer').slice(0, 100),
      cashierName,
      status: 'completed',
      ownerId: activeUid,
      memberUids: activeMemberUids,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    if (isPreviewMode) {
      setSales((prev) => [saleRecord, ...prev]);
      setProducts((prev) =>
        prev.map((p) => {
          const sold = input.items.find((i) => i.productId === p.id);
          if (!sold) return p;
          return { ...p, stockQuantity: Math.max(0, p.stockQuantity - sold.quantity), updatedAt: new Date() };
        })
      );
      const newMovs: InventoryMovement[] = input.items.map((item) => ({
        id: generateSafeId('mov'),
        itemType: 'product',
        itemId: item.productId,
        itemName: item.name,
        movementType: 'OUT',
        quantity: item.quantity,
        unit: 'pcs',
        reason: `POS Sale ${receiptNumber}`,
        recordedBy: cashierName,
        ownerId: activeUid,
        memberUids: activeMemberUids,
        createdAt: new Date(),
      }));
      setInventoryMovements((prev) => [...newMovs, ...prev]);
      if (input.customerId) {
        setCustomers((prev) =>
          prev.map((c) =>
            c.id === input.customerId
              ? {
                  ...c,
                  totalSpending: c.totalSpending + input.grandTotal,
                  ordersCount: c.ordersCount + 1,
                  loyaltyPoints: c.loyaltyPoints + Math.floor(input.grandTotal / 100),
                  updatedAt: new Date(),
                }
              : c
          )
        );
      }
      return saleRecord;
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'sales', saleId), {
      receiptNumber,
      items: saleRecord.items,
      subtotal: saleRecord.subtotal,
      discount: saleRecord.discount,
      taxRate: saleRecord.taxRate,
      taxAmount: saleRecord.taxAmount,
      grandTotal: saleRecord.grandTotal,
      paymentMethod: saleRecord.paymentMethod,
      customerId: saleRecord.customerId,
      customerName: saleRecord.customerName,
      cashierName: saleRecord.cashierName,
      status: 'completed',
      ownerId: activeUid,
      memberUids: activeMemberUids,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const item of input.items) {
      const prod = products.find((p) => p.id === item.productId);
      if (prod) {
        batch.update(doc(db, 'products', prod.id), {
          stockQuantity: Math.max(0, prod.stockQuantity - item.quantity),
          updatedAt: serverTimestamp(),
        });
      }
      const movId = generateSafeId('mov');
      batch.set(doc(db, 'inventory', movId), {
        itemType: 'product',
        itemId: item.productId,
        itemName: item.name.slice(0, 100),
        movementType: 'OUT',
        quantity: item.quantity,
        unit: 'pcs',
        reason: `POS Sale ${receiptNumber}`,
        recordedBy: cashierName,
        ownerId: activeUid,
        memberUids: activeMemberUids,
        createdAt: serverTimestamp(),
      });
    }

    if (input.customerId) {
      const cust = customers.find((c) => c.id === input.customerId);
      if (cust) {
        batch.update(doc(db, 'customers', cust.id), {
          totalSpending: cust.totalSpending + input.grandTotal,
          ordersCount: cust.ordersCount + 1,
          loyaltyPoints: cust.loyaltyPoints + Math.floor(input.grandTotal / 100),
          updatedAt: serverTimestamp(),
        });
      }
    }

    try {
      await batch.commit();
      return saleRecord;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `sales/${saleId}`);
    }
  };

  const refundSale = async (saleId: string) => {
    if (isPreviewMode) {
      setSales((prev) => prev.map((s) => (s.id === saleId ? { ...s, status: 'refunded', updatedAt: new Date() } : s)));
      return;
    }
    try {
      await updateDoc(doc(db, 'sales', saleId), {
        status: 'refunded',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `sales/${saleId}`);
    }
  };

  const appendTrackingEvent = (
    existingHistory: OrderTrackingEvent[] | undefined,
    status: string,
    note: string,
    actorRole: string,
    actorName?: string
  ): OrderTrackingEvent[] => {
    const base = Array.isArray(existingHistory) ? existingHistory : [];
    const nextEvent: OrderTrackingEvent = {
      status,
      timestamp: new Date().toISOString(),
      note: note.slice(0, 180),
      actorRole,
      ...(actorName ? { actorName: actorName.slice(0, 80) } : {}),
    };
    return [...base, nextEvent].slice(-30);
  };

  const riders = useMemo<RiderDirectoryEntry[]>(() => {
    const activeOrderCountMap: Record<string, number> = {};
    for (const ord of orders) {
      const canonical = getCanonicalStatusLabel(ord.status);
      if (ord.assignedRiderId && (canonical === 'Rider Assigned' || canonical === 'Out for Delivery')) {
        activeOrderCountMap[ord.assignedRiderId] = (activeOrderCountMap[ord.assignedRiderId] || 0) + 1;
      }
    }

    if (isPreviewMode) {
      return employees
        .filter((emp) => emp.role === 'Delivery Rider')
        .map((emp) => ({
          id: emp.id,
          uid: emp.id,
          displayName: emp.name,
          phone: emp.phone,
          available:
            profile?.uid === emp.id
              ? profile.riderAvailable !== false
              : emp.status === 'Active',
          active: emp.status === 'Active',
          activeOrderCount: activeOrderCountMap[emp.id] || 0,
        }));
    }

    const byUid = new Map<string, RiderDirectoryEntry>();
    for (const rp of riderProfiles) {
      byUid.set(rp.uid, {
        id: rp.id,
        uid: rp.uid,
        displayName: rp.displayName,
        phone: rp.phone || '',
        available: rp.available,
        active: rp.active,
        activeOrderCount: activeOrderCountMap[rp.uid] || 0,
      });
    }
    for (const u of users) {
      if (u.role === 'rider' && !byUid.has(u.uid)) {
        byUid.set(u.uid, {
          id: u.id,
          uid: u.uid,
          displayName: u.displayName,
          phone: u.phone || '',
          available: u.riderAvailable !== false,
          active: u.active,
          activeOrderCount: activeOrderCountMap[u.uid] || 0,
        });
      }
    }
    return Array.from(byUid.values());
  }, [orders, isPreviewMode, employees, profile?.uid, profile?.riderAvailable, riderProfiles, users]);

  const activeQueueCount = useMemo(
    () => orders.filter((o) => isOrderActiveQueue(o.status)).length,
    [orders]
  );

  const selectBestAvailableRider = useCallback(
    (ordersSnapshot: BakeryOrder[]): RiderDirectoryEntry | null => {
      const counts: Record<string, number> = {};
      for (const ord of ordersSnapshot) {
        const canonical = getCanonicalStatusLabel(ord.status);
        if (ord.assignedRiderId && (canonical === 'Rider Assigned' || canonical === 'Out for Delivery')) {
          counts[ord.assignedRiderId] = (counts[ord.assignedRiderId] || 0) + 1;
        }
      }
      const candidates = riders
        .filter((r) => r.active && r.available)
        .map((r) => ({ ...r, activeOrderCount: counts[r.uid] || 0 }))
        .sort((a, b) => a.activeOrderCount - b.activeOrderCount || a.displayName.localeCompare(b.displayName));
      return candidates[0] || null;
    },
    [riders]
  );

  // Orders CRUD
  const saveOrder: BakeryDataContextValue['saveOrder'] = async (input, id) => {
    const docId = id || generateSafeId('ord');
    const isCounterPickup = Boolean(
      input.isCounterPickup || isCounterPickupAddress(input.deliveryAddress)
    );
    const initialHistory: OrderTrackingEvent[] = input.trackingHistory?.length
      ? input.trackingHistory
      : [
          {
            status: 'Order Placed',
            timestamp: new Date().toISOString(),
            note: 'Order created — automatic tracking started',
            actorRole: 'staff',
            actorName: profile?.displayName || 'Staff',
          },
        ];

    const eta = calculateOrderEta({
      order: {
        items: input.items.slice(0, 50),
        isCustomCake: Boolean(input.isCustomCake),
        customCake: input.customCake,
        deliveryAddress: input.deliveryAddress,
        isCounterPickup,
        status: input.status || 'Order Placed',
      },
      activeBakeryQueueCount: activeQueueCount,
      availableRiderCount: riders.filter((r) => r.active && r.available).length,
      mapsConfigured,
    });

    const cleanedOrderItems = (Array.isArray(input.items) ? input.items : [])
      .slice(0, 50)
      .map((item) => {
        const cleanCustom = sanitizeCustomization(item.customization);
        const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
        const baseUnitPrice =
          typeof item.baseUnitPrice === 'number' && item.baseUnitPrice >= 0
            ? Math.round(item.baseUnitPrice)
            : cleanCustom?.extraPrice
              ? Math.max(0, unitPrice - cleanCustom.extraPrice)
              : undefined;
        return {
          ...(item.productId ? { productId: item.productId } : {}),
          name: item.name.trim().slice(0, 100),
          quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
          unitPrice,
          ...(baseUnitPrice !== undefined ? { baseUnitPrice } : {}),
          ...(item.imageUrl ? { imageUrl: item.imageUrl.slice(0, 1000) } : {}),
          ...(cleanCustom ? { customization: cleanCustom } : {}),
        };
      });

    const payload = {
      orderCode: sanitizeCode(input.orderCode, `ORD-${Date.now().toString(36).toUpperCase()}`),
      customerName: input.customerName.trim().slice(0, 100),
      customerPhone: input.customerPhone.trim().slice(0, 30),
      customerId: input.customerId || '',
      items: cleanedOrderItems,
      ...(typeof input.subtotal === 'number' ? { subtotal: Math.max(0, Number(input.subtotal)) } : {}),
      ...(typeof input.discountRate === 'number' ? { discountRate: Math.max(0, Number(input.discountRate)) } : {}),
      ...(typeof input.discountAmount === 'number' ? { discountAmount: Math.max(0, Number(input.discountAmount)) } : {}),
      totalAmount: Math.max(0, Number(input.totalAmount)),
      advancePaid: Math.max(0, Number(input.advancePaid)),
      orderDate: input.orderDate.slice(0, 40),
      deliveryDate: input.deliveryDate.slice(0, 40),
      status: input.status || ('Order Placed' as OrderStatus),
      paymentStatus: input.paymentStatus,
      specialInstructions: (input.specialInstructions || '').slice(0, 600),
      ...(input.deliveryAddress ? { deliveryAddress: input.deliveryAddress.trim().slice(0, 300) } : {}),
      ...(input.paymentMethod ? { paymentMethod: input.paymentMethod.trim().slice(0, 40) } : {}),
      isCustomCake: Boolean(input.isCustomCake),
      ...(input.customCake ? { customCake: input.customCake } : {}),
      isCounterPickup,
      trackingHistory: initialHistory,
      estimatedPrepMinutes: eta.prepMinutes,
      estimatedDeliveryMinutes: eta.deliveryMinutes,
      estimatedArrivalStart: eta.estimatedArrivalStartIso,
      estimatedArrivalEnd: eta.estimatedArrivalEndIso,
      etaNote: eta.sourceLabel.slice(0, 240),
    };

    if (isPreviewMode) {
      setOrders((prev) => {
        const exists = prev.some((o) => o.id === docId);
        if (exists) return prev.map((o) => (o.id === docId ? { ...o, ...payload, updatedAt: new Date() } : o));
        return [{ id: docId, ...payload, ownerId: activeUid, memberUids: activeMemberUids, createdAt: new Date(), updatedAt: new Date() }, ...prev];
      });
      if (!id) {
        const otp = generateDeliveryOtpCode();
        setOrderSecrets((prev) => ({
          ...prev,
          [docId]: { id: docId, orderId: docId, ownerId: activeUid, otpCode: otp, verified: false },
        }));
      }
      return;
    }

    try {
      if (id) {
        await updateDoc(doc(db, 'orders', id), { ...payload, memberUids: activeMemberUids, updatedAt: serverTimestamp() });
      } else {
        const otp = generateDeliveryOtpCode();
        const batch = writeBatch(db);
        batch.set(doc(db, 'orders', docId), {
          ...payload,
          ownerId: activeUid,
          memberUids: activeMemberUids,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'orderSecrets', docId), {
          orderId: docId,
          ownerId: activeUid,
          otpCode: otp,
          verified: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, id ? OperationType.UPDATE : OperationType.CREATE, `orders/${docId}`);
    }
  };

  const markOrderPaid: BakeryDataContextValue['markOrderPaid'] = async (id, paymentStatus, advancePaid) => {
    const existingOrder = orders.find((o) => o.id === id);
    if (!existingOrder) return;

    const currentCanonical = getCanonicalStatusLabel(existingOrder.status);
    const shouldConfirm = currentCanonical === 'Order Placed' && (paymentStatus === 'Paid' || paymentStatus === 'Partial');
    const nextStatus: OrderStatus = shouldConfirm ? 'Order Confirmed' : existingOrder.status;
    const nextHistory = shouldConfirm
      ? appendTrackingEvent(
          existingOrder.trackingHistory,
          'Order Confirmed',
          `Payment marked ${paymentStatus} — confirmed for kitchen`,
          profile?.role || 'staff',
          profile?.displayName
        )
      : existingOrder.trackingHistory;

    const eta = calculateOrderEta({
      order: { ...existingOrder, status: nextStatus },
      activeBakeryQueueCount: activeQueueCount,
      availableRiderCount: riders.filter((r) => r.active && r.available).length,
      mapsConfigured,
    });

    const updateFields: Record<string, unknown> = {
      paymentStatus,
      advancePaid: Math.max(0, advancePaid),
      status: nextStatus,
      ...(nextHistory ? { trackingHistory: nextHistory } : {}),
      estimatedPrepMinutes: eta.prepMinutes,
      estimatedDeliveryMinutes: eta.deliveryMinutes,
      estimatedArrivalStart: eta.estimatedArrivalStartIso,
      estimatedArrivalEnd: eta.estimatedArrivalEndIso,
    };

    if (isPreviewMode) {
      setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...updateFields, updatedAt: new Date() } : o)));
      return;
    }
    try {
      await updateDoc(doc(db, 'orders', id), {
        ...updateFields,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${id}`);
    }
  };

  const confirmOrder: BakeryDataContextValue['confirmOrder'] = async (orderId) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;
    if (getCanonicalStatusLabel(ord.status) !== 'Order Placed') return;

    const nextHistory = appendTrackingEvent(
      ord.trackingHistory,
      'Order Confirmed',
      'Order & COD/payment confirmed for kitchen queue',
      profile?.role || 'staff',
      profile?.displayName
    );
    const eta = calculateOrderEta({
      order: { ...ord, status: 'Order Confirmed' },
      activeBakeryQueueCount: activeQueueCount,
      availableRiderCount: riders.filter((r) => r.active && r.available).length,
      mapsConfigured,
    });
    const fields = {
      status: 'Order Confirmed' as OrderStatus,
      trackingHistory: nextHistory,
      estimatedPrepMinutes: eta.prepMinutes,
      estimatedDeliveryMinutes: eta.deliveryMinutes,
      estimatedArrivalStart: eta.estimatedArrivalStartIso,
      estimatedArrivalEnd: eta.estimatedArrivalEndIso,
      etaNote: 'Confirmed — queued for kitchen preparation',
    };

    if (isPreviewMode) {
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...fields, updatedAt: new Date() } : o)));
      return;
    }
    try {
      await updateDoc(doc(db, 'orders', orderId), { ...fields, updatedAt: serverTimestamp() });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const startOrderPreparation: BakeryDataContextValue['startOrderPreparation'] = async (orderId) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;
    const canonical = getCanonicalStatusLabel(ord.status);
    if (canonical !== 'Order Confirmed' && canonical !== 'Order Placed') return;

    const now = new Date();
    const nextHistory = appendTrackingEvent(
      ord.trackingHistory,
      'Preparing',
      'Kitchen staff started baking and preparing order',
      profile?.role || 'staff',
      profile?.displayName
    );
    const eta = calculateOrderEta({
      order: { ...ord, status: 'Preparing', prepStartedAt: now },
      activeBakeryQueueCount: activeQueueCount,
      availableRiderCount: riders.filter((r) => r.active && r.available).length,
      now,
      mapsConfigured,
    });

    if (isPreviewMode) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: 'Preparing',
                prepStartedAt: now,
                trackingHistory: nextHistory,
                estimatedPrepMinutes: eta.prepMinutes,
                estimatedDeliveryMinutes: eta.deliveryMinutes,
                estimatedArrivalStart: eta.estimatedArrivalStartIso,
                estimatedArrivalEnd: eta.estimatedArrivalEndIso,
                etaNote: 'Kitchen actively preparing your items',
                updatedAt: now,
              }
            : o
        )
      );
      return;
    }
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'Preparing',
        prepStartedAt: serverTimestamp(),
        trackingHistory: nextHistory,
        estimatedPrepMinutes: eta.prepMinutes,
        estimatedDeliveryMinutes: eta.deliveryMinutes,
        estimatedArrivalStart: eta.estimatedArrivalStartIso,
        estimatedArrivalEnd: eta.estimatedArrivalEndIso,
        etaNote: 'Kitchen actively preparing your items',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const markOrderReady: BakeryDataContextValue['markOrderReady'] = async (orderId) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;
    const canonical = getCanonicalStatusLabel(ord.status);
    if (canonical === 'Delivered' || canonical === 'Cancelled') return;

    const now = new Date();
    const counterPickup = Boolean(ord.isCounterPickup || isCounterPickupAddress(ord.deliveryAddress));
    let nextHistory = appendTrackingEvent(
      ord.trackingHistory,
      'Ready for Pickup',
      counterPickup
        ? 'Packed and ready for counter pickup at CRAVEBAKE'
        : 'Packed fresh and ready for delivery rider pickup',
      profile?.role || 'staff',
      profile?.displayName
    );

    if (counterPickup) {
      const eta = calculateOrderEta({
        order: { ...ord, status: 'Ready for Pickup', isCounterPickup: true, readyAt: now },
        activeBakeryQueueCount: activeQueueCount,
        availableRiderCount: riders.length,
        now,
        mapsConfigured,
      });
      if (isPreviewMode) {
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  status: 'Ready for Pickup',
                  isCounterPickup: true,
                  awaitingRider: false,
                  readyAt: now,
                  trackingHistory: nextHistory,
                  estimatedPrepMinutes: 0,
                  estimatedDeliveryMinutes: 0,
                  estimatedArrivalStart: eta.estimatedArrivalStartIso,
                  estimatedArrivalEnd: eta.estimatedArrivalEndIso,
                  etaNote: 'Ready for counter pickup at CRAVEBAKE',
                  updatedAt: now,
                }
              : o
          )
        );
        return;
      }
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          status: 'Ready for Pickup',
          isCounterPickup: true,
          awaitingRider: false,
          readyAt: serverTimestamp(),
          trackingHistory: nextHistory,
          estimatedPrepMinutes: 0,
          estimatedDeliveryMinutes: 0,
          estimatedArrivalStart: eta.estimatedArrivalStartIso,
          estimatedArrivalEnd: eta.estimatedArrivalEndIso,
          etaNote: 'Ready for counter pickup at CRAVEBAKE',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
      return;
    }

    // Prevent duplicate rider assignment if already assigned
    if (ord.assignedRiderId) {
      const eta = calculateOrderEta({
        order: { ...ord, status: 'Rider Assigned', readyAt: now },
        activeBakeryQueueCount: activeQueueCount,
        availableRiderCount: 1,
        now,
        mapsConfigured,
      });
      if (isPreviewMode) {
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  status: 'Rider Assigned',
                  awaitingRider: false,
                  readyAt: now,
                  trackingHistory: nextHistory,
                  estimatedPrepMinutes: 0,
                  estimatedDeliveryMinutes: eta.deliveryMinutes,
                  estimatedArrivalStart: eta.estimatedArrivalStartIso,
                  estimatedArrivalEnd: eta.estimatedArrivalEndIso,
                  updatedAt: now,
                }
              : o
          )
        );
        return;
      }
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          status: 'Rider Assigned',
          awaitingRider: false,
          readyAt: serverTimestamp(),
          trackingHistory: nextHistory,
          estimatedPrepMinutes: 0,
          estimatedDeliveryMinutes: eta.deliveryMinutes,
          estimatedArrivalStart: eta.estimatedArrivalStartIso,
          estimatedArrivalEnd: eta.estimatedArrivalEndIso,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
      return;
    }

    const bestRider = selectBestAvailableRider(orders);
    if (bestRider) {
      nextHistory = appendTrackingEvent(
        nextHistory,
        'Rider Assigned',
        `Automatically assigned to rider ${bestRider.displayName}`,
        'system'
      );
      const nextMembers = Array.from(
        new Set([ord.ownerId, bestRider.uid, ...(ord.memberUids || [])].filter(Boolean))
      ).slice(0, 20);
      const eta = calculateOrderEta({
        order: { ...ord, status: 'Rider Assigned', assignedRiderId: bestRider.uid, readyAt: now },
        activeBakeryQueueCount: activeQueueCount,
        availableRiderCount: 1,
        now,
        mapsConfigured,
      });

      if (isPreviewMode) {
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  status: 'Rider Assigned',
                  assignedRiderId: bestRider.uid,
                  assignedRiderName: bestRider.displayName,
                  assignedRiderPhone: bestRider.phone,
                  riderAssignedAt: now,
                  awaitingRider: false,
                  readyAt: now,
                  memberUids: nextMembers,
                  trackingHistory: nextHistory,
                  estimatedPrepMinutes: 0,
                  estimatedDeliveryMinutes: eta.deliveryMinutes,
                  estimatedArrivalStart: eta.estimatedArrivalStartIso,
                  estimatedArrivalEnd: eta.estimatedArrivalEndIso,
                  etaNote: `Rider ${bestRider.displayName} assigned automatically`,
                  updatedAt: now,
                }
              : o
          )
        );
        return;
      }

      try {
        await updateDoc(doc(db, 'orders', orderId), {
          status: 'Rider Assigned',
          assignedRiderId: bestRider.uid,
          assignedRiderName: bestRider.displayName.slice(0, 100),
          assignedRiderPhone: bestRider.phone.slice(0, 30),
          riderAssignedAt: serverTimestamp(),
          awaitingRider: false,
          readyAt: serverTimestamp(),
          memberUids: nextMembers,
          trackingHistory: nextHistory,
          estimatedPrepMinutes: 0,
          estimatedDeliveryMinutes: eta.deliveryMinutes,
          estimatedArrivalStart: eta.estimatedArrivalStartIso,
          estimatedArrivalEnd: eta.estimatedArrivalEndIso,
          etaNote: `Rider ${bestRider.displayName} assigned automatically`.slice(0, 240),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
      return;
    }

    // No available rider right now -> keep Ready for Pickup with Waiting for Rider flag
    const waitEta = calculateOrderEta({
      order: { ...ord, status: 'Ready for Pickup', awaitingRider: true, readyAt: now },
      activeBakeryQueueCount: activeQueueCount,
      availableRiderCount: 0,
      now,
      mapsConfigured,
    });

    if (isPreviewMode) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: 'Ready for Pickup',
                awaitingRider: true,
                readyAt: now,
                trackingHistory: nextHistory,
                estimatedPrepMinutes: 0,
                estimatedDeliveryMinutes: waitEta.deliveryMinutes,
                estimatedArrivalStart: waitEta.estimatedArrivalStartIso,
                estimatedArrivalEnd: waitEta.estimatedArrivalEndIso,
                etaNote: 'Packed & waiting for an available delivery rider',
                updatedAt: now,
              }
            : o
        )
      );
      return;
    }

    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'Ready for Pickup',
        awaitingRider: true,
        readyAt: serverTimestamp(),
        trackingHistory: nextHistory,
        estimatedPrepMinutes: 0,
        estimatedDeliveryMinutes: waitEta.deliveryMinutes,
        estimatedArrivalStart: waitEta.estimatedArrivalStartIso,
        estimatedArrivalEnd: waitEta.estimatedArrivalEndIso,
        etaNote: 'Packed & waiting for an available delivery rider',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const retryRiderAssignment: BakeryDataContextValue['retryRiderAssignment'] = async (orderId) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord || ord.assignedRiderId || ord.isCounterPickup || isCounterPickupAddress(ord.deliveryAddress)) {
      return false;
    }
    if (getCanonicalStatusLabel(ord.status) !== 'Ready for Pickup') {
      return false;
    }
    const bestRider = selectBestAvailableRider(orders);
    if (!bestRider) return false;

    const now = new Date();
    const nextHistory = appendTrackingEvent(
      ord.trackingHistory,
      'Rider Assigned',
      `Automatically assigned to rider ${bestRider.displayName}`,
      'system'
    );
    const nextMembers = Array.from(
      new Set([ord.ownerId, bestRider.uid, ...(ord.memberUids || [])].filter(Boolean))
    ).slice(0, 20);
    const eta = calculateOrderEta({
      order: { ...ord, status: 'Rider Assigned', assignedRiderId: bestRider.uid },
      activeBakeryQueueCount: activeQueueCount,
      availableRiderCount: 1,
      now,
      mapsConfigured,
    });

    if (isPreviewMode) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: 'Rider Assigned',
                assignedRiderId: bestRider.uid,
                assignedRiderName: bestRider.displayName,
                assignedRiderPhone: bestRider.phone,
                riderAssignedAt: now,
                awaitingRider: false,
                memberUids: nextMembers,
                trackingHistory: nextHistory,
                estimatedPrepMinutes: 0,
                estimatedDeliveryMinutes: eta.deliveryMinutes,
                estimatedArrivalStart: eta.estimatedArrivalStartIso,
                estimatedArrivalEnd: eta.estimatedArrivalEndIso,
                etaNote: `Rider ${bestRider.displayName} assigned automatically`,
                updatedAt: now,
              }
            : o
        )
      );
      return true;
    }

    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'Rider Assigned',
        assignedRiderId: bestRider.uid,
        assignedRiderName: bestRider.displayName.slice(0, 100),
        assignedRiderPhone: bestRider.phone.slice(0, 30),
        riderAssignedAt: serverTimestamp(),
        awaitingRider: false,
        memberUids: nextMembers,
        trackingHistory: nextHistory,
        estimatedPrepMinutes: 0,
        estimatedDeliveryMinutes: eta.deliveryMinutes,
        estimatedArrivalStart: eta.estimatedArrivalStartIso,
        estimatedArrivalEnd: eta.estimatedArrivalEndIso,
        etaNote: `Rider ${bestRider.displayName} assigned automatically`.slice(0, 240),
        updatedAt: serverTimestamp(),
      });
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const startOrderDelivery: BakeryDataContextValue['startOrderDelivery'] = async (orderId) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;
    if (getCanonicalStatusLabel(ord.status) !== 'Rider Assigned') return;

    const now = new Date();
    const riderName = ord.assignedRiderName || profile?.displayName || 'Delivery Rider';
    const nextHistory = appendTrackingEvent(
      ord.trackingHistory,
      'Out for Delivery',
      `Rider ${riderName} picked up order and is en route`,
      'rider',
      riderName
    );
    const eta = calculateOrderEta({
      order: { ...ord, status: 'Out for Delivery', outForDeliveryAt: now },
      activeBakeryQueueCount: activeQueueCount,
      availableRiderCount: 1,
      now,
      mapsConfigured,
    });

    if (isPreviewMode) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: 'Out for Delivery',
                outForDeliveryAt: now,
                trackingHistory: nextHistory,
                estimatedPrepMinutes: 0,
                estimatedDeliveryMinutes: eta.deliveryMinutes,
                estimatedArrivalStart: eta.estimatedArrivalStartIso,
                estimatedArrivalEnd: eta.estimatedArrivalEndIso,
                etaNote: eta.sourceLabel.slice(0, 240),
                updatedAt: now,
              }
            : o
        )
      );
      return;
    }

    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'Out for Delivery',
        outForDeliveryAt: serverTimestamp(),
        trackingHistory: nextHistory,
        estimatedPrepMinutes: 0,
        estimatedDeliveryMinutes: eta.deliveryMinutes,
        estimatedArrivalStart: eta.estimatedArrivalStartIso,
        estimatedArrivalEnd: eta.estimatedArrivalEndIso,
        etaNote: eta.sourceLabel.slice(0, 240),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const updateOrderStatus: BakeryDataContextValue['updateOrderStatus'] = async (
    orderId,
    nextStatus
  ) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;

    const currentCanonical = getCanonicalStatusLabel(ord.status);
    const targetCanonical = getCanonicalStatusLabel(nextStatus) as OrderStatus;
    if (currentCanonical === targetCanonical && ord.status === targetCanonical) return;

    if (currentCanonical === 'Order Placed' && targetCanonical === 'Order Confirmed') {
      await confirmOrder(orderId);
      return;
    }
    if (
      (currentCanonical === 'Order Confirmed' || currentCanonical === 'Order Placed') &&
      targetCanonical === 'Preparing'
    ) {
      await startOrderPreparation(orderId);
      return;
    }
    if (targetCanonical === 'Ready for Pickup' && currentCanonical !== 'Ready for Pickup') {
      await markOrderReady(orderId);
      return;
    }
    if (currentCanonical === 'Rider Assigned' && targetCanonical === 'Out for Delivery') {
      await startOrderDelivery(orderId);
      return;
    }

    const now = new Date();
    const actorName = profile?.displayName || 'Admin';
    const actorRole = profile?.role || 'admin';
    const counterPickup = Boolean(ord.isCounterPickup || isCounterPickupAddress(ord.deliveryAddress));
    let assignedRiderPatch: {
      assignedRiderId?: string;
      assignedRiderName?: string;
      assignedRiderPhone?: string;
      memberUids?: string[];
      readyAt?: Date;
      riderAssignedAt?: Date;
    } = {};
    let eventNote = `Order status updated to ${targetCanonical} by ${actorName}`;

    if (targetCanonical === 'Rider Assigned' && !ord.assignedRiderId && !counterPickup) {
      const bestRider = selectBestAvailableRider(orders);
      if (bestRider) {
        assignedRiderPatch = {
          assignedRiderId: bestRider.uid,
          assignedRiderName: bestRider.displayName.slice(0, 100),
          assignedRiderPhone: bestRider.phone.slice(0, 30),
          riderAssignedAt: now,
          readyAt: ord.readyAt ? toDateObject(ord.readyAt) : now,
          memberUids: Array.from(
            new Set([ord.ownerId, bestRider.uid, ...(ord.memberUids || [])].filter(Boolean))
          ).slice(0, 20),
        };
        eventNote = `Status updated to Rider Assigned (${bestRider.displayName}) by ${actorName}`;
      }
    }

    const nextHistory = appendTrackingEvent(
      ord.trackingHistory,
      targetCanonical,
      eventNote,
      actorRole,
      actorName
    );
    const eta = calculateOrderEta({
      order: {
        ...ord,
        status: targetCanonical,
        ...(assignedRiderPatch.assignedRiderId
          ? { assignedRiderId: assignedRiderPatch.assignedRiderId }
          : {}),
      },
      activeBakeryQueueCount: activeQueueCount,
      availableRiderCount: riders.filter((r) => r.active && r.available).length,
      now,
      mapsConfigured,
    });

    const isPostPrep =
      targetCanonical === 'Ready for Pickup' ||
      targetCanonical === 'Rider Assigned' ||
      targetCanonical === 'Out for Delivery' ||
      targetCanonical === 'Delivered' ||
      targetCanonical === 'Cancelled';
    const isTerminal = targetCanonical === 'Delivered' || targetCanonical === 'Cancelled';
    const clearWaitingFlag =
      targetCanonical === 'Rider Assigned' ||
      targetCanonical === 'Out for Delivery' ||
      targetCanonical === 'Delivered' ||
      targetCanonical === 'Cancelled' ||
      counterPickup;
    const etaNote =
      targetCanonical === 'Delivered'
        ? 'Delivered'
        : targetCanonical === 'Cancelled'
          ? 'Order cancelled'
          : assignedRiderPatch.assignedRiderName
            ? `Rider ${assignedRiderPatch.assignedRiderName} assigned automatically`
            : eta.sourceLabel.slice(0, 240);

    const previewFields: Partial<BakeryOrder> = {
      status: targetCanonical,
      trackingHistory: nextHistory,
      estimatedPrepMinutes: isPostPrep ? 0 : eta.prepMinutes,
      estimatedDeliveryMinutes: isTerminal ? 0 : eta.deliveryMinutes,
      estimatedArrivalStart: eta.estimatedArrivalStartIso,
      estimatedArrivalEnd: eta.estimatedArrivalEndIso,
      etaNote,
      ...(clearWaitingFlag ? { awaitingRider: false } : {}),
      ...(assignedRiderPatch.assignedRiderId
        ? {
            assignedRiderId: assignedRiderPatch.assignedRiderId,
            assignedRiderName: assignedRiderPatch.assignedRiderName,
            assignedRiderPhone: assignedRiderPatch.assignedRiderPhone,
            riderAssignedAt: assignedRiderPatch.riderAssignedAt,
            readyAt: assignedRiderPatch.readyAt,
            memberUids: assignedRiderPatch.memberUids,
          }
        : {}),
      updatedAt: now,
    };

    if (targetCanonical === 'Preparing') previewFields.prepStartedAt = now;
    if (targetCanonical === 'Ready for Pickup') previewFields.readyAt = now;
    if (targetCanonical === 'Out for Delivery') previewFields.outForDeliveryAt = now;
    if (targetCanonical === 'Delivered') previewFields.deliveredAt = now;

    if (isPreviewMode) {
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, ...previewFields } : o))
      );
      return;
    }

    const firestoreFields: Record<string, unknown> = {
      status: targetCanonical,
      trackingHistory: nextHistory,
      estimatedPrepMinutes: previewFields.estimatedPrepMinutes,
      estimatedDeliveryMinutes: previewFields.estimatedDeliveryMinutes,
      estimatedArrivalStart: eta.estimatedArrivalStartIso,
      estimatedArrivalEnd: eta.estimatedArrivalEndIso,
      etaNote,
      ...(clearWaitingFlag ? { awaitingRider: false } : {}),
      ...(assignedRiderPatch.assignedRiderId
        ? {
            assignedRiderId: assignedRiderPatch.assignedRiderId,
            assignedRiderName: assignedRiderPatch.assignedRiderName,
            assignedRiderPhone: assignedRiderPatch.assignedRiderPhone,
            riderAssignedAt: serverTimestamp(),
            ...(ord.readyAt ? {} : { readyAt: serverTimestamp() }),
            memberUids: assignedRiderPatch.memberUids,
          }
        : {}),
      updatedAt: serverTimestamp(),
    };
    if (targetCanonical === 'Preparing') firestoreFields.prepStartedAt = serverTimestamp();
    if (targetCanonical === 'Ready for Pickup') firestoreFields.readyAt = serverTimestamp();
    if (targetCanonical === 'Out for Delivery') firestoreFields.outForDeliveryAt = serverTimestamp();
    if (targetCanonical === 'Delivered') firestoreFields.deliveredAt = serverTimestamp();

    try {
      await updateDoc(doc(db, 'orders', orderId), firestoreFields);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const updateOrderRiderLocation: BakeryDataContextValue['updateOrderRiderLocation'] = async (
    orderId,
    location
  ) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;
    const now = new Date();
    const eta = calculateOrderEta({
      order: { ...ord, riderLocation: location },
      activeBakeryQueueCount: activeQueueCount,
      availableRiderCount: 1,
      now,
      mapsConfigured,
    });

    if (isPreviewMode) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                riderLocation: location,
                estimatedDeliveryMinutes: eta.deliveryMinutes,
                estimatedArrivalStart: eta.estimatedArrivalStartIso,
                estimatedArrivalEnd: eta.estimatedArrivalEndIso,
                etaNote: eta.sourceLabel.slice(0, 240),
                updatedAt: now,
              }
            : o
        )
      );
      return;
    }

    try {
      await updateDoc(doc(db, 'orders', orderId), {
        riderLocation: location,
        estimatedDeliveryMinutes: eta.deliveryMinutes,
        estimatedArrivalStart: eta.estimatedArrivalStartIso,
        estimatedArrivalEnd: eta.estimatedArrivalEndIso,
        etaNote: eta.sourceLabel.slice(0, 240),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const verifyDeliveryOtpAndComplete: BakeryDataContextValue['verifyDeliveryOtpAndComplete'] = async (
    orderId,
    otpInput
  ) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) throw new Error('Order not found.');
    const cleanOtp = otpInput.trim();
    if (!/^\d{4,6}$/.test(cleanOtp)) {
      throw new Error('Please enter the 4-digit delivery verification OTP from the customer.');
    }

    const now = new Date();
    const actorName = ord.assignedRiderName || profile?.displayName || 'Delivery Staff';
    const nextHistory = appendTrackingEvent(
      ord.trackingHistory,
      'Delivered',
      'Delivery OTP verified and order handed over',
      profile?.role || 'rider',
      actorName
    );

    if (isPreviewMode) {
      const secret = orderSecrets[orderId];
      if (!secret || secret.otpCode !== cleanOtp) {
        throw new Error('Incorrect delivery OTP. Please verify the 4-digit code shown on the customer tracking screen.');
      }
      setOrderSecrets((prev) => ({
        ...prev,
        [orderId]: { ...secret, verified: true, updatedAt: now },
      }));
      const nextOrders = orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: 'Delivered' as OrderStatus,
              otpVerified: true,
              deliveredAt: now,
              trackingHistory: nextHistory,
              estimatedPrepMinutes: 0,
              estimatedDeliveryMinutes: 0,
              etaNote: 'Delivered and verified with customer OTP',
              updatedAt: now,
            }
          : o
      );

      // Automatically dispatch any queued Waiting-for-Rider order if a rider is now free
      const waitingOrder = nextOrders.find(
        (o) =>
          getCanonicalStatusLabel(o.status) === 'Ready for Pickup' &&
          o.awaitingRider &&
          !o.assignedRiderId &&
          !o.isCounterPickup &&
          !isCounterPickupAddress(o.deliveryAddress)
      );
      if (waitingOrder) {
        const freedRider = selectBestAvailableRider(nextOrders);
        if (freedRider) {
          const dispatchHistory = appendTrackingEvent(
            waitingOrder.trackingHistory,
            'Rider Assigned',
            `Automatically assigned to freed rider ${freedRider.displayName}`,
            'system'
          );
          const nextMembers = Array.from(
            new Set([waitingOrder.ownerId, freedRider.uid, ...(waitingOrder.memberUids || [])].filter(Boolean))
          ).slice(0, 20);
          setOrders(
            nextOrders.map((o) =>
              o.id === waitingOrder.id
                ? {
                    ...o,
                    status: 'Rider Assigned',
                    assignedRiderId: freedRider.uid,
                    assignedRiderName: freedRider.displayName,
                    assignedRiderPhone: freedRider.phone,
                    riderAssignedAt: now,
                    awaitingRider: false,
                    memberUids: nextMembers,
                    trackingHistory: dispatchHistory,
                    etaNote: `Rider ${freedRider.displayName} assigned automatically`,
                    updatedAt: now,
                  }
                : o
            )
          );
          return;
        }
      }
      setOrders(nextOrders);
      return;
    }

    // Firestore Mode: atomic batch verifying otpSubmitted == orderSecrets.otpCode via security rules
    const batch = writeBatch(db);
    batch.update(doc(db, 'orderSecrets', orderId), {
      verified: true,
      otpSubmitted: cleanOtp,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'orders', orderId), {
      status: 'Delivered',
      otpVerified: true,
      deliveredAt: serverTimestamp(),
      trackingHistory: nextHistory,
      estimatedDeliveryMinutes: 0,
      estimatedArrivalStart: now.toISOString(),
      estimatedArrivalEnd: now.toISOString(),
      etaNote: 'Delivered and verified with customer OTP',
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
        throw new Error('Incorrect delivery OTP or unauthorized delivery completion. Please verify the 4-digit code with the customer.');
      }
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const placeCustomerOrder: BakeryDataContextValue['placeCustomerOrder'] = async (input) => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      throw new Error('Please sign in with a verified customer account to place an order.');
    }
    const docId = generateSafeId('ord');
    const orderCode = sanitizeCode(`CB-${Date.now().toString(36).toUpperCase().slice(-6)}`, `CB-${Date.now()}`);
    const orderDate = new Date().toISOString().slice(0, 10);
    const cleanItems = input.items.slice(0, 50).map((item) => {
      const cleanCustom = sanitizeCustomization(item.customization);
      const unitPrice = Math.max(0, Number(item.unitPrice));
      const baseUnitPrice =
        typeof item.baseUnitPrice === 'number' && item.baseUnitPrice >= 0
          ? Math.round(item.baseUnitPrice)
          : cleanCustom?.extraPrice
            ? Math.max(0, unitPrice - cleanCustom.extraPrice)
            : undefined;
      return {
        ...(item.productId ? { productId: item.productId } : {}),
        name: item.name.trim().slice(0, 100),
        quantity: Math.max(1, Math.floor(item.quantity)),
        unitPrice,
        ...(baseUnitPrice !== undefined ? { baseUnitPrice } : {}),
        ...(item.imageUrl ? { imageUrl: item.imageUrl.slice(0, 1000) } : {}),
        ...(cleanCustom ? { customization: cleanCustom } : {}),
      };
    });
    const hasCustomCakeItem = cleanItems.some(
      (i) => i.customization?.categoryType === 'cake'
    );
    const rawSubtotal = cleanItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    const computedPricing = calculateOrderPricing(
      input.subtotal !== undefined ? input.subtotal : rawSubtotal,
      Math.max(0, Number(settings.taxRate ?? 5)),
      { isSignedIn: true }
    );
    const cleanAddress = input.deliveryAddress.trim().slice(0, 300);
    const isCounterPickup = isCounterPickupAddress(cleanAddress);
    const eta = calculateOrderEta({
      order: {
        items: cleanItems,
        isCustomCake: hasCustomCakeItem,
        deliveryAddress: cleanAddress,
        isCounterPickup,
        status: 'Order Placed',
      },
      activeBakeryQueueCount: activeQueueCount,
      availableRiderCount: riders.filter((r) => r.active && r.available).length,
      mapsConfigured,
    });
    const initialHistory: OrderTrackingEvent[] = [
      {
        status: 'Order Placed',
        timestamp: new Date().toISOString(),
        note: 'Order placed — automatic tracking started',
        actorRole: 'customer',
        actorName: input.customerName.trim().slice(0, 80),
      },
    ];
    const orderMemberUids = Array.from(
      new Set([firebaseUser.uid, ...(settings.memberUids || [])])
    ).slice(0, 20);
    const otpCode = generateDeliveryOtpCode();

    const payload: Omit<BakeryOrder, 'id' | 'createdAt' | 'updatedAt'> = {
      orderCode,
      customerName: input.customerName.trim().slice(0, 100),
      customerPhone: input.customerPhone.trim().slice(0, 30),
      customerId: firebaseUser.uid,
      items: cleanItems,
      subtotal: computedPricing.subtotal,
      discountRate: input.discountRate !== undefined ? Math.max(0, Number(input.discountRate)) : computedPricing.discountRate,
      discountAmount: input.discountAmount !== undefined ? Math.max(0, Number(input.discountAmount)) : computedPricing.discountAmount,
      totalAmount: Math.max(0, Number(input.totalAmount ?? computedPricing.grandTotal)),
      advancePaid: 0,
      orderDate,
      deliveryDate: input.deliveryDate.slice(0, 40),
      status: 'Order Placed',
      paymentStatus: 'Unpaid',
      specialInstructions: (input.specialInstructions || '').trim().slice(0, 600),
      deliveryAddress: cleanAddress,
      paymentMethod: input.paymentMethod.trim().slice(0, 40),
      isCustomCake: hasCustomCakeItem,
      isCounterPickup,
      trackingHistory: initialHistory,
      estimatedPrepMinutes: eta.prepMinutes,
      estimatedDeliveryMinutes: eta.deliveryMinutes,
      estimatedArrivalStart: eta.estimatedArrivalStartIso,
      estimatedArrivalEnd: eta.estimatedArrivalEndIso,
      etaNote: eta.sourceLabel.slice(0, 240),
      ownerId: firebaseUser.uid,
      memberUids: orderMemberUids,
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'orders', docId), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'orderSecrets', docId), {
        orderId: docId,
        ownerId: firebaseUser.uid,
        otpCode,
        verified: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return {
        id: docId,
        ...payload,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `orders/${docId}`);
    }
  };

  const cancelCustomerOrder: BakeryDataContextValue['cancelCustomerOrder'] = async (orderId) => {
    if (!firebaseUser?.emailVerified) return;
    const ord = orders.find((o) => o.id === orderId);
    const nextHistory = appendTrackingEvent(
      ord?.trackingHistory,
      'Cancelled',
      'Order cancelled by customer prior to kitchen confirmation',
      'customer',
      profile?.displayName
    );
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'Cancelled',
        trackingHistory: nextHistory,
        etaNote: 'Order cancelled',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const deleteOrder = async (id: string) => {
    if (isPreviewMode) {
      setOrders((prev) => prev.filter((o) => o.id !== id));
      return;
    }
    try {
      await deleteDoc(doc(db, 'orders', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `orders/${id}`);
    }
  };

  // Customers CRUD
  const saveCustomer = async (input: Partial<Customer> & { name: string; phone: string }, id?: string) => {
    const docId = id || generateSafeId('cust');
    const payload = {
      name: input.name.trim().slice(0, 100),
      phone: input.phone.trim().slice(0, 30),
      email: (input.email || '').trim().slice(0, 160),
      address: (input.address || '').trim().slice(0, 300),
      totalSpending: Math.max(0, Number(input.totalSpending ?? 0)),
      ordersCount: Math.max(0, Number(input.ordersCount ?? 0)),
      loyaltyPoints: Math.max(0, Number(input.loyaltyPoints ?? 0)),
    };
    if (isPreviewMode) {
      setCustomers((prev) => {
        const exists = prev.some((c) => c.id === docId);
        if (exists) return prev.map((c) => (c.id === docId ? { ...c, ...payload, updatedAt: new Date() } : c));
        return [{ id: docId, ...payload, ownerId: activeUid, memberUids: activeMemberUids, createdAt: new Date(), updatedAt: new Date() }, ...prev];
      });
      return;
    }
    try {
      if (id) {
        await updateDoc(doc(db, 'customers', id), { ...payload, memberUids: activeMemberUids, updatedAt: serverTimestamp() });
      } else {
        await setDoc(doc(db, 'customers', docId), {
          ...payload,
          ownerId: activeUid,
          memberUids: activeMemberUids,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, id ? OperationType.UPDATE : OperationType.CREATE, `customers/${docId}`);
    }
  };

  const deleteCustomer = async (id: string) => {
    if (isPreviewMode) {
      setCustomers((prev) => prev.filter((c) => c.id !== id));
      return;
    }
    try {
      await deleteDoc(doc(db, 'customers', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `customers/${id}`);
    }
  };

  // Suppliers & Purchases
  const saveSupplier = async (input: Partial<Supplier> & { name: string; phone: string }, id?: string) => {
    const docId = id || generateSafeId('sup');
    const payload = {
      name: input.name.trim().slice(0, 100),
      contactPerson: (input.contactPerson || '').trim().slice(0, 100),
      phone: input.phone.trim().slice(0, 30),
      email: (input.email || '').trim().slice(0, 160),
      address: (input.address || '').trim().slice(0, 300),
      supplyCategory: (input.supplyCategory || '').trim().slice(0, 80),
      totalPurchased: Math.max(0, Number(input.totalPurchased ?? 0)),
      totalPaid: Math.max(0, Number(input.totalPaid ?? 0)),
      outstandingBalance: Math.max(0, Number(input.outstandingBalance ?? 0)),
    };
    if (isPreviewMode) {
      setSuppliers((prev) => {
        const exists = prev.some((s) => s.id === docId);
        if (exists) return prev.map((s) => (s.id === docId ? { ...s, ...payload, updatedAt: new Date() } : s));
        return [{ id: docId, ...payload, ownerId: activeUid, memberUids: activeMemberUids, createdAt: new Date(), updatedAt: new Date() }, ...prev];
      });
      return;
    }
    try {
      if (id) {
        await updateDoc(doc(db, 'suppliers', id), { ...payload, memberUids: activeMemberUids, updatedAt: serverTimestamp() });
      } else {
        await setDoc(doc(db, 'suppliers', docId), {
          ...payload,
          ownerId: activeUid,
          memberUids: activeMemberUids,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, id ? OperationType.UPDATE : OperationType.CREATE, `suppliers/${docId}`);
    }
  };

  const deleteSupplier = async (id: string) => {
    if (isPreviewMode) {
      setSuppliers((prev) => prev.filter((s) => s.id !== id));
      return;
    }
    try {
      await deleteDoc(doc(db, 'suppliers', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `suppliers/${id}`);
    }
  };

  const recordSupplierPayment = async (supplierId: string, paymentAmount: number) => {
    const sup = suppliers.find((s) => s.id === supplierId);
    if (!sup || paymentAmount <= 0) return;
    const newPaid = sup.totalPaid + paymentAmount;
    const newOutstanding = Math.max(0, sup.totalPurchased - newPaid);

    if (isPreviewMode) {
      setSuppliers((prev) =>
        prev.map((s) =>
          s.id === supplierId ? { ...s, totalPaid: newPaid, outstandingBalance: newOutstanding, updatedAt: new Date() } : s
        )
      );
      return;
    }
    try {
      await updateDoc(doc(db, 'suppliers', supplierId), {
        totalPaid: newPaid,
        outstandingBalance: newOutstanding,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `suppliers/${supplierId}`);
    }
  };

  const recordPurchase: BakeryDataContextValue['recordPurchase'] = async (input) => {
    const purchaseId = generateSafeId('pur');
    const totalCost = Math.max(0, input.quantity * input.unitCost);
    const paidAmount = Math.min(totalCost, Math.max(0, input.paidAmount));
    const status: Purchase['status'] = paidAmount >= totalCost ? 'Paid' : paidAmount > 0 ? 'Partial Payment' : 'Received';
    const invNo = sanitizeCode(input.invoiceNumber, `PINV-${Date.now().toString(36).toUpperCase()}`);

    const newPurchase: Purchase = {
      id: purchaseId,
      invoiceNumber: invNo,
      supplierId: input.supplierId,
      supplierName: input.supplierName.slice(0, 100),
      ingredientId: input.ingredientId || '',
      ingredientName: input.ingredientName.slice(0, 100),
      quantity: Math.max(0, input.quantity),
      unit: input.unit.slice(0, 20),
      unitCost: Math.max(0, input.unitCost),
      totalCost,
      paidAmount,
      purchaseDate: input.purchaseDate.slice(0, 40),
      status,
      ownerId: activeUid,
      memberUids: activeMemberUids,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const sup = suppliers.find((s) => s.id === input.supplierId);
    const ing = input.ingredientId ? ingredients.find((i) => i.id === input.ingredientId) : undefined;
    const recorder = (profile?.displayName || 'Admin').slice(0, 100);

    if (isPreviewMode) {
      setPurchases((prev) => [newPurchase, ...prev]);
      if (sup) {
        const nextTotal = sup.totalPurchased + totalCost;
        const nextPaid = sup.totalPaid + paidAmount;
        setSuppliers((prev) =>
          prev.map((s) =>
            s.id === sup.id
              ? { ...s, totalPurchased: nextTotal, totalPaid: nextPaid, outstandingBalance: Math.max(0, nextTotal - nextPaid), updatedAt: new Date() }
              : s
          )
        );
      }
      if (ing) {
        setIngredients((prev) =>
          prev.map((i) =>
            i.id === ing.id
              ? { ...i, stockQuantity: i.stockQuantity + input.quantity, costPerUnit: input.unitCost, updatedAt: new Date() }
              : i
          )
        );
        setInventoryMovements((prev) => [
          {
            id: generateSafeId('mov'),
            itemType: 'ingredient',
            itemId: ing.id,
            itemName: ing.name,
            movementType: 'IN',
            quantity: input.quantity,
            unit: ing.unit,
            reason: `Supplier purchase ${invNo}`,
            recordedBy: recorder,
            ownerId: activeUid,
            memberUids: activeMemberUids,
            createdAt: new Date(),
          },
          ...prev,
        ]);
      }
      return;
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'purchases', purchaseId), {
      invoiceNumber: invNo,
      supplierId: newPurchase.supplierId,
      supplierName: newPurchase.supplierName,
      ingredientId: newPurchase.ingredientId,
      ingredientName: newPurchase.ingredientName,
      quantity: newPurchase.quantity,
      unit: newPurchase.unit,
      unitCost: newPurchase.unitCost,
      totalCost: newPurchase.totalCost,
      paidAmount: newPurchase.paidAmount,
      purchaseDate: newPurchase.purchaseDate,
      status: newPurchase.status,
      ownerId: activeUid,
      memberUids: activeMemberUids,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (sup) {
      const nextTotal = sup.totalPurchased + totalCost;
      const nextPaid = sup.totalPaid + paidAmount;
      batch.update(doc(db, 'suppliers', sup.id), {
        totalPurchased: nextTotal,
        totalPaid: nextPaid,
        outstandingBalance: Math.max(0, nextTotal - nextPaid),
        updatedAt: serverTimestamp(),
      });
    }

    if (ing) {
      batch.update(doc(db, 'ingredients', ing.id), {
        stockQuantity: ing.stockQuantity + input.quantity,
        costPerUnit: input.unitCost,
        updatedAt: serverTimestamp(),
      });
      const movId = generateSafeId('mov');
      batch.set(doc(db, 'inventory', movId), {
        itemType: 'ingredient',
        itemId: ing.id,
        itemName: ing.name.slice(0, 100),
        movementType: 'IN',
        quantity: input.quantity,
        unit: ing.unit.slice(0, 20),
        reason: `Supplier purchase ${invNo}`,
        recordedBy: recorder,
        ownerId: activeUid,
        memberUids: activeMemberUids,
        createdAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `purchases/${purchaseId}`);
    }
  };

  const updatePurchasePayment = async (purchaseId: string, paidAmount: number) => {
    const pur = purchases.find((p) => p.id === purchaseId);
    if (!pur) return;
    const clamped = Math.min(pur.totalCost, Math.max(0, paidAmount));
    const status: Purchase['status'] = clamped >= pur.totalCost ? 'Paid' : clamped > 0 ? 'Partial Payment' : 'Received';
    const delta = clamped - pur.paidAmount;
    const sup = suppliers.find((s) => s.id === pur.supplierId);

    if (isPreviewMode) {
      setPurchases((prev) => prev.map((p) => (p.id === purchaseId ? { ...p, paidAmount: clamped, status, updatedAt: new Date() } : p)));
      if (sup && delta !== 0) {
        const nextPaid = Math.max(0, sup.totalPaid + delta);
        setSuppliers((prev) =>
          prev.map((s) => (s.id === sup.id ? { ...s, totalPaid: nextPaid, outstandingBalance: Math.max(0, s.totalPurchased - nextPaid) } : s))
        );
      }
      return;
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'purchases', purchaseId), {
      paidAmount: clamped,
      status,
      updatedAt: serverTimestamp(),
    });
    if (sup && delta !== 0) {
      const nextPaid = Math.max(0, sup.totalPaid + delta);
      batch.update(doc(db, 'suppliers', sup.id), {
        totalPaid: nextPaid,
        outstandingBalance: Math.max(0, sup.totalPurchased - nextPaid),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `purchases/${purchaseId}`);
    }
  };

  // Ingredients & Inventory Movements
  const saveIngredient = async (input: Partial<Ingredient> & { name: string; unit: string }, id?: string) => {
    const docId = id || generateSafeId('ing');
    const payload = {
      name: input.name.trim().slice(0, 80),
      unit: input.unit.trim().slice(0, 20),
      stockQuantity: Math.max(0, Number(input.stockQuantity ?? 0)),
      lowStockThreshold: Math.max(0, Number(input.lowStockThreshold ?? 10)),
      costPerUnit: Math.max(0, Number(input.costPerUnit ?? 0)),
      expiryDate: (input.expiryDate || new Date().toISOString().slice(0, 10)).slice(0, 40),
      supplierName: (input.supplierName || '').trim().slice(0, 100),
    };
    if (isPreviewMode) {
      setIngredients((prev) => {
        const exists = prev.some((i) => i.id === docId);
        if (exists) return prev.map((i) => (i.id === docId ? { ...i, ...payload, updatedAt: new Date() } : i));
        return [{ id: docId, ...payload, ownerId: activeUid, memberUids: activeMemberUids, createdAt: new Date(), updatedAt: new Date() }, ...prev];
      });
      return;
    }
    try {
      if (id) {
        await updateDoc(doc(db, 'ingredients', id), { ...payload, memberUids: activeMemberUids, updatedAt: serverTimestamp() });
      } else {
        await setDoc(doc(db, 'ingredients', docId), {
          ...payload,
          ownerId: activeUid,
          memberUids: activeMemberUids,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, id ? OperationType.UPDATE : OperationType.CREATE, `ingredients/${docId}`);
    }
  };

  const deleteIngredient = async (id: string) => {
    if (isPreviewMode) {
      setIngredients((prev) => prev.filter((i) => i.id !== id));
      return;
    }
    try {
      await deleteDoc(doc(db, 'ingredients', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `ingredients/${id}`);
    }
  };

  const recordStockMovement: BakeryDataContextValue['recordStockMovement'] = async (input) => {
    const movId = generateSafeId('mov');
    const recorder = (profile?.displayName || 'Staff').slice(0, 100);
    const qty = Math.max(0, input.quantity);

    const item =
      input.itemType === 'ingredient'
        ? ingredients.find((i) => i.id === input.itemId)
        : products.find((p) => p.id === input.itemId);
    if (!item) return;

    const unit = input.itemType === 'ingredient' ? (item as Ingredient).unit : 'pcs';
    const currentQty = item.stockQuantity;
    const nextQty =
      input.movementType === 'IN'
        ? currentQty + qty
        : input.movementType === 'OUT'
          ? Math.max(0, currentQty - qty)
          : qty;

    const movement: InventoryMovement = {
      id: movId,
      itemType: input.itemType,
      itemId: item.id,
      itemName: item.name.slice(0, 100),
      movementType: input.movementType,
      quantity: qty,
      unit: unit.slice(0, 20),
      reason: input.reason.trim().slice(0, 200) || 'Manual stock update',
      recordedBy: recorder,
      ownerId: activeUid,
      memberUids: activeMemberUids,
      createdAt: new Date(),
    };

    if (isPreviewMode) {
      setInventoryMovements((prev) => [movement, ...prev]);
      if (input.itemType === 'ingredient') {
        setIngredients((prev) => prev.map((i) => (i.id === item.id ? { ...i, stockQuantity: nextQty, updatedAt: new Date() } : i)));
      } else {
        setProducts((prev) => prev.map((p) => (p.id === item.id ? { ...p, stockQuantity: nextQty, updatedAt: new Date() } : p)));
      }
      return;
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'inventory', movId), {
      itemType: movement.itemType,
      itemId: movement.itemId,
      itemName: movement.itemName,
      movementType: movement.movementType,
      quantity: movement.quantity,
      unit: movement.unit,
      reason: movement.reason,
      recordedBy: movement.recordedBy,
      ownerId: activeUid,
      memberUids: activeMemberUids,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, input.itemType === 'ingredient' ? 'ingredients' : 'products', item.id), {
      stockQuantity: nextQty,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `inventory/${movId}`);
    }
  };

  // Expenses CRUD
  const saveExpense: BakeryDataContextValue['saveExpense'] = async (input, id) => {
    const docId = id || generateSafeId('exp');
    const payload = {
      category: input.category,
      title: input.title.trim().slice(0, 120),
      amount: Math.max(0, Number(input.amount)),
      expenseDate: input.expenseDate.slice(0, 40),
      paymentMethod: (input.paymentMethod || 'Cash').slice(0, 40),
      notes: (input.notes || '').trim().slice(0, 300),
    };
    if (isPreviewMode) {
      setExpenses((prev) => {
        const exists = prev.some((e) => e.id === docId);
        if (exists) return prev.map((e) => (e.id === docId ? { ...e, ...payload, updatedAt: new Date() } : e));
        return [{ id: docId, ...payload, ownerId: activeUid, memberUids: activeMemberUids, createdAt: new Date(), updatedAt: new Date() }, ...prev];
      });
      return;
    }
    try {
      if (id) {
        await updateDoc(doc(db, 'expenses', id), { ...payload, memberUids: activeMemberUids, updatedAt: serverTimestamp() });
      } else {
        await setDoc(doc(db, 'expenses', docId), {
          ...payload,
          ownerId: activeUid,
          memberUids: activeMemberUids,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, id ? OperationType.UPDATE : OperationType.CREATE, `expenses/${docId}`);
    }
  };

  const deleteExpense = async (id: string) => {
    if (isPreviewMode) {
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      return;
    }
    try {
      await deleteDoc(doc(db, 'expenses', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `expenses/${id}`);
    }
  };

  // Employees & Attendance
  const saveEmployee: BakeryDataContextValue['saveEmployee'] = async (input, id) => {
    const docId = id || generateSafeId('emp');
    const payload = {
      name: input.name.trim().slice(0, 100),
      role: input.role,
      phone: input.phone.trim().slice(0, 30),
      email: (input.email || '').trim().slice(0, 160),
      monthlySalary: Math.max(0, Number(input.monthlySalary ?? 0)),
      joinDate: (input.joinDate || new Date().toISOString().slice(0, 10)).slice(0, 40),
      status: input.status || 'Active',
      permissions: (input.permissions || ['pos', 'orders']).slice(0, 20),
      leaveBalance: Math.max(0, Number(input.leaveBalance ?? 12)),
    };
    if (isPreviewMode) {
      setEmployees((prev) => {
        const exists = prev.some((e) => e.id === docId);
        if (exists) return prev.map((e) => (e.id === docId ? { ...e, ...payload, updatedAt: new Date() } : e));
        return [{ id: docId, ...payload, ownerId: activeUid, memberUids: activeMemberUids, createdAt: new Date(), updatedAt: new Date() }, ...prev];
      });
      return;
    }
    try {
      if (id) {
        await updateDoc(doc(db, 'employees', id), { ...payload, memberUids: activeMemberUids, updatedAt: serverTimestamp() });
      } else {
        await setDoc(doc(db, 'employees', docId), {
          ...payload,
          ownerId: activeUid,
          memberUids: activeMemberUids,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, id ? OperationType.UPDATE : OperationType.CREATE, `employees/${docId}`);
    }
  };

  const deleteEmployee = async (id: string) => {
    if (isPreviewMode) {
      setEmployees((prev) => prev.filter((e) => e.id !== id));
      return;
    }
    try {
      await deleteDoc(doc(db, 'employees', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `employees/${id}`);
    }
  };

  const markAttendance: BakeryDataContextValue['markAttendance'] = async (input) => {
    const safeDate = input.date.replace(/[^0-9-]/g, '');
    const docId = `att_${input.employeeId}_${safeDate}`.slice(0, 128);
    const existing = attendance.find((a) => a.id === docId || (a.employeeId === input.employeeId && a.date === input.date));
    const targetId = existing?.id || docId;

    const payload = {
      employeeId: input.employeeId,
      employeeName: input.employeeName.slice(0, 100),
      date: input.date.slice(0, 20),
      status: input.status,
      checkIn: (input.checkIn || '').slice(0, 20),
      checkOut: (input.checkOut || '').slice(0, 20),
      notes: (input.notes || '').slice(0, 240),
    };

    if (isPreviewMode) {
      setAttendance((prev) => {
        if (existing) return prev.map((a) => (a.id === targetId ? { ...a, ...payload, updatedAt: new Date() } : a));
        return [{ id: targetId, ...payload, ownerId: activeUid, memberUids: activeMemberUids, createdAt: new Date(), updatedAt: new Date() }, ...prev];
      });
      return;
    }

    try {
      if (existing) {
        await updateDoc(doc(db, 'attendance', targetId), {
          status: payload.status,
          checkIn: payload.checkIn,
          checkOut: payload.checkOut,
          notes: payload.notes,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'attendance', targetId), {
          ...payload,
          ownerId: activeUid,
          memberUids: activeMemberUids,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, existing ? OperationType.UPDATE : OperationType.CREATE, `attendance/${targetId}`);
    }
  };

  // Settings & User Access
  const saveSettings: BakeryDataContextValue['saveSettings'] = async (input) => {
    const targetId = settings.id || 'bakery';
    const payload = {
      bakeryName: input.bakeryName.trim().slice(0, 100) || 'CRAVEBAKE',
      tagline: (input.tagline ?? settings.tagline ?? '').slice(0, 160),
      phone: (input.phone ?? settings.phone ?? '').slice(0, 30),
      email: (input.email ?? settings.email ?? '').slice(0, 160),
      address: (input.address ?? settings.address ?? '').slice(0, 300),
      logoUrl: (input.logoUrl ?? settings.logoUrl ?? '').slice(0, 1000),
      currency: 'PKR' as const,
      taxRate: Math.max(0, Number(input.taxRate ?? 0)),
      taxLabel: (input.taxLabel ?? settings.taxLabel ?? 'GST').slice(0, 40),
      receiptHeader: (input.receiptHeader ?? settings.receiptHeader ?? '').slice(0, 240),
      receiptFooter: (input.receiptFooter ?? settings.receiptFooter ?? '').slice(0, 240),
    };

    if (isPreviewMode) {
      setSettings((prev) => ({ ...prev, ...payload, updatedAt: new Date() }));
      return;
    }

    try {
      await setDoc(
        doc(db, 'settings', targetId),
        {
          ...payload,
          ownerId: settings.ownerId || activeUid,
          memberUids: activeMemberUids,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `settings/${targetId}`);
    }
  };

  const updateUserAccess: BakeryDataContextValue['updateUserAccess'] = async (userId, updates) => {
    if (isPreviewMode) {
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...updates, updatedAt: new Date() } : u)));
      return;
    }
    try {
      await updateDoc(doc(db, 'users', userId), {
        role: updates.role,
        permissions: updates.permissions.slice(0, 20),
        active: updates.active,
        updatedAt: serverTimestamp(),
      });
      const targetUser = users.find((u) => u.id === userId);
      if (targetUser && (updates.role === 'rider' || targetUser.role === 'rider')) {
        const riderRef = doc(db, 'riderProfiles', userId);
        const existingRp = await getDoc(riderRef).catch(() => null);
        if (updates.role === 'rider') {
          if (existingRp?.exists()) {
            await updateDoc(riderRef, {
              active: updates.active,
              memberUids: Array.from(new Set([...activeMemberUids, userId])).slice(0, 20),
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(riderRef, {
              uid: userId,
              displayName: targetUser.displayName,
              phone: targetUser.phone || '',
              available: targetUser.riderAvailable !== false,
              active: updates.active,
              ownerId: activeUid,
              memberUids: Array.from(new Set([...activeMemberUids, userId])).slice(0, 20),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } else if (existingRp?.exists()) {
          await updateDoc(riderRef, {
            active: false,
            updatedAt: serverTimestamp(),
          });
        }
      }
      if (isBootstrappedAdmin) {
        if (updates.role === 'admin') {
          if (targetUser) {
            await setDoc(doc(db, 'admins', userId), {
              uid: userId,
              email: targetUser.email,
              grantedAt: serverTimestamp(),
            });
          }
        } else if (userId !== firebaseUser?.uid) {
          await deleteDoc(doc(db, 'admins', userId)).catch(() => undefined);
        }
      }
      // Keep settings/bakery.memberUids synced so future customer orders include updated active staff & riders
      const updatedStaffAndRiders = users
        .map((u) => (u.id === userId ? { ...u, role: updates.role, active: updates.active } : u))
        .filter((u) => u.active && u.role !== 'customer')
        .map((u) => u.uid);
      const nextSettingsMembers = Array.from(
        new Set([activeUid, ...(settings.memberUids || []), ...updatedStaffAndRiders].filter(Boolean))
      ).slice(0, 20);
      await setDoc(
        doc(db, 'settings', 'bakery'),
        { memberUids: nextSettingsMembers, updatedAt: serverTimestamp() },
        { merge: true }
      ).catch(() => undefined);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
    }
  };

  const legacyCatIdSet = new Set<string>(LEGACY_SEED_CATEGORY_IDS);
  const legacyProdIdSet = new Set<string>(LEGACY_SEED_PRODUCT_IDS);

  const dedupedCats: Category[] = [];
  const seenCatIds = new Set<string>();
  const seenCatNames = new Set<string>();
  for (const cat of categories) {
    if (!cat.active || legacyCatIdSet.has(cat.id)) continue;
    const norm = (cat.name || '').trim().toLowerCase();
    if (!norm || seenCatIds.has(cat.id) || seenCatNames.has(norm)) continue;
    seenCatIds.add(cat.id);
    seenCatNames.add(norm);
    dedupedCats.push(cat);
  }
  const missingStorefrontCategories = SAMPLE_CATEGORIES.filter(
    (c) =>
      c.active &&
      !seenCatIds.has(c.id) &&
      !seenCatNames.has(c.name.trim().toLowerCase())
  );
  const storefrontCategories = [...dedupedCats, ...missingStorefrontCategories].sort(
    (a, b) => a.displayOrder - b.displayOrder
  );

  const legacySeedImageSet = new Set<string>(Object.values(BAKERY_IMAGE_GALLERY));
  const canonicalProdById = new Map(SAMPLE_PRODUCTS.map((p) => [p.id, p]));
  const canonicalProdByName = new Map(
    SAMPLE_PRODUCTS.map((p) => [p.name.trim().toLowerCase(), p])
  );
  const sohanHalwaCanonical = SAMPLE_PRODUCTS.find(
    (p) => p.name.toLowerCase().includes('sohan halwa') || p.name.toLowerCase().includes('soan halwa')
  );
  if (sohanHalwaCanonical) {
    canonicalProdByName.set('sohan halwa', sohanHalwaCanonical);
    canonicalProdByName.set('soan halwa', sohanHalwaCanonical);
    canonicalProdByName.set('multani sohan halwa', sohanHalwaCanonical);
  }

  const isDeletedProductItem = (id: string, name?: string) => {
    if (legacyProdIdSet.has(id)) return true;
    if (id === 'prod_mithai_kala_jamun' || id === 'prod_mithai_motichoor_laddu') return true;
    const norm = (name || '').trim().toLowerCase();
    return (
      norm === 'motichoor laddu' ||
      norm === 'kala jamun' ||
      norm.includes('motichoor') ||
      norm.includes('kala jamun')
    );
  };

  const dedupedProds: Product[] = [];
  const seenProdIds = new Set<string>();
  const seenProdNames = new Set<string>();
  for (const prod of products) {
    if (!prod.active || isDeletedProductItem(prod.id, prod.name)) continue;
    const norm = (prod.name || '').trim().toLowerCase();
    if (!norm || seenProdIds.has(prod.id) || seenProdNames.has(norm)) continue;
    seenProdIds.add(prod.id);
    seenProdNames.add(norm);
    const canonicalMatch =
      canonicalProdById.get(prod.id) ??
      canonicalProdByName.get(norm) ??
      ((norm.includes('sohan halwa') || norm.includes('soan halwa')) ? sohanHalwaCanonical : undefined);

    const isSohanHalwa = norm.includes('sohan halwa') || norm.includes('soan halwa');
    const reconciledImageUrl =
      (isSohanHalwa && BAKERY_IMAGE_GALLERY.soanHalwa)
        ? BAKERY_IMAGE_GALLERY.soanHalwa
        : (canonicalMatch && canonicalMatch.imageUrl && (
            !prod.imageUrl ||
            prod.imageUrl.trim() === '' ||
            legacySeedImageSet.has(prod.imageUrl) ||
            canonicalMatch.imageUrl.startsWith('/src/assets/images/') ||
            prod.imageUrl.includes('photo-1548848221-0c2e4ef1e2d7') ||
            prod.imageUrl.includes('photo-1573140401552-3fab1c2d334d') ||
            prod.imageUrl.includes('photo-1621236378699-8599fee6c84c')
          )
            ? canonicalMatch.imageUrl
            : (prod.imageUrl || canonicalMatch?.imageUrl || ''));
    dedupedProds.push(
      reconciledImageUrl !== prod.imageUrl
        ? { ...prod, imageUrl: reconciledImageUrl }
        : prod
    );
  }
  const missingStorefrontProducts = SAMPLE_PRODUCTS.filter(
    (p) =>
      p.active &&
      !seenProdIds.has(p.id) &&
      !seenProdNames.has(p.name.trim().toLowerCase()) &&
      !isDeletedProductItem(p.id, p.name)
  );
  const storefrontProducts = [...dedupedProds, ...missingStorefrontProducts];

  const sanitizedProducts: Product[] = products
    .filter((prod) => prod.active && !isDeletedProductItem(prod.id, prod.name))
    .map((prod) => {
      const norm = (prod.name || '').trim().toLowerCase();
      if (norm.includes('sohan halwa') || norm.includes('soan halwa')) {
        if (!prod.imageUrl || prod.imageUrl !== BAKERY_IMAGE_GALLERY.soanHalwa) {
          return { ...prod, imageUrl: BAKERY_IMAGE_GALLERY.soanHalwa };
        }
      }
      return prod;
    });

  return (
    <BakeryDataContext.Provider
      value={{
        dataLoading,
        categories,
        products: sanitizedProducts,
        storefrontCategories,
        storefrontProducts,
        sales,
        orders,
        orderSecrets,
        riders,
        mapsConfigured,
        customers,
        suppliers,
        purchases,
        ingredients,
        inventoryMovements,
        expenses,
        employees,
        attendance,
        settings,
        users,
        seedSampleDataToFirestore,
        syncMissingCatalogToFirestore,
        saveCategory,
        deleteCategory,
        saveProduct,
        deleteProduct,
        completeSale,
        refundSale,
        saveOrder,
        placeCustomerOrder,
        cancelCustomerOrder,
        markOrderPaid,
        confirmOrder,
        startOrderPreparation,
        markOrderReady,
        retryRiderAssignment,
        startOrderDelivery,
        updateOrderStatus,
        updateOrderRiderLocation,
        verifyDeliveryOtpAndComplete,
        deleteOrder,
        saveCustomer,
        deleteCustomer,
        saveSupplier,
        deleteSupplier,
        recordSupplierPayment,
        recordPurchase,
        updatePurchasePayment,
        saveIngredient,
        deleteIngredient,
        recordStockMovement,
        saveExpense,
        deleteExpense,
        saveEmployee,
        deleteEmployee,
        markAttendance,
        saveSettings,
        updateUserAccess,
      }}
    >
      {children}
    </BakeryDataContext.Provider>
  );
};

export function useBakeryData(): BakeryDataContextValue {
  const ctx = useContext(BakeryDataContext);
  if (!ctx) throw new Error('useBakeryData must be used inside BakeryDataProvider');
  return ctx;
}
