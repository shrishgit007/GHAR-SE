import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOpsCounters,
  mergeOpsRecords,
  sanitizeInquiryCreatePayload,
  sanitizeOrderMirrorPayload,
  sanitizeRequestMirrorPayload,
  sanitizeShipmentMirrorPayload,
} from './opsStore';
import type { Order, ProductRequest, IndiaRussiaShipment, SupportThread } from '../types';

test('mergeOpsRecords deduplicates by id and keeps fresher record by updatedAt', () => {
  const olderServer: Order = {
    id: 'ord_1',
    orderNumber: 'GS-1001',
    userId: 'u1',
    studentName: 'Aarav',
    studentEmail: 'a@test.ru',
    university: 'RUDN',
    city: 'Moscow',
    accommodationType: 'Hostel',
    accommodationName: 'Block 6',
    isBulkOrder: false,
    sharedFlatmatesCount: 1,
    items: [],
    subtotalRub: 500,
    deliveryFeeRub: 0,
    discountRub: 0,
    couponCode: '',
    totalRub: 500,
    deliveryAddress: {
      university: 'RUDN',
      accommodationType: 'Hostel',
      accommodationName: 'Block 6',
      buildingNumber: '6',
      streetName: 'Miklukho',
      apartmentOrRoom: '101',
      city: 'Moscow',
      country: 'Russia',
      postalCode: '117198',
      contactNumber: '+7999',
      deliveryInstructions: '',
    },
    deliverySlot: 'Evening',
    deliveryDate: '2026-12-15',
    paymentMethod: 'cash_on_delivery',
    paymentStatus: 'pending_cod',
    status: 'order_received',
    updatedAt: '2026-12-10T10:00:00.000Z',
  };

  const newerFirestore: Order = {
    ...olderServer,
    status: 'delivered',
    updatedAt: { toMillis: () => Date.parse('2026-12-11T10:00:00.000Z') },
  };

  const serverOnly: Order = {
    ...olderServer,
    id: 'ord_2',
    orderNumber: 'GS-1002',
    updatedAt: '2026-12-12T08:00:00.000Z',
  };

  const merged = mergeOpsRecords([newerFirestore], [olderServer, serverOnly]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'ord_2');
  assert.equal(merged[1].id, 'ord_1');
  assert.equal(merged[1].status, 'delivered');
});

test('payload sanitizers enforce uid ownership and reject empty inputs', () => {
  assert.equal(sanitizeOrderMirrorPayload({}, 'user_abc'), null);

  const order = sanitizeOrderMirrorPayload(
    {
      id: 'ord_99',
      orderNumber: 'GS-999999',
      userId: 'spoofed_uid',
      studentName: 'Priya',
      totalRub: 1200,
      items: [{ productId: 'p1', name: 'Garam Masala', brand: 'MDH', variantLabel: '100g', quantity: 2, unitPriceRub: 600, lineTotalRub: 1200, imageUrl: '' }],
    },
    'user_abc'
  );
  assert.ok(order);
  assert.equal(order.userId, 'user_abc');
  assert.equal(order.status, 'order_received');

  const ship = sanitizeShipmentMirrorPayload(
    {
      id: 'ship_1',
      trackingCode: 'GS-IND-ABC123',
      senderName: 'Ramesh',
      studentName: 'Priya',
      itemDescription: '2kg snacks and winter coat',
    },
    'user_abc'
  );
  assert.ok(ship);
  assert.equal(ship.userId, 'user_abc');

  const req = sanitizeRequestMirrorPayload(
    { id: 'req_1', productName: 'Gongura Pickle', requiredQuantity: '500g' },
    'user_abc'
  );
  assert.ok(req);
  assert.equal(req.status, 'requested');

  const inq = sanitizeInquiryCreatePayload(
    { id: 'thr_1', topic: 'Customs check', senderRole: 'parent', senderName: 'Meena' },
    { id: 'msg_1', text: 'Can I send homemade laddoo?', authorType: 'parent' },
    'user_abc'
  );
  assert.ok(inq);
  assert.equal(inq.thread.userId, 'user_abc');
  assert.equal(inq.message.senderUid, 'user_abc');
});

test('computeOpsCounters sums revenue and open inquiries accurately', () => {
  const counters = computeOpsCounters({
    orders: [
      { id: 'o1', totalRub: 1500, status: 'order_received' } as Order,
      { id: 'o2', totalRub: 800, status: 'cancelled' } as Order,
      { id: 'o3', totalRub: 2000, status: 'delivered' } as Order,
    ],
    shipments: [
      { id: 's1', status: 'in_transit_russia' } as IndiaRussiaShipment,
      { id: 's2', status: 'delivered' } as IndiaRussiaShipment,
    ],
    requests: [
      { id: 'r1', status: 'requested' } as ProductRequest,
      { id: 'r2', status: 'closed' } as ProductRequest,
    ],
    inquiries: [
      { id: 't1', status: 'open' } as SupportThread,
      { id: 't2', status: 'resolved' } as SupportThread,
    ],
    students: [],
  });

  assert.equal(counters.activeRevenueRub, 3500);
  assert.equal(counters.pendingOrders, 1);
  assert.equal(counters.activeShipments, 1);
  assert.equal(counters.openChatInquiries, 1);
  assert.equal(counters.openProductRequests, 1);
  assert.equal(counters.totalOpenInquiries, 2);
});
