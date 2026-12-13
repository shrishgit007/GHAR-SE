import type {
  IndiaRussiaShipment,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ProductRequest,
  ProductRequestStatus,
  ShipmentItemCategory,
  ShipmentPaymentStatus,
  ShipmentServiceType,
  ShipmentStatus,
  StudentProfile,
  SupportMessage,
  SupportThread,
} from '../types';

export interface OpsStoreData {
  orders: Order[];
  shipments: IndiaRussiaShipment[];
  requests: ProductRequest[];
  inquiries: SupportThread[];
  messagesByThread: Record<string, SupportMessage[]>;
}

export function createEmptyOpsStore(): OpsStoreData {
  return {
    orders: [],
    shipments: [],
    requests: [],
    inquiries: [],
    messagesByThread: {},
  };
}

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function cleanNum(val: unknown, min = 0, max = 10_000_000): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export const VALID_ORDER_STATUSES: readonly OrderStatus[] = [
  'order_received',
  'order_confirmed',
  'preparing_order',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

export const VALID_PAYMENT_STATUSES: readonly PaymentStatus[] = [
  'awaiting_gateway_configuration',
  'pending_cod',
  'paid',
  'cancelled',
];

export const VALID_PAYMENT_METHODS: readonly PaymentMethod[] = [
  'cash_on_delivery',
  'yookassa_card_sbp',
  'sberpay_tinkoff',
];

export const VALID_SHIPMENT_SERVICE_TYPES: readonly ShipmentServiceType[] = [
  'family_parcel_dropoff',
  'assisted_purchase_link',
  'clothes_online_order',
];

export const VALID_SHIPMENT_CATEGORIES: readonly ShipmentItemCategory[] = [
  'masalas',
  'utensils',
  'medicine_toiletries',
  'clothes',
  'mixed_care_package',
];

export const VALID_SHIPMENT_STATUSES: readonly ShipmentStatus[] = [
  'awaiting_indian_hub',
  'received_at_india_hub',
  'university_bulk_consolidated',
  'in_transit_russia',
  'out_for_hostel_delivery',
  'delivered',
  'cancelled',
];

export const VALID_SHIPMENT_PAYMENT_STATUSES: readonly ShipmentPaymentStatus[] = [
  'quote_pending',
  'awaiting_payment',
  'cod_on_hostel_delivery',
  'paid',
  'cancelled',
];

export const VALID_REQUEST_STATUSES: readonly ProductRequestStatus[] = [
  'requested',
  'sourcing',
  'available_notified',
  'closed',
];

export function sanitizeOrderMirrorPayload(raw: unknown, uid: string): Order | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const id = cleanStr(r.id, 80);
  const orderNumber = cleanStr(r.orderNumber, 40);
  const studentName = cleanStr(r.studentName, 120);
  if (!id || !orderNumber || !studentName) return null;

  const rawItems = Array.isArray(r.items) ? r.items : [];
  if (rawItems.length === 0) return null;

  const items = rawItems.slice(0, 40).map((item) => {
    const it = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
    return {
      productId: cleanStr(it.productId, 80),
      name: cleanStr(it.name, 140),
      brand: cleanStr(it.brand, 80),
      variantLabel: cleanStr(it.variantLabel, 80),
      quantity: cleanNum(it.quantity, 1, 100),
      unitPriceRub: cleanNum(it.unitPriceRub, 0, 1_000_000),
      lineTotalRub: cleanNum(it.lineTotalRub, 0, 10_000_000),
      imageUrl: cleanStr(it.imageUrl, 500),
    };
  });

  const addrRaw =
    r.deliveryAddress && typeof r.deliveryAddress === 'object'
      ? (r.deliveryAddress as Record<string, unknown>)
      : {};

  const status = VALID_ORDER_STATUSES.includes(r.status as OrderStatus)
    ? (r.status as OrderStatus)
    : 'order_received';
  const paymentMethod = VALID_PAYMENT_METHODS.includes(r.paymentMethod as PaymentMethod)
    ? (r.paymentMethod as PaymentMethod)
    : 'cash_on_delivery';
  const paymentStatus = VALID_PAYMENT_STATUSES.includes(r.paymentStatus as PaymentStatus)
    ? (r.paymentStatus as PaymentStatus)
    : 'pending_cod';

  const nowIso = new Date().toISOString();
  return {
    id,
    orderNumber,
    userId: uid,
    studentName,
    studentEmail: cleanStr(r.studentEmail, 160),
    university: cleanStr(r.university, 160),
    city: cleanStr(r.city, 80),
    accommodationType: cleanStr(r.accommodationType, 80),
    accommodationName: cleanStr(r.accommodationName, 120),
    isBulkOrder: Boolean(r.isBulkOrder),
    sharedFlatmatesCount: cleanNum(r.sharedFlatmatesCount, 1, 50),
    items,
    subtotalRub: cleanNum(r.subtotalRub, 0),
    deliveryFeeRub: cleanNum(r.deliveryFeeRub, 0),
    discountRub: cleanNum(r.discountRub, 0),
    couponCode: cleanStr(r.couponCode, 40),
    totalRub: cleanNum(r.totalRub, 0),
    deliveryAddress: {
      university: cleanStr(addrRaw.university, 160),
      accommodationType: cleanStr(addrRaw.accommodationType, 80),
      accommodationName: cleanStr(addrRaw.accommodationName, 120),
      buildingNumber: cleanStr(addrRaw.buildingNumber, 40),
      streetName: cleanStr(addrRaw.streetName, 160),
      apartmentOrRoom: cleanStr(addrRaw.apartmentOrRoom, 60),
      city: cleanStr(addrRaw.city, 80),
      country: cleanStr(addrRaw.country, 80),
      postalCode: cleanStr(addrRaw.postalCode, 30),
      contactNumber: cleanStr(addrRaw.contactNumber, 40),
      deliveryInstructions: cleanStr(addrRaw.deliveryInstructions, 300),
    },
    deliverySlot: cleanStr(r.deliverySlot, 100),
    deliveryDate: cleanStr(r.deliveryDate, 30),
    paymentMethod,
    paymentStatus,
    status,
    createdAt: cleanStr(r.createdAtIso, 40) || nowIso,
    updatedAt: nowIso,
  };
}

export function sanitizeShipmentMirrorPayload(
  raw: unknown,
  uid: string
): IndiaRussiaShipment | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const id = cleanStr(r.id, 80);
  const trackingCode = cleanStr(r.trackingCode, 40);
  const senderName = cleanStr(r.senderName, 120);
  const studentName = cleanStr(r.studentName, 120);
  const itemDescription = cleanStr(r.itemDescription, 600);
  if (!id || !trackingCode || !senderName || !studentName || !itemDescription) {
    return null;
  }

  const serviceType = VALID_SHIPMENT_SERVICE_TYPES.includes(
    r.serviceType as ShipmentServiceType
  )
    ? (r.serviceType as ShipmentServiceType)
    : 'family_parcel_dropoff';
  const itemCategory = VALID_SHIPMENT_CATEGORIES.includes(
    r.itemCategory as ShipmentItemCategory
  )
    ? (r.itemCategory as ShipmentItemCategory)
    : 'mixed_care_package';
  const status = VALID_SHIPMENT_STATUSES.includes(r.status as ShipmentStatus)
    ? (r.status as ShipmentStatus)
    : 'awaiting_indian_hub';
  const paymentStatus = VALID_SHIPMENT_PAYMENT_STATUSES.includes(
    r.paymentStatus as ShipmentPaymentStatus
  )
    ? (r.paymentStatus as ShipmentPaymentStatus)
    : 'quote_pending';

  const nowIso = new Date().toISOString();
  return {
    id,
    trackingCode,
    userId: uid,
    submittedByRole: r.submittedByRole === 'student' ? 'student' : 'parent',
    serviceType,
    itemCategory,
    senderName,
    senderPhone: cleanStr(r.senderPhone, 40),
    senderIndiaCity: cleanStr(r.senderIndiaCity, 80) || 'India',
    indiaCourierTracking: cleanStr(r.indiaCourierTracking, 120),
    indiaHubCode: cleanStr(r.indiaHubCode, 24) || 'BOM-01',
    studentName,
    studentPhone: cleanStr(r.studentPhone, 40),
    university: cleanStr(r.university, 160),
    russiaCity: cleanStr(r.russiaCity, 80),
    hostelAddress: cleanStr(r.hostelAddress, 400),
    itemDescription,
    shoppingLinks: cleanStr(r.shoppingLinks, 600),
    estimatedWeightKg: cleanNum(r.estimatedWeightKg, 0.5, 500),
    actualWeightKg: cleanNum(r.actualWeightKg, 0, 500),
    shippingFeeRub: cleanNum(r.shippingFeeRub, 0, 10_000_000),
    bulkBatchCode: cleanStr(r.bulkBatchCode, 48),
    paymentStatus,
    status,
    adminNote: cleanStr(r.adminNote, 300),
    createdAt: cleanStr(r.createdAtIso, 40) || nowIso,
    updatedAt: nowIso,
  };
}

export function sanitizeRequestMirrorPayload(
  raw: unknown,
  uid: string
): ProductRequest | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const id = cleanStr(r.id, 80);
  const productName = cleanStr(r.productName, 160);
  if (!id || !productName) return null;

  const status = VALID_REQUEST_STATUSES.includes(r.status as ProductRequestStatus)
    ? (r.status as ProductRequestStatus)
    : 'requested';
  const nowIso = new Date().toISOString();

  return {
    id,
    userId: uid,
    studentName: cleanStr(r.studentName, 120) || 'Student',
    studentEmail: cleanStr(r.studentEmail, 160),
    productName,
    brandPreference: cleanStr(r.brandPreference, 100) || 'Any trusted Indian brand',
    requiredQuantity: cleanStr(r.requiredQuantity, 60),
    packetCount: cleanNum(r.packetCount, 1, 500),
    expectedBudgetRub: cleanNum(r.expectedBudgetRub, 0, 1_000_000),
    institution: cleanStr(r.institution, 160),
    deliveryAddress: cleanStr(r.deliveryAddress, 400),
    additionalInstructions: cleanStr(r.additionalInstructions, 500),
    referenceImageUrl: cleanStr(r.referenceImageUrl, 500),
    notifyWhenAvailable: Boolean(r.notifyWhenAvailable),
    status,
    adminNote: cleanStr(r.adminNote, 300),
    createdAt: cleanStr(r.createdAtIso, 40) || nowIso,
    updatedAt: nowIso,
  };
}

export function sanitizeInquiryCreatePayload(
  rawThread: unknown,
  rawMessage: unknown,
  uid: string
): { thread: SupportThread; message: SupportMessage } | null {
  if (!rawThread || typeof rawThread !== 'object' || Array.isArray(rawThread)) return null;
  if (!rawMessage || typeof rawMessage !== 'object' || Array.isArray(rawMessage)) return null;

  const t = rawThread as Record<string, unknown>;
  const m = rawMessage as Record<string, unknown>;
  const threadId = cleanStr(t.id, 80);
  const msgId = cleanStr(m.id, 80);
  const text = cleanStr(m.text, 1500);
  if (!threadId || !msgId || !text) return null;

  const senderRole = t.senderRole === 'parent' ? 'parent' : 'student';
  const senderName = cleanStr(t.senderName, 120) || 'Customer';
  const nowIso = new Date().toISOString();

  return {
    thread: {
      id: threadId,
      userId: uid,
      senderRole,
      senderName,
      senderContact: cleanStr(t.senderContact, 160),
      university: cleanStr(t.university, 160) || 'General Inquiry',
      topic: cleanStr(t.topic, 120) || 'Support Inquiry',
      status: t.status === 'resolved' ? 'resolved' : 'open',
      lastMessage: text.slice(0, 500),
      createdAt: cleanStr(t.createdAtIso, 40) || nowIso,
      updatedAt: nowIso,
    },
    message: {
      id: msgId,
      threadId,
      senderUid: uid,
      senderName: cleanStr(m.senderName, 120) || senderName,
      authorType: m.authorType === 'parent' ? 'parent' : 'student',
      text,
      createdAt: cleanStr(m.createdAtIso, 40) || nowIso,
    },
  };
}

export function sanitizeMessageReplyPayload(
  raw: unknown,
  threadId: string,
  senderUid: string,
  forcedAuthorType?: 'admin' | 'student' | 'parent'
): SupportMessage | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const m = raw as Record<string, unknown>;
  const text = cleanStr(m.text, 1500);
  if (!text) return null;
  const id = cleanStr(m.id, 80) || `msg_${Date.now()}`;
  const authorType =
    forcedAuthorType ||
    (m.authorType === 'parent' ? 'parent' : m.authorType === 'admin' ? 'admin' : 'student');
  const nowIso = new Date().toISOString();

  return {
    id,
    threadId,
    senderUid,
    senderName: cleanStr(m.senderName, 120) || (authorType === 'admin' ? 'Dhiresh Coordinator' : 'Customer'),
    authorType,
    text,
    createdAt: cleanStr(m.createdAtIso, 40) || nowIso,
  };
}

export function extractTimestampMs(record: { updatedAt?: unknown; createdAt?: unknown }): number {
  const candidates = [record.updatedAt, record.createdAt];
  for (const val of candidates) {
    if (!val) continue;
    if (typeof val === 'object' && val !== null && 'toMillis' in val) {
      const fn = (val as { toMillis?: unknown }).toMillis;
      if (typeof fn === 'function') {
        const ms = fn.call(val);
        if (typeof ms === 'number' && Number.isFinite(ms)) return ms;
      }
    }
    if (typeof val === 'string') {
      const parsed = Date.parse(val);
      if (Number.isFinite(parsed)) return parsed;
    }
    if (typeof val === 'number' && Number.isFinite(val)) {
      return val;
    }
  }
  return 0;
}

export function mergeOpsRecords<T extends { id: string; updatedAt?: unknown; createdAt?: unknown }>(
  firestoreRecords: T[],
  serverRecords: T[]
): T[] {
  const byId = new Map<string, T>();

  for (const item of serverRecords) {
    if (item && item.id) {
      byId.set(item.id, item);
    }
  }

  for (const fsItem of firestoreRecords) {
    if (!fsItem || !fsItem.id) continue;
    const existing = byId.get(fsItem.id);
    if (!existing) {
      byId.set(fsItem.id, fsItem);
      continue;
    }
    const fsMs = extractTimestampMs(fsItem);
    const srvMs = extractTimestampMs(existing);
    if (fsMs >= srvMs) {
      byId.set(fsItem.id, fsItem);
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => extractTimestampMs(b) - extractTimestampMs(a)
  );
}

export interface OpsSummaryCounters {
  activeRevenueRub: number;
  totalOrders: number;
  pendingOrders: number;
  totalShipments: number;
  activeShipments: number;
  openChatInquiries: number;
  openProductRequests: number;
  totalOpenInquiries: number;
  studentsCount: number;
}

export function computeOpsCounters(input: {
  orders: Order[];
  shipments: IndiaRussiaShipment[];
  requests: ProductRequest[];
  inquiries: SupportThread[];
  students: StudentProfile[];
}): OpsSummaryCounters {
  const activeRevenueRub = input.orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + (Number(o.totalRub) || 0), 0);

  const pendingOrders = input.orders.filter(
    (o) => o.status !== 'delivered' && o.status !== 'cancelled'
  ).length;

  const activeShipments = input.shipments.filter(
    (s) => s.status !== 'delivered' && s.status !== 'cancelled'
  ).length;

  const openChatInquiries = input.inquiries.filter((t) => t.status === 'open').length;
  const openProductRequests = input.requests.filter((r) => r.status !== 'closed').length;

  return {
    activeRevenueRub,
    totalOrders: input.orders.length,
    pendingOrders,
    totalShipments: input.shipments.length,
    activeShipments,
    openChatInquiries,
    openProductRequests,
    totalOpenInquiries: openChatInquiries + openProductRequests,
    studentsCount: input.students.length,
  };
}
