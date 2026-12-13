# Security Specification & Threat Model — GharSe Platform

## 1. Data Invariants
1. **Student Profile Ownership & Role Locking**: A student profile at `/students/{studentUid}` can only be read by `studentUid` (with verified email) or an Admin. On creation, `role` MUST equal `'student'`, `uid` MUST equal `request.auth.uid`, and timestamps MUST equal `request.time`. Students can never escalate `role` or read other students' PII.
2. **Delivery Address Master Gate**: `/students/{studentUid}/addresses/{addressId}` enforces `studentUid == request.auth.uid` AND `exists(/databases/$(database)/documents/students/$(studentUid))` AND `incoming().userId == studentUid`.
3. **Catalog & Settings Integrity**: `/products/{productId}`, `/settings/{settingId}`, and `/coupons/{couponId}` can ONLY be written by a verified Admin (`isAdmin()`). Students cannot list all coupons (`allow list: if isAdmin()`), only `get` a specific coupon by exact code.
4. **Order Integrity & Status Locking**: `/orders/{orderId}` can only be created by a verified student with `incoming().userId == request.auth.uid`, initial `status == 'order_received'`, valid paymentStatus (`'awaiting_gateway_configuration'` or `'pending_cod'`, NEVER `'paid'` on client create!), bounded `items.size() >= 1 && items.size() <= 40`, and `createdAt == request.time`. Once an order reaches `'delivered'` or `'cancelled'`, non-admins cannot modify it. Students can only transition their own order to `'cancelled'` while it is still `'order_received'`.
5. **Product Request Integrity**: `/product_requests/{requestId}` can only be created with `userId == request.auth.uid`, initial `status == 'requested'`, empty `adminNote`, and `createdAt == request.time`. Only admins can change `status` or `adminNote` or list all requests. Students can only list requests where `resource.data.userId == request.auth.uid`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Role Escalation on Registration**: Creating `/students/{uid}` with `role: "admin"`.
2. **Shadow Field Injection on Profile**: Updating `/students/{uid}` with `isVerified: true` or modifying `role`.
3. **Unverified Admin Email Spoof**: Accessing admin routes with `email: "pednekardhiresh@gmail.com"` and `email_verified: false`.
4. **Cross-Student PII Read**: Student A attempting `get` or `list` on `/students/{studentB}`.
5. **Orphaned Address Write**: Creating `/students/{uid}/addresses/{id}` with `userId: "otherUid"`.
6. **Fake Paid Order Injection**: Creating `/orders/{id}` with `paymentStatus: "paid"` or `status: "delivered"`.
7. **Timestamp Spoofing on Order**: Creating `/orders/{id}` with backdated `createdAt`.
8. **Order Status Jump by Student**: Student updating `/orders/{id}` `status` to `"delivered"`.
9. **Terminal State Tampering**: Updating an order whose `status` is already `"delivered"` as a non-admin.
10. **Catalog Price Tampering**: Student updating `/products/{id}` `basePriceRub` to `1`.
11. **Coupon Enumeration**: Non-admin attempting `list` on `/coupons`.
12. **ID Poisoning**: Creating `/orders/invalid$id..with..dots` or 1.5KB ID string.
