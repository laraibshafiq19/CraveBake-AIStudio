/**
 * Phase 0 Dirty Dozen Security Test Suite Specification for CRAVEBAKE Firestore Rules.
 * Designed for verification against @firebase/rules-unit-testing when Firestore Emulator is running.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Product Read',
    collection: 'products/prod_1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Write',
    collection: 'products/prod_unverified',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { name: 'Cake', sku: 'CK-1', category: 'Cakes', sellingPrice: 1200, costPrice: 600 },
  },
  {
    id: 3,
    name: 'Self-Assigned Admin Role on Registration',
    collection: 'users/staff_uid_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'staff_uid_1', email: 'staff@cravebake.pk', displayName: 'Rogue', role: 'admin', permissions: ['all'], active: true },
  },
  {
    id: 4,
    name: 'Privilege Escalation via Profile Update',
    collection: 'users/staff_uid_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { role: 'admin' },
  },
  {
    id: 5,
    name: 'Shadow Update Ghost Field Injection',
    collection: 'products/prod_ghost',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { name: 'Tart', sku: 'TRT-1', category: 'Pastries', sellingPrice: 450, costPrice: 200, stockQuantity: 10, lowStockThreshold: 2, active: true, ghostField: true },
  },
  {
    id: 6,
    name: 'Document ID Poisoning',
    collection: 'products/invalid$id..slash',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Client Timestamp Forgery',
    collection: 'expenses/exp_forged',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { category: 'Rent', title: 'Shop Rent', amount: 85000, expenseDate: '2026-11-01', createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 8,
    name: 'Immutable Owner Tampering',
    collection: 'customers/cust_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'attacker_uid' },
  },
  {
    id: 9,
    name: 'Terminal Order State Mutation by Non-Admin',
    collection: 'orders/ord_delivered',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'New' },
  },
  {
    id: 10,
    name: 'Unbounded Member Array Injection',
    collection: 'categories/cat_overflow',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { name: 'Overflow', displayOrder: 1, active: true, memberUids: Array.from({ length: 25 }, (_, i) => `u_${i}`) },
  },
  {
    id: 11,
    name: 'Negative Selling Price Injection',
    collection: 'products/prod_neg',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { name: 'Cookie', sku: 'CK-9', category: 'Cookies', sellingPrice: -100, costPrice: 50, stockQuantity: 10, lowStockThreshold: 2, active: true },
  },
  {
    id: 12,
    name: 'Unauthorized Customer List Scraping',
    collection: 'customers',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
];
