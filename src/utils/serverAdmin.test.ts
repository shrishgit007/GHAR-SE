import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

process.env.GHARSE_NO_AUTO_START = '1';

const { createApiApp } = await import('../../server.ts');

async function startTempServer(
  env: Record<string, string | undefined> = {},
  verifyFirebaseIdToken?: (
    idToken: string
  ) => Promise<{ email: string; emailVerified: boolean } | null>
) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gharse-admin-test-'));
  const app = createApiApp({ rootDir: tmpDir, env, verifyFirebaseIdToken });
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  const cleanup = () => {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  };
  return { baseUrl, cleanup };
}

test('Two-admin setup, dual login, and equal website editing capability', async () => {
  const { baseUrl, cleanup } = await startTempServer({});
  try {
    // 1. Initial status has 0 admins configured
    const statusRes = await fetch(`${baseUrl}/api/admin/auth-status`);
    assert.equal(statusRes.status, 200);
    const statusJson = (await statusRes.json()) as {
      passwordConfigured: boolean;
      configuredCount: number;
    };
    assert.equal(statusJson.passwordConfigured, false);
    assert.equal(statusJson.configuredCount, 0);

    // 2. Unauthenticated site-content update is rejected
    const unauthPut = await fetch(`${baseUrl}/api/site-content`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: {
          heroHeadlineEn: 'Unauthorized Edit',
          heroHeadlineRu: 'Неавторизованно',
        },
      }),
    });
    assert.equal(unauthPut.status, 401);

    // 3. Setup Admin 1 & Admin 2 accounts on first run
    const setupRes = await fetch(`${baseUrl}/api/admin/setup-accounts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        admin1Username: 'owner@gharse.ru',
        admin1Password: 'OwnerPass123!',
        admin2Username: 'partner@gharse.ru',
        admin2Password: 'PartnerPass456!',
      }),
    });
    assert.equal(setupRes.status, 201);
    const setupData = (await setupRes.json()) as {
      token: string;
      admin: { slot: string; username: string };
      accounts: Array<{ slot: string; username: string; configured: boolean }>;
    };
    assert.ok(setupData.token);
    assert.equal(setupData.admin.slot, 'admin1');
    assert.equal(setupData.admin.username, 'owner@gharse.ru');
    assert.equal(setupData.accounts.length, 2);

    // 4. Admin 1 edits website copy
    const edit1Res = await fetch(`${baseUrl}/api/site-content`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupData.token}`,
      },
      body: JSON.stringify({
        content: {
          heroHeadlineEn: 'Updated by Admin 1',
          heroHeadlineRu: 'Обновлено админом 1',
          announcementEnabled: true,
        },
      }),
    });
    assert.equal(edit1Res.status, 200);

    // 5. Admin 2 signs in with their own credentials
    const login2Res = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'partner@gharse.ru',
        password: 'PartnerPass456!',
      }),
    });
    assert.equal(login2Res.status, 200);
    const login2Data = (await login2Res.json()) as {
      token: string;
      admin: { slot: string; username: string };
    };
    assert.ok(login2Data.token);
    assert.equal(login2Data.admin.slot, 'admin2');

    // 6. Admin 2 edits website copy and sees it reflected publicly
    const edit2Res = await fetch(`${baseUrl}/api/site-content`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${login2Data.token}`,
      },
      body: JSON.stringify({
        content: {
          heroHeadlineEn: 'Updated by Admin 2',
          heroHeadlineRu: 'Обновлено админом 2',
          announcementEnabled: true,
        },
      }),
    });
    assert.equal(edit2Res.status, 200);

    const publicRes = await fetch(`${baseUrl}/api/site-content`);
    const publicJson = (await publicRes.json()) as {
      content: { heroHeadlineEn: string; updatedAtIso?: string };
    };
    assert.equal(publicJson.content.heroHeadlineEn, 'Updated by Admin 2');
    assert.ok(publicJson.content.updatedAtIso);

    // 7. Admin 2 can view and update Admin 1 password
    const update1Res = await fetch(`${baseUrl}/api/admin/accounts`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${login2Data.token}`,
      },
      body: JSON.stringify({
        slot: 'admin1',
        username: 'owner2@gharse.ru',
        password: 'NewOwnerPass789!',
      }),
    });
    assert.equal(update1Res.status, 200);

    const loginNew1Res = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'owner2@gharse.ru',
        password: 'NewOwnerPass789!',
      }),
    });
    assert.equal(loginNew1Res.status, 200);
  } finally {
    cleanup();
  }
});

test('Environment-configured single ADMIN_PASSWORD plus UI-added Admin 2 both edit site', async () => {
  const { baseUrl, cleanup } = await startTempServer({
    ADMIN_PASSWORD: 'EnvLegacySecret1!',
  });
  try {
    const statusRes = await fetch(`${baseUrl}/api/admin/auth-status`);
    const statusJson = (await statusRes.json()) as {
      configuredCount: number;
      admin1Configured: boolean;
      admin2Configured: boolean;
      admin1IsDefaultUsername: boolean;
      admin1FromEnv: boolean;
    };
    assert.equal(statusJson.configuredCount, 1);
    assert.equal(statusJson.admin1Configured, true);
    assert.equal(statusJson.admin2Configured, false);
    assert.equal(statusJson.admin1IsDefaultUsername, true);
    assert.equal(statusJson.admin1FromEnv, true);

    // Sign in as Admin 1 via default username 'admin1' + ADMIN_PASSWORD
    const login1Res = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin1', password: 'EnvLegacySecret1!' }),
    });
    assert.equal(login1Res.status, 200);
    const login1Data = (await login1Res.json()) as { token: string };

    // Admin 1 activates Admin 2 via PUT /api/admin/accounts
    const create2Res = await fetch(`${baseUrl}/api/admin/accounts`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${login1Data.token}`,
      },
      body: JSON.stringify({
        slot: 'admin2',
        username: 'co_admin',
        password: 'CoAdminSecret2!',
      }),
    });
    assert.equal(create2Res.status, 200);

    // Admin 2 signs in and edits site content
    const login2Res = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'co_admin', password: 'CoAdminSecret2!' }),
    });
    assert.equal(login2Res.status, 200);
    const login2Data = (await login2Res.json()) as {
      token: string;
      admin: { slot: string };
    };
    assert.equal(login2Data.admin.slot, 'admin2');

    const editRes = await fetch(`${baseUrl}/api/site-content`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${login2Data.token}`,
      },
      body: JSON.stringify({
        content: {
          heroHeadlineEn: 'Co-Admin Edited Headline',
          heroHeadlineRu: 'Отредактировано вторым админом',
        },
      }),
    });
    assert.equal(editRes.status, 200);
  } finally {
    cleanup();
  }
});

test('Owner Google Sign-In unlocks admin and allows changing env Admin 1 and Admin 2 usernames/passwords', async () => {
  const { baseUrl, cleanup } = await startTempServer(
    { ADMIN_PASSWORD: 'OldSecretValue1!' },
    async (idToken) => {
      if (idToken === 'valid-owner-token') {
        return { email: 'shrishnaik007@gmail.com', emailVerified: true };
      }
      if (idToken === 'stranger-token') {
        return { email: 'stranger@example.com', emailVerified: true };
      }
      return null;
    }
  );
  try {
    // Non-owner Google account is rejected
    const rejectRes = await fetch(`${baseUrl}/api/admin/owner-google-auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: 'stranger-token' }),
    });
    assert.equal(rejectRes.status, 403);

    // Owner Google account is accepted
    const ownerRes = await fetch(`${baseUrl}/api/admin/owner-google-auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: 'valid-owner-token' }),
    });
    assert.equal(ownerRes.status, 200);
    const ownerData = (await ownerRes.json()) as { token: string };
    assert.ok(ownerData.token);

    // Override env-backed Admin 1 username and password directly
    const update1Res = await fetch(`${baseUrl}/api/admin/accounts`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerData.token}`,
      },
      body: JSON.stringify({
        slot: 'admin1',
        username: 'shrish_admin',
        password: 'NewShrishPass123!',
      }),
    });
    assert.equal(update1Res.status, 200);
    const update1Json = (await update1Res.json()) as {
      refreshedToken?: string;
      accounts: Array<{ slot: string; username: string; source: string }>;
    };
    assert.ok(update1Json.refreshedToken);
    assert.equal(update1Json.accounts[0].username, 'shrish_admin');
    assert.equal(update1Json.accounts[0].source, 'store');

    // Old env password should no longer work, new username & password should work
    const oldLoginRes = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin1', password: 'OldSecretValue1!' }),
    });
    assert.equal(oldLoginRes.status, 401);

    const newLogin1Res = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'shrish_admin', password: 'NewShrishPass123!' }),
    });
    assert.equal(newLogin1Res.status, 200);
  } finally {
    cleanup();
  }
});

test('Admin-only ops isolation and Admin 1 / Admin 2 order, shipment, and inquiry management', async () => {
  const { baseUrl, cleanup } = await startTempServer(
    {},
    async (idToken) => {
      if (idToken === 'student-verified-token') {
        return {
          uid: 'stu_uid_101',
          email: 'aarav@student.ru',
          emailVerified: true,
        };
      }
      if (idToken === 'unverified-token') {
        return {
          uid: 'stu_uid_bad',
          email: 'unverified@student.ru',
          emailVerified: false,
        };
      }
      return null;
    }
  );
  try {
    // 1. Unauthenticated / customer access to /api/admin/ops/summary must be rejected (401)
    const unauthOps = await fetch(`${baseUrl}/api/admin/ops/summary`);
    assert.equal(unauthOps.status, 401);

    const customerBearerOps = await fetch(`${baseUrl}/api/admin/ops/summary`, {
      headers: { Authorization: 'Bearer student-verified-token' },
    });
    assert.equal(customerBearerOps.status, 401);

    // 2. Unverified customer write to /api/ops/orders must be rejected (401)
    const unverifiedPost = await fetch(`${baseUrl}/api/ops/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer unverified-token',
      },
      body: JSON.stringify({ order: { id: 'ord_bad' } }),
    });
    assert.equal(unverifiedPost.status, 401);

    // 3. Verified student places order, books shipment, creates product request, and opens inquiry
    const orderRes = await fetch(`${baseUrl}/api/ops/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer student-verified-token',
      },
      body: JSON.stringify({
        order: {
          id: 'ord_100',
          orderNumber: 'GS-777888',
          studentName: 'Aarav Sharma',
          studentEmail: 'aarav@student.ru',
          university: 'RUDN University',
          city: 'Moscow',
          totalRub: 1850,
          items: [
            {
              productId: 'p1',
              name: 'MDH Garam Masala',
              brand: 'MDH',
              variantLabel: '250 g',
              quantity: 2,
              unitPriceRub: 925,
              lineTotalRub: 1850,
              imageUrl: '',
            },
          ],
        },
      }),
    });
    assert.equal(orderRes.status, 201);

    const shipRes = await fetch(`${baseUrl}/api/ops/shipments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer student-verified-token',
      },
      body: JSON.stringify({
        shipment: {
          id: 'ship_100',
          trackingCode: 'GS-IND-TEST01',
          submittedByRole: 'parent',
          serviceType: 'family_parcel_dropoff',
          itemCategory: 'clothes',
          senderName: 'Rajesh Sharma',
          senderPhone: '+91 9820144550',
          studentName: 'Aarav Sharma',
          studentPhone: '+7 9991234567',
          university: 'RUDN University',
          russiaCity: 'Moscow',
          hostelAddress: 'Hostel 6 Room 412',
          itemDescription: '2 winter jackets and homemade masala',
          estimatedWeightKg: 4,
          shippingFeeRub: 2600,
        },
      }),
    });
    assert.equal(shipRes.status, 201);

    const reqRes = await fetch(`${baseUrl}/api/ops/requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer student-verified-token',
      },
      body: JSON.stringify({
        request: {
          id: 'req_100',
          studentName: 'Aarav Sharma',
          studentEmail: 'aarav@student.ru',
          productName: 'Gongura Pickle',
          requiredQuantity: '500 g',
          packetCount: 2,
          expectedBudgetRub: 750,
          institution: 'RUDN University',
        },
      }),
    });
    assert.equal(reqRes.status, 201);

    const inqRes = await fetch(`${baseUrl}/api/ops/inquiries`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer student-verified-token',
      },
      body: JSON.stringify({
        thread: {
          id: 'thr_100',
          senderRole: 'parent',
          senderName: 'Rajesh Sharma',
          senderContact: '+91 9820144550',
          university: 'RUDN University',
          topic: 'Customs query',
        },
        message: {
          id: 'msg_100',
          senderName: 'Rajesh Sharma',
          authorType: 'parent',
          text: 'Can we pack ghee inside the parcel?',
        },
      }),
    });
    assert.equal(inqRes.status, 201);

    // 4. Configure 2 admins and sign in as Admin 2
    const setupRes = await fetch(`${baseUrl}/api/admin/setup-accounts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        admin1Username: 'admin_one',
        admin1Password: 'StrongPass1!',
        admin2Username: 'admin_two',
        admin2Password: 'StrongPass2!',
      }),
    });
    assert.equal(setupRes.status, 201);

    const login2Res = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin_two', password: 'StrongPass2!' }),
    });
    assert.equal(login2Res.status, 200);
    const { token: admin2Token } = (await login2Res.json()) as { token: string };

    // 5. Admin 2 retrieves full summary and updates order, shipment, request, and inquiry
    const summaryRes = await fetch(`${baseUrl}/api/admin/ops/summary`, {
      headers: { Authorization: `Bearer ${admin2Token}` },
    });
    assert.equal(summaryRes.status, 200);
    const summary = (await summaryRes.json()) as {
      orders: Array<{ id: string }>;
      shipments: Array<{ id: string }>;
      requests: Array<{ id: string }>;
      inquiries: Array<{ id: string }>;
    };
    assert.equal(summary.orders.length, 1);
    assert.equal(summary.shipments.length, 1);
    assert.equal(summary.requests.length, 1);
    assert.equal(summary.inquiries.length, 1);

    const patchOrder = await fetch(`${baseUrl}/api/admin/ops/orders/ord_100`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${admin2Token}`,
      },
      body: JSON.stringify({ status: 'out_for_delivery', paymentStatus: 'paid' }),
    });
    assert.equal(patchOrder.status, 200);

    const patchShip = await fetch(`${baseUrl}/api/admin/ops/shipments/ship_100`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${admin2Token}`,
      },
      body: JSON.stringify({
        status: 'in_transit_russia',
        bulkBatchCode: 'RUDN-JAN',
        actualWeightKg: 4.5,
      }),
    });
    assert.equal(patchShip.status, 200);

    const replyInq = await fetch(`${baseUrl}/api/admin/ops/inquiries/thr_100/reply`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${admin2Token}`,
      },
      body: JSON.stringify({ text: 'Yes, factory-sealed ghee jars are allowed.' }),
    });
    assert.equal(replyInq.status, 201);

    const verifySummary = await fetch(`${baseUrl}/api/admin/ops/summary`, {
      headers: { Authorization: `Bearer ${admin2Token}` },
    });
    const updated = (await verifySummary.json()) as {
      orders: Array<{ status: string; paymentStatus: string }>;
      shipments: Array<{ status: string; bulkBatchCode: string }>;
      messagesByThread: Record<string, Array<{ authorType: string; text: string }>>;
    };
    assert.equal(updated.orders[0].status, 'out_for_delivery');
    assert.equal(updated.orders[0].paymentStatus, 'paid');
    assert.equal(updated.shipments[0].bulkBatchCode, 'RUDN-JAN');
    assert.equal(updated.messagesByThread['thr_100'].length, 2);
    assert.equal(updated.messagesByThread['thr_100'][1].authorType, 'admin');
  } finally {
    cleanup();
  }
});

