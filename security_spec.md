# CRAVEBAKE Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Verified Identity**: No unauthenticated or unverified (`email_verified == false`) user can read or write any Firestore document.
2. **No Self-Privilege Escalation**: A non-admin user creating or updating `/users/{userId}` can never set `role: 'admin'`, modify `permissions`, or write to `/admins/{uid}`.
3. **Zero Ghost Fields**: Every collection enforces strict `hasAll(...)` and `hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.
4. **Path Variable & String Bounds**: Every document ID matches `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and every string/array field has strict upper size bounds.
5. **Server Timestamp Integrity**: `createdAt` and `updatedAt` must equal `request.time` on creation, `createdAt` and `ownerId` are immutable on updates, and `updatedAt` must equal `request.time` on updates.
6. **PII Isolation**: User profiles (`/users/{userId}`), customers (`/customers/{customerId}`), and employees (`/employees/{employeeId}`) never allow blanket `isSignedIn()` reads.
7. **Terminal State Locking**: Orders in `Delivered` or `Cancelled` state and refunded sales cannot be mutated by non-admin staff.
8. **Query Cost & Scope Enforcement**: Every `allow list` rule evaluates `resource.data` directly (`ownerId`, `memberUids`, or token-level `isBootstrappedAdmin()`) without any `get()` or `exists()` calls.

## 2. The "Dirty Dozen" Attack Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Product Read**: Anonymous/null auth attempts `get(/products/prod_1)`.
2. **Unverified Email Write**: Signed-in user with `email_verified: false` attempts to create a product.
3. **Self-Assigned Admin Role**: Staff user creates `/users/{uid}` with `role: "admin"`.
4. **Privilege Escalation Update**: Staff user updates their own `/users/{uid}` changing `role` from `"staff"` to `"admin"`.
5. **Ghost Field Injection (Shadow Update)**: Authenticated user adds `isBypassed: true` to a `products` payload.
6. **Document ID Poisoning**: User attempts to write `/products/bad$id..//123` or a 200-char ID.
7. **Client Timestamp Forgery**: User submits `createdAt: new Date('2020-01-01')` instead of `serverTimestamp()`.
8. **Immutable Owner Tampering**: Staff updates a `customers` doc and changes `ownerId` to another UID.
9. **Terminal Order Mutation**: Non-admin staff tries to change a `Delivered` order back to `New`.
10. **Unbounded Array / Denial-of-Wallet**: User submits `memberUids` with 25 elements (`> 20`) or `items` with 100 elements.
11. **Negative Price / Stock Injection**: User creates a product with `sellingPrice: -500` or `stockQuantity: -10`.
12. **Blanket List Scraping**: Outside verified user (not owner, not in `memberUids`, not bootstrapped admin) runs `list(/customers)` or `list(/employees)`.
