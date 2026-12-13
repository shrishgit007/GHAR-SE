/**
 * Security Rules Specification Verification Suite (Dirty Dozen Payloads)
 * Documents expected PERMISSION_DENIED assertions against firestore.rules.
 */

export interface SecurityTestCase {
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'ALLOW' | 'PERMISSION_DENIED';
}

export const dirtyDozenTests: SecurityTestCase[] = [
  {
    name: '1. Role escalation on student signup',
    collectionPath: 'students/studentA',
    operation: 'create',
    auth: { uid: 'studentA', email: 'a@uni.ru', email_verified: true },
    payload: { uid: 'studentA', role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Shadow field injection on student update',
    collectionPath: 'students/studentA',
    operation: 'update',
    auth: { uid: 'studentA', email: 'a@uni.ru', email_verified: true },
    payload: { isVerified: true, fullName: 'Updated' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Unverified admin email spoof',
    collectionPath: 'products/turmeric_100g',
    operation: 'create',
    auth: { uid: 'attacker', email: 'pednekardhiresh@gmail.com', email_verified: false },
    payload: { id: 'turmeric_100g', basePriceRub: 1 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Cross-student PII list query',
    collectionPath: 'students',
    operation: 'list',
    auth: { uid: 'studentA', email: 'a@uni.ru', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Orphaned address write with mismatched userId',
    collectionPath: 'students/studentA/addresses/addr1',
    operation: 'create',
    auth: { uid: 'studentA', email: 'a@uni.ru', email_verified: true },
    payload: { id: 'addr1', userId: 'studentB' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Fake paid order injection on create',
    collectionPath: 'orders/ord_fake_paid',
    operation: 'create',
    auth: { uid: 'studentA', email: 'a@uni.ru', email_verified: true },
    payload: { id: 'ord_fake_paid', userId: 'studentA', paymentStatus: 'paid', status: 'delivered' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Timestamp spoofing on order create',
    collectionPath: 'orders/ord_backdate',
    operation: 'create',
    auth: { uid: 'studentA', email: 'a@uni.ru', email_verified: true },
    payload: { id: 'ord_backdate', userId: 'studentA', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Student attempting to mark own order delivered',
    collectionPath: 'orders/ord_1',
    operation: 'update',
    auth: { uid: 'studentA', email: 'a@uni.ru', email_verified: true },
    payload: { status: 'delivered' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Student attempting to modify delivered terminal order',
    collectionPath: 'orders/ord_delivered',
    operation: 'update',
    auth: { uid: 'studentA', email: 'a@uni.ru', email_verified: true },
    payload: { status: 'cancelled' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Student attempting to tamper product price',
    collectionPath: 'products/prod_1',
    operation: 'update',
    auth: { uid: 'studentA', email: 'a@uni.ru', email_verified: true },
    payload: { basePriceRub: 1 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Non-admin coupon enumeration',
    collectionPath: 'coupons',
    operation: 'list',
    auth: { uid: 'studentA', email: 'a@uni.ru', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Path variable ID poisoning',
    collectionPath: 'orders/bad..id$poison',
    operation: 'create',
    auth: { uid: 'studentA', email: 'a@uni.ru', email_verified: true },
    payload: { id: 'bad..id$poison', userId: 'studentA' },
    expected: 'PERMISSION_DENIED',
  },
];
