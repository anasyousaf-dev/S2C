import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

// MUST set TEST database URL before importing Prisma or app modules
const TEST_DB_URL =
  process.env.TEST_DATABASE_URL ||
  'postgresql://s2c:s2c123@localhost:5432/s2c_test';
if (!TEST_DB_URL.includes('s2c_test')) {
  throw new Error(`Refusing to run tests against non-test DB: ${TEST_DB_URL}`);
}
process.env.DATABASE_URL = TEST_DB_URL;
process.env.NODE_ENV = 'test';
process.env.TEST_MODE = 'true';
process.env.ADMIN_PHONE = '03009990001';
process.env.ADMIN_PASSWORD = 'TestAdminPassword!99';
process.env.ADMIN_NAME = 'Test Admin';
process.env.OTP_PROVIDER = 'console';
process.env.PAYMENT_PROVIDER = 'simulated';

const { assertSafeConfig } = await import('../src/config');
const { prisma } = await import('../src/lib/prisma');
const { seedDatabase } = await import('../prisma/seed');
const { createApp } = await import('../src/app');

let server: http.Server;
let baseUrl = '';

// Minimal valid 1x1 JPEG bytes as base64 for photo proof tests
const TINY_JPEG_B64 =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

async function apiFetch<T = Record<string, unknown>>(
  path: string,
  options: {
    method?: string;
    token?: string;
    body?: unknown;
  } = {},
): Promise<{ status: number; data: T; raw: Buffer; contentType: string }> {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const contentType = res.headers.get('content-type') || '';
  const raw = Buffer.from(await res.arrayBuffer());
  const data = contentType.includes('application/json')
    ? (JSON.parse(raw.toString('utf8')) as T)
    : ({} as T);
  return { status: res.status, data, raw, contentType };
}

async function resetTestDb() {
  if (!process.env.DATABASE_URL?.includes('s2c_test')) {
    throw new Error('Safety guard: refusing to wipe non-test database');
  }
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "Notification",
      "OtpCode",
      "Payout",
      "WeeklyInvoice",
      "Payment",
      "LedgerEntry",
      "DepositAccount",
      "BatchStop",
      "Batch",
      "Order",
      "RiderProfile",
      "SellerProfile",
      "RefreshToken",
      "User",
      "Zone",
      "Setting"
    RESTART IDENTITY CASCADE;
  `);
  await seedDatabase(prisma);
}

async function registerAndVerify(payload: Record<string, unknown>) {
  const reg = await apiFetch<{
    userId: string;
    phone: string;
    otp: { devOtp: string };
  }>('/auth/register', { method: 'POST', body: payload });
  assert.equal(reg.status, 201, `register failed: ${JSON.stringify(reg.data)}`);
  assert.ok(reg.data.otp.devOtp, 'devOtp should be present in TEST_MODE');

  const ver = await apiFetch<{
    accessToken: string;
    refreshToken: string;
    user: { id: string; role: string; phone: string };
  }>('/auth/otp/verify', {
    method: 'POST',
    body: {
      phone: reg.data.phone,
      code: reg.data.otp.devOtp,
      purpose: 'REGISTER',
    },
  });
  assert.equal(ver.status, 200, `verify failed: ${JSON.stringify(ver.data)}`);
  return {
    userId: reg.data.userId,
    phone: reg.data.phone,
    accessToken: ver.data.accessToken,
    refreshToken: ver.data.refreshToken,
    user: ver.data.user,
  };
}

async function loginAdmin(): Promise<string> {
  const res = await apiFetch<{ accessToken: string }>('/auth/login', {
    method: 'POST',
    body: {
      phone: process.env.ADMIN_PHONE,
      password: process.env.ADMIN_PASSWORD,
      role: 'ADMIN',
    },
  });
  assert.equal(res.status, 200, `admin login failed: ${JSON.stringify(res.data)}`);
  return res.data.accessToken;
}

before(async () => {
  await resetTestDb();
  const app = createApp();
  server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  server?.close();
  await prisma.$disconnect();
});

test('config guard: TEST_MODE=true refuses to start when NODE_ENV=production', () => {
  assert.throws(
    () =>
      assertSafeConfig({
        NODE_ENV: 'production',
        TEST_MODE: 'true',
      } as NodeJS.ProcessEnv),
    /TEST_MODE=true is forbidden/,
  );
  assert.doesNotThrow(() =>
    assertSafeConfig({
      NODE_ENV: 'production',
      TEST_MODE: 'false',
    } as NodeJS.ProcessEnv),
  );
});

test('auth: register -> wrong OTP rejected -> valid OTP -> login -> role & ownership guards', async () => {
  await resetTestDb();

  // Seed must NOT create any sellers or riders
  const nonAdmins = await prisma.user.count({ where: { role: { not: 'ADMIN' } } });
  assert.equal(nonAdmins, 0, 'Seed must never create demo sellers or riders');

  const reg = await apiFetch<{
    userId: string;
    phone: string;
    otp: { devOtp: string };
  }>('/auth/register', {
    method: 'POST',
    body: {
      role: 'SELLER',
      name: 'Zainab Tariq',
      phone: '03001112201',
      password: 'SellerPass!1',
      businessName: 'Zainab Textiles',
      pickupAddress: '45 Main Blvd, Gulberg III, Lahore',
      pickupLat: 31.5101,
      pickupLng: 74.344,
    },
  });
  assert.equal(reg.status, 201);

  // Wrong OTP rejected
  const wrongOtp = await apiFetch<{ code: string }>('/auth/otp/verify', {
    method: 'POST',
    body: { phone: '03001112201', code: '000000', purpose: 'REGISTER' },
  });
  assert.equal(wrongOtp.status, 400);
  assert.equal(wrongOtp.data.code, 'OTP_INVALID');

  // Correct OTP activates & returns tokens
  const goodOtp = await apiFetch<{ accessToken: string }>('/auth/otp/verify', {
    method: 'POST',
    body: {
      phone: '03001112201',
      code: reg.data.otp.devOtp,
      purpose: 'REGISTER',
    },
  });
  assert.equal(goodOtp.status, 200);
  assert.ok(goodOtp.data.accessToken);

  // Login works
  const login = await apiFetch<{ accessToken: string }>('/auth/login', {
    method: 'POST',
    body: { phone: '03001112201', password: 'SellerPass!1', role: 'SELLER' },
  });
  assert.equal(login.status, 200);
  const sellerToken = login.data.accessToken;

  // Role guard rejects seller on rider & admin routes
  const sellerOnAdmin = await apiFetch('/admin/overview', { token: sellerToken });
  assert.equal(sellerOnAdmin.status, 403);
  const sellerOnRider = await apiFetch('/rider/wallet', { token: sellerToken });
  assert.equal(sellerOnRider.status, 403);

  // Second seller cannot read first seller's order
  const createdOrder = await apiFetch<{ order: { id: string } }>('/orders', {
    method: 'POST',
    token: sellerToken,
    body: {
      customerName: 'Ayesha Khan',
      customerPhone: '03211234567',
      address: '12 Gulberg III, Lahore',
      amountPaisa: 200000,
      paymentType: 'COD',
      autoBatch: false,
    },
  });
  assert.equal(createdOrder.status, 201);

  const seller2 = await registerAndVerify({
    role: 'SELLER',
    name: 'Bilal Store Owner',
    phone: '03001112202',
    password: 'SellerPass!2',
    businessName: 'Bilal Leather',
    pickupAddress: '20 Liberty Market, Gulberg, Lahore',
  });
  const foreignOrder = await apiFetch(`/orders/${createdOrder.data.order.id}`, {
    token: seller2.accessToken,
  });
  assert.equal(foreignOrder.status, 404);
});

test('deposit limit: above-limit batch not offered & concurrent accept race cannot over-allocate', async () => {
  await resetTestDb();
  const adminToken = await loginAdmin();

  const seller = await registerAndVerify({
    role: 'SELLER',
    name: 'Usman Brand',
    phone: '03002223301',
    password: 'SellerPass!1',
    businessName: 'Usman Footwear',
    pickupAddress: '10 MM Alam Rd, Gulberg, Lahore',
    pickupLat: 31.5101,
    pickupLng: 74.344,
  });
  await apiFetch(`/admin/sellers/${seller.userId}/approve`, {
    method: 'POST',
    token: adminToken,
    body: { approved: true },
  });

  const rider = await registerAndVerify({
    role: 'RIDER',
    name: 'Ahmed Raza',
    phone: '03212223301',
    password: 'RiderPass!1',
    vehicleType: 'Honda CD 70',
    vehicleNumber: 'LED-4821',
  });
  await apiFetch(`/admin/riders/${rider.userId}/approve`, {
    method: 'POST',
    token: adminToken,
    body: { approved: true, verifyDocuments: true },
  });

  // Rider has deposit PKR 10,000 (1,000,000 paisa)
  const topup = await apiFetch<{ depositLimit: { depositBalancePaisa: number } }>(
    '/payments/deposit-topup',
    {
      method: 'POST',
      token: rider.accessToken,
      body: { amountPaisa: 1000000 },
    },
  );
  assert.equal(topup.status, 201);
  assert.equal(topup.data.depositLimit.depositBalancePaisa, 1000000);

  await apiFetch('/rider/availability', {
    method: 'PATCH',
    token: rider.accessToken,
    body: { online: true },
  });

  // 1) Batch worth PKR 15,000 (> PKR 10,000 limit) must NOT be offered to rider
  for (let i = 0; i < 5; i++) {
    const o = await apiFetch('/orders', {
      method: 'POST',
      token: seller.accessToken,
      body: {
        customerName: `HighVal ${i}`,
        customerPhone: `0300555100${i}`,
        address: `Street ${i}, Gulberg III, Lahore`,
        lat: 31.511 + i * 0.002,
        lng: 74.345 + i * 0.002,
        amountPaisa: 300000, // 5 x 3,000 = PKR 15,000
        paymentType: 'COD',
        autoBatch: false,
      },
    });
    assert.equal(o.status, 201);
  }

  const formedHigh = await apiFetch<{
    batch: { id: string; status: string; totalValuePaisa: number };
  }>('/admin/batches/form', {
    method: 'POST',
    token: adminToken,
    body: { sellerId: seller.userId, force: true },
  });
  assert.equal(formedHigh.status, 201);
  assert.equal(formedHigh.data.batch.totalValuePaisa, 1500000);
  // Not offered because 15,000 > 10,000 deposit limit
  assert.equal(formedHigh.data.batch.status, 'FORMING');

  const rejectHigh = await apiFetch<{ code: string }>(
    `/rider/batches/${formedHigh.data.batch.id}/accept`,
    { method: 'POST', token: rider.accessToken, body: {} },
  );
  assert.equal(rejectHigh.status, 409);
  assert.equal(rejectHigh.data.code, 'INSUFFICIENT_DEPOSIT_LIMIT');

  // 2) Concurrent race condition test: two batches of PKR 6,000 each (total 12,000 > 10,000 limit)
  const createBatch6k = async (offset: number) => {
    for (let i = 0; i < 5; i++) {
      await apiFetch('/orders', {
        method: 'POST',
        token: seller.accessToken,
        body: {
          customerName: `Race ${offset}-${i}`,
          customerPhone: `0300666${offset}00${i}`,
          address: `Block ${offset}, Gulberg, Lahore`,
          lat: 31.51 + i * 0.001,
          lng: 74.344 + i * 0.001,
          amountPaisa: 120000, // 5 x 1,200 = PKR 6,000
          paymentType: 'COD',
          autoBatch: false,
        },
      });
    }
    const b = await apiFetch<{ batch: { id: string } }>('/admin/batches/form', {
      method: 'POST',
      token: adminToken,
      body: { sellerId: seller.userId, force: true },
    });
    return b.data.batch.id;
  };

  // Take rider offline while forming so both stay FORMING/eligible for simultaneous accept
  await apiFetch('/rider/availability', {
    method: 'PATCH',
    token: rider.accessToken,
    body: { online: false },
  });
  const batchA = await createBatch6k(1);
  const batchB = await createBatch6k(2);

  // Fire BOTH accepts concurrently
  const [resA, resB] = await Promise.all([
    apiFetch(`/rider/batches/${batchA}/accept`, {
      method: 'POST',
      token: rider.accessToken,
      body: {},
    }),
    apiFetch(`/rider/batches/${batchB}/accept`, {
      method: 'POST',
      token: rider.accessToken,
      body: {},
    }),
  ]);

  const statuses = [resA.status, resB.status].sort((a, b) => a - b);
  assert.deepEqual(
    statuses,
    [200, 409],
    `Exactly one concurrent accept must succeed and one must fail with 409; got ${statuses}`,
  );
});

test('batch lifecycle + money idempotency + weekly invoice privacy + TEST_MODE vs strict mode', async () => {
  await resetTestDb();
  const adminToken = await loginAdmin();

  const seller = await registerAndVerify({
    role: 'SELLER',
    name: 'Hina Studio',
    phone: '03003334401',
    password: 'SellerPass!1',
    businessName: 'Hina Pret Lahore',
    pickupAddress: '88 Main Market, Gulberg II, Lahore',
    pickupLat: 31.5101,
    pickupLng: 74.344,
  });
  await apiFetch(`/admin/sellers/${seller.userId}/approve`, {
    method: 'POST',
    token: adminToken,
    body: { approved: true },
  });

  const rider = await registerAndVerify({
    role: 'RIDER',
    name: 'Hamza Ali',
    phone: '03213334401',
    password: 'RiderPass!1',
    vehicleType: 'Honda CG 125',
    vehicleNumber: 'LEB-9012',
  });
  await apiFetch(`/admin/riders/${rider.userId}/approve`, {
    method: 'POST',
    token: adminToken,
    body: { approved: true, verifyDocuments: true },
  });

  // Top up PKR 10,000 deposit and go online
  await apiFetch('/payments/deposit-topup', {
    method: 'POST',
    token: rider.accessToken,
    body: { amountPaisa: 1000000 },
  });
  await apiFetch('/rider/availability', {
    method: 'PATCH',
    token: rider.accessToken,
    body: { online: true },
  });

  // Create 5 COD orders of PKR 2,000 each (total PKR 10,000 -> auto-forms batch on 5th order!)
  const createdOrders: Array<{
    id: string;
    trackingToken: string;
    devDeliveryCode: string;
    lat: number;
    lng: number;
  }> = [];
  let formedBatchId = '';

  for (let i = 0; i < 5; i++) {
    const lat = 31.511 + i * 0.002;
    const lng = 74.345 + i * 0.002;
    const res = await apiFetch<{
      order: { id: string; trackingToken: string; labelUrl: string };
      formedBatch: { id: string; status: string } | null;
      devDeliveryCode: string;
    }>('/orders', {
      method: 'POST',
      token: seller.accessToken,
      body: {
        customerName: `Customer ${i + 1}`,
        customerPhone: `0300777880${i}`,
        address: `House ${i + 10}, Block K, Gulberg, Lahore`,
        lat,
        lng,
        amountPaisa: 200000,
        paymentType: 'COD',
      },
    });
    assert.equal(res.status, 201);
    createdOrders.push({
      id: res.data.order.id,
      trackingToken: res.data.order.trackingToken,
      devDeliveryCode: res.data.devDeliveryCode,
      lat,
      lng,
    });
    if (res.data.formedBatch) {
      formedBatchId = res.data.formedBatch.id;
    }
  }
  assert.ok(formedBatchId, '5th order must auto-form a batch');

  // Verify label PDF endpoint returns valid PDF binary
  const labelRes = await apiFetch(`/orders/${createdOrders[0].id}/label`, {
    token: seller.accessToken,
  });
  assert.equal(labelRes.status, 200);
  assert.ok(labelRes.contentType.includes('application/pdf'));
  assert.equal(labelRes.raw.subarray(0, 5).toString('utf8'), '%PDF-');

  // Rider sees offered batch -> accepts -> picks up
  const current = await apiFetch<{
    offeredBatch: {
      id: string;
      stops: Array<{ id: string; orderId: string; order: { lat: number; lng: number } }>;
    };
  }>('/rider/batches/current', { token: rider.accessToken });
  assert.equal(current.status, 200);
  assert.equal(current.data.offeredBatch?.id, formedBatchId);

  const accept = await apiFetch<{
    batch: {
      id: string;
      totalDistanceKm: number;
      stops: Array<{ id: string; orderId: string; order: { lat: number; lng: number } }>;
    };
  }>(`/rider/batches/${formedBatchId}/accept`, {
    method: 'POST',
    token: rider.accessToken,
    body: {},
  });
  assert.equal(accept.status, 200);

  const pickup = await apiFetch(`/rider/batches/${formedBatchId}/pickup`, {
    method: 'POST',
    token: rider.accessToken,
    body: {},
  });
  assert.equal(pickup.status, 200);

  // Public tracking shows rider first name only ("Hamza", NOT "Hamza Ali")
  const trackTest = await apiFetch<{
    riderFirstName: string;
    devDeliveryCode?: string;
    codAmountPaisa: number;
  }>(`/track/${createdOrders[0].trackingToken}`);
  assert.equal(trackTest.status, 200);
  assert.equal(trackTest.data.riderFirstName, 'Hamza');
  assert.equal(trackTest.data.devDeliveryCode, createdOrders[0].devDeliveryCode);
  assert.equal(trackTest.data.codAmountPaisa, 200000);

  // Switch to PRODUCTION strict mode (TEST_MODE=false) to verify enforcement!
  process.env.TEST_MODE = 'false';

  const trackProd = await apiFetch<{ devDeliveryCode?: string }>(
    `/track/${createdOrders[0].trackingToken}`,
  );
  assert.equal(trackProd.status, 200);
  assert.equal(
    trackProd.data.devDeliveryCode,
    undefined,
    'Production tracking must never expose deliveryCode',
  );

  const stops = accept.data.batch.stops;
  const codeByOrder = new Map(createdOrders.map((o) => [o.id, o.devDeliveryCode]));

  // Missing code rejected in strict mode
  const noCode = await apiFetch<{ code: string }>(
    `/rider/stops/${stops[0].id}/delivered`,
    {
      method: 'POST',
      token: rider.accessToken,
      body: {
        photoBase64: TINY_JPEG_B64,
        lat: stops[0].order.lat,
        lng: stops[0].order.lng,
      },
    },
  );
  assert.equal(noCode.status, 400);
  assert.equal(noCode.data.code, 'DELIVERY_CODE_REQUIRED');

  // Missing photo rejected in strict mode
  const noPhoto = await apiFetch<{ code: string }>(
    `/rider/stops/${stops[0].id}/delivered`,
    {
      method: 'POST',
      token: rider.accessToken,
      body: {
        deliveryCode: codeByOrder.get(stops[0].orderId),
        lat: stops[0].order.lat,
        lng: stops[0].order.lng,
      },
    },
  );
  assert.equal(noPhoto.status, 400);
  assert.equal(noPhoto.data.code, 'PHOTO_PROOF_REQUIRED');

  // Deliver first 3 stops in strict mode with full proof (code + photo + GPS)
  for (let i = 0; i < 3; i++) {
    const s = stops[i];
    const del = await apiFetch(`/rider/stops/${s.id}/delivered`, {
      method: 'POST',
      token: rider.accessToken,
      body: {
        deliveryCode: codeByOrder.get(s.orderId),
        photoBase64: TINY_JPEG_B64,
        lat: s.order.lat,
        lng: s.order.lng,
      },
    });
    assert.equal(del.status, 200, `strict delivery stop ${i} failed: ${JSON.stringify(del.data)}`);
  }

  // Switch back to TEST_MODE=true and deliver stop 4 WITHOUT photo/code -> bypass works!
  process.env.TEST_MODE = 'true';
  const bypassDel = await apiFetch(`/rider/stops/${stops[3].id}/delivered`, {
    method: 'POST',
    token: rider.accessToken,
    body: {},
  });
  assert.equal(bypassDel.status, 200, 'TEST_MODE bypass should allow delivery without photo/code');

  // Mark stop 5 as FAILED with full proof bundle
  const failedRes = await apiFetch<{ proofVerified: boolean }>(
    `/rider/stops/${stops[4].id}/failed`,
    {
      method: 'POST',
      token: rider.accessToken,
      body: {
        reason: 'NO_ANSWER',
        callLog: [{ at: new Date().toISOString(), channel: 'CALL', note: '3 rings, no answer' }],
        photoBase64: TINY_JPEG_B64,
        lat: stops[4].order.lat,
        lng: stops[4].order.lng,
      },
    },
  );
  assert.equal(failedRes.status, 200);
  assert.equal(failedRes.data.proofVerified, true);

  // Complete batch and verify rider earning ledger calculation
  const complete = await apiFetch<{
    earningBreakdown: {
      distancePaisa: number;
      deliveryBonusPaisa: number;
      returnTripPaisa: number;
      totalEarningPaisa: number;
    };
  }>(`/rider/batches/${formedBatchId}/complete`, {
    method: 'POST',
    token: rider.accessToken,
    body: {},
  });
  assert.equal(complete.status, 200);
  const expectedDist = Math.round(accept.data.batch.totalDistanceKm * 2500);
  const expectedTotal = expectedDist + 4 * 3000 + 1 * 10000;
  assert.equal(complete.data.earningBreakdown.totalEarningPaisa, expectedTotal);

  // Rider wallet shows PKR 8,000 cash-to-transfer (4 COD deliveries x 2,000) & PKR 2,000 free
  const walletBefore = await apiFetch<{
    cashToTransferPaisa: number;
    deposit: { balancePaisa: number; inUsePaisa: number; freePaisa: number };
    todayEarnings: { totalPaisa: number };
  }>('/rider/wallet', { token: rider.accessToken });
  assert.equal(walletBefore.status, 200);
  assert.equal(walletBefore.data.cashToTransferPaisa, 800000);
  assert.equal(walletBefore.data.deposit.inUsePaisa, 800000);
  assert.equal(walletBefore.data.deposit.freePaisa, 200000);
  assert.equal(walletBefore.data.todayEarnings.totalPaisa, expectedTotal);

  // Initiate COD transfer in non-auto mode (provider=jazzcash with TEST_MODE=false) to test double callback idempotency
  process.env.TEST_MODE = 'false';
  process.env.JAZZCASH_MERCHANT_ID = 'MC_TEST';
  process.env.JAZZCASH_PASSWORD = 'PW_TEST';
  process.env.JAZZCASH_INTEGRITY_SALT = 'TEST_SALT_123';
  const codInit = await apiFetch<{ payment: { id: string; status: string } }>(
    '/payments/rider-cod-transfer',
    {
      method: 'POST',
      token: rider.accessToken,
      body: { provider: 'jazzcash' },
    },
  );
  assert.equal(codInit.status, 201);
  assert.equal(codInit.data.payment.status, 'PENDING');

  // Sign JazzCash callback with HMAC-SHA256 and deliver DUPLICATE callbacks concurrently
  const crypto = await import('node:crypto');
  const cbFields: Record<string, string> = {
    pp_Amount: '800000',
    pp_BillReference: codInit.data.payment.id,
    pp_ResponseCode: '000',
    pp_TxnRefNo: 'JC-TEST-REF-001',
  };
  const sortedVals = Object.keys(cbFields)
    .sort()
    .map((k) => cbFields[k])
    .join('&');
  const pp_SecureHash = crypto
    .createHmac('sha256', 'TEST_SALT_123')
    .update(`TEST_SALT_123&${sortedVals}`)
    .digest('hex')
    .toUpperCase();
  const cbPayload = { ...cbFields, pp_SecureHash };

  // Tampered signature must be rejected
  const badSig = await apiFetch('/payments/callback/jazzcash', {
    method: 'POST',
    body: { ...cbFields, pp_SecureHash: 'INVALID_HASH' },
  });
  assert.equal(badSig.status, 400);

  const [cb1, cb2] = await Promise.all([
    apiFetch('/payments/callback/jazzcash', { method: 'POST', body: cbPayload }),
    apiFetch('/payments/callback/jazzcash', { method: 'POST', body: cbPayload }),
  ]);
  assert.equal(cb1.status, 200);
  assert.equal(cb2.status, 200);

  const codTransferEntries = await prisma.ledgerEntry.count({
    where: {
      userId: rider.userId,
      type: 'COD_TRANSFERRED',
    },
  });
  assert.equal(
    codTransferEntries,
    1,
    'Duplicate payment callbacks MUST produce exactly one immutable ledger entry',
  );

  // Limit is now 100% freed!
  const walletAfter = await apiFetch<{
    cashToTransferPaisa: number;
    deposit: { freePaisa: number; inUsePaisa: number };
  }>('/rider/wallet', { token: rider.accessToken });
  assert.equal(walletAfter.data.cashToTransferPaisa, 0);
  assert.equal(walletAfter.data.deposit.inUsePaisa, 0);
  assert.equal(walletAfter.data.deposit.freePaisa, 1000000);

  // Generate weekly invoice and verify seller wallet NEVER exposes rider split fields
  process.env.TEST_MODE = 'true';
  const invGen = await apiFetch<{
    invoices: Array<{ id: string; totalFeesPaisa: number; deliveredCount: number; returnedCount: number }>;
  }>('/admin/invoices/generate', {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  assert.equal(invGen.status, 201);
  assert.equal(invGen.data.invoices.length, 1);
  // 4 delivered x 220 PKR (22000) + 1 verified return x 150 PKR (15000) = 103,000 paisa (PKR 1,030)
  assert.equal(invGen.data.invoices[0].totalFeesPaisa, 4 * 22000 + 15000);

  const sellerWallet = await apiFetch<{
    codToReceivePaisa: number;
    currentInvoice: { id: string; combinedFeesPaisa: number; status: string };
  }>('/seller/wallet', { token: seller.accessToken });
  assert.equal(sellerWallet.status, 200);
  assert.equal(sellerWallet.data.codToReceivePaisa, 800000);
  assert.equal(sellerWallet.data.currentInvoice.combinedFeesPaisa, 103000);

  // Strict privacy assertion: seller wallet JSON must contain NO rider earning/split terms
  const sellerWalletJson = JSON.stringify(sellerWallet.data).toLowerCase();
  for (const forbidden of [
    'riderearning',
    'riderpay',
    'ridershare',
    'perkm',
    'deliverybonus',
  ]) {
    assert.ok(
      !sellerWalletJson.includes(forbidden),
      `Seller wallet leaked forbidden field: ${forbidden}`,
    );
  }

  // Seller pays weekly invoice in TEST_MODE -> instantly marked PAID
  const payInv = await apiFetch<{ invoice: { status: string } }>(
    `/payments/weekly-invoice/${sellerWallet.data.currentInvoice.id}/pay`,
    { method: 'POST', token: seller.accessToken, body: {} },
  );
  assert.equal(payInv.status, 201);
  assert.equal(payInv.data.invoice.status, 'PAID');
});

test('deposit deduction + strict unverified failed attempt earns zero return pay until admin approves', async () => {
  await resetTestDb();
  process.env.TEST_MODE = 'true';
  const adminToken = await loginAdmin();

  const seller = await registerAndVerify({
    role: 'SELLER',
    name: 'Nadia Store',
    phone: '03004445501',
    password: 'SellerPass!1',
    businessName: 'Nadia Crafts',
    pickupAddress: '50 Block C, Model Town, Lahore',
    pickupLat: 31.4832,
    pickupLng: 74.3239,
  });
  await apiFetch(`/admin/sellers/${seller.userId}/approve`, {
    method: 'POST',
    token: adminToken,
    body: { approved: true },
  });

  const rider = await registerAndVerify({
    role: 'RIDER',
    name: 'Salman Khan',
    phone: '03214445501',
    password: 'RiderPass!1',
    vehicleType: 'Honda CD 70',
    zoneId: 'model-town',
  });
  await apiFetch(`/admin/riders/${rider.userId}/approve`, {
    method: 'POST',
    token: adminToken,
    body: { approved: true, verifyDocuments: true },
  });
  await apiFetch('/payments/deposit-topup', {
    method: 'POST',
    token: rider.accessToken,
    body: { amountPaisa: 1000000 },
  });
  await apiFetch('/rider/availability', {
    method: 'PATCH',
    token: rider.accessToken,
    body: { online: true },
  });

  let batchId = '';
  for (let i = 0; i < 5; i++) {
    const o = await apiFetch<{ formedBatch: { id: string } | null }>('/orders', {
      method: 'POST',
      token: seller.accessToken,
      body: {
        customerName: `MT Customer ${i}`,
        customerPhone: `0300888110${i}`,
        address: `House ${i + 1}, Model Town, Lahore`,
        lat: 31.4832 + i * 0.001,
        lng: 74.3239 + i * 0.001,
        amountPaisa: 100000, // PKR 1,000 each
        paymentType: 'COD',
      },
    });
    if (o.data.formedBatch) batchId = o.data.formedBatch.id;
  }

  const acc = await apiFetch<{
    batch: { id: string; totalDistanceKm: number; stops: Array<{ id: string }> };
  }>(`/rider/batches/${batchId}/accept`, {
    method: 'POST',
    token: rider.accessToken,
    body: {},
  });
  await apiFetch(`/rider/batches/${batchId}/pickup`, {
    method: 'POST',
    token: rider.accessToken,
    body: {},
  });

  // Deliver 4 stops in TEST_MODE
  for (let i = 0; i < 4; i++) {
    await apiFetch(`/rider/stops/${acc.data.batch.stops[i].id}/delivered`, {
      method: 'POST',
      token: rider.accessToken,
      body: {},
    });
  }

  // Mark 5th stop FAILED in strict mode WITHOUT photo/call/GPS -> proofVerified=false, zero return pay
  process.env.TEST_MODE = 'false';
  const failedNoProof = await apiFetch<{ proofVerified: boolean }>(
    `/rider/stops/${acc.data.batch.stops[4].id}/failed`,
    {
      method: 'POST',
      token: rider.accessToken,
      body: { reason: 'NO_ANSWER', callLog: [] },
    },
  );
  assert.equal(failedNoProof.status, 200);
  assert.equal(failedNoProof.data.proofVerified, false);

  const comp = await apiFetch<{
    earningBreakdown: { returnTripPaisa: number; verifiedReturnsCount: number };
  }>(`/rider/batches/${batchId}/complete`, {
    method: 'POST',
    token: rider.accessToken,
    body: {},
  });
  assert.equal(comp.status, 200);
  assert.equal(comp.data.earningBreakdown.verifiedReturnsCount, 0);
  assert.equal(comp.data.earningBreakdown.returnTripPaisa, 0);

  // Deduct collected PKR 4,000 COD directly from rider's PKR 10,000 security deposit
  const deduct = await apiFetch<{
    deductedPaisa: number;
    depositLimit: { depositBalancePaisa: number; cashToTransferPaisa: number };
  }>('/rider/wallet/deduct-from-deposit', {
    method: 'POST',
    token: rider.accessToken,
    body: {},
  });
  assert.equal(deduct.status, 200);
  assert.equal(deduct.data.deductedPaisa, 400000);
  assert.equal(deduct.data.depositLimit.cashToTransferPaisa, 0);
  assert.equal(deduct.data.depositLimit.depositBalancePaisa, 600000);

  // Admin approves the dispute -> credits returnChargePaisa to rider earnings ledger
  const dec = await apiFetch(`/admin/disputes/${acc.data.batch.stops[4].id}/decision`, {
    method: 'POST',
    token: adminToken,
    body: { decision: 'APPROVE', note: 'Verified via support call' },
  });
  assert.equal(dec.status, 200);

  const returnEntries = await prisma.ledgerEntry.count({
    where: { userId: rider.userId, type: 'RETURN_CHARGE' },
  });
  assert.equal(returnEntries, 1);

  process.env.TEST_MODE = 'true';
});
