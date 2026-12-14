import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { io as ioClient, type Socket } from 'socket.io-client';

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

const { prisma } = await import('../src/lib/prisma');
const { seedDatabase } = await import('../prisma/seed');
const { createApp } = await import('../src/app');
const { attachSocketServer } = await import('../src/lib/socket');

let server: http.Server;
let baseUrl = '';

const TINY_JPEG_B64 =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

async function apiFetch<T = Record<string, unknown>>(
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {},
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

async function loginAdmin(): Promise<string> {
  const res = await apiFetch<{ accessToken: string }>('/auth/login', {
    method: 'POST',
    body: {
      phone: process.env.ADMIN_PHONE,
      password: process.env.ADMIN_PASSWORD,
      role: 'ADMIN',
    },
  });
  assert.equal(res.status, 200);
  return res.data.accessToken;
}

async function registerAndVerify(payload: Record<string, unknown>) {
  const reg = await apiFetch<{
    userId: string;
    phone: string;
    otp: { devOtp?: string };
  }>('/auth/register', { method: 'POST', body: payload });
  assert.equal(reg.status, 201, `register failed: ${JSON.stringify(reg.data)}`);

  // If TEST_MODE is false, pull latest OTP? Tests calling registerAndVerify run under TEST_MODE=true
  assert.ok(reg.data.otp.devOtp, 'expected devOtp in TEST_MODE');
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
  assert.equal(ver.status, 200);
  return {
    userId: reg.data.userId,
    phone: reg.data.phone,
    accessToken: ver.data.accessToken,
  };
}

function connectTestSocket(token: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const s = ioClient(baseUrl, {
      transports: ['websocket'],
      auth: { token },
    });
    const timer = setTimeout(() => {
      s.disconnect();
      reject(new Error('Socket connection timed out'));
    }, 5000);
    s.on('connect', () => {
      clearTimeout(timer);
      resolve(s);
    });
    s.on('connect_error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

before(async () => {
  await resetTestDb();
  const app = createApp();
  server = http.createServer(app);
  attachSocketServer(server);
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

test('Fix 1 + Fix 2 + Fix 3: zone matching, auto-offer on deposit top-up & zone change, and Socket.IO room isolation', async () => {
  await resetTestDb();
  process.env.TEST_MODE = 'true';
  const adminToken = await loginAdmin();

  const zonesRes = await apiFetch<{ zones: Array<{ id: string; slug: string; name: string }> }>('/zones');
  const dha = zonesRes.data.zones.find((z) => z.slug === 'dha')!;
  const gulberg = zonesRes.data.zones.find((z) => z.slug === 'gulberg')!;
  assert.ok(dha && gulberg);

  // Seller A in DHA, Seller B in Gulberg
  const sellerA = await registerAndVerify({
    role: 'SELLER',
    name: 'Seller DHA',
    phone: '03011110001',
    password: 'Password!1',
    businessName: 'DHA Boutique',
    pickupAddress: '20 Phase 5, DHA, Lahore',
    zoneId: dha.id,
  });
  const sellerB = await registerAndVerify({
    role: 'SELLER',
    name: 'Seller Gulberg',
    phone: '03011110002',
    password: 'Password!1',
    businessName: 'Gulberg Apparel',
    pickupAddress: '10 Liberty, Gulberg, Lahore',
    zoneId: gulberg.id,
  });

  // Rider starts in Gulberg (wrong zone for DHA batch)
  const rider = await registerAndVerify({
    role: 'RIDER',
    name: 'Rider Bilal',
    phone: '03211110003',
    password: 'Password!1',
    vehicleType: 'Motorcycle',
    zoneId: gulberg.id,
  });

  await apiFetch(`/admin/sellers/${sellerA.userId}/approve`, {
    method: 'POST',
    token: adminToken,
    body: { approved: true },
  });
  await apiFetch(`/admin/sellers/${sellerB.userId}/approve`, {
    method: 'POST',
    token: adminToken,
    body: { approved: true },
  });
  await apiFetch(`/admin/riders/${rider.userId}/approve`, {
    method: 'POST',
    token: adminToken,
    body: { approved: true, verifyDocuments: true },
  });

  // Connect real Socket.IO clients for Seller A, Seller B, and Rider
  const [sockSellerA, sockSellerB, sockRider] = await Promise.all([
    connectTestSocket(sellerA.accessToken),
    connectTestSocket(sellerB.accessToken),
    connectTestSocket(rider.accessToken),
  ]);

  const sellerAEvents: string[] = [];
  const sellerBEvents: string[] = [];
  const riderOffers: Array<{ batchId: string; zoneName: string }> = [];
  const riderWalletEvents: unknown[] = [];

  sockSellerA.on('order:updated', () => sellerAEvents.push('order:updated'));
  sockSellerA.on('batch:updated', () => sellerAEvents.push('batch:updated'));
  sockSellerB.on('order:updated', () => sellerBEvents.push('order:updated'));
  sockSellerB.on('batch:updated', () => sellerBEvents.push('batch:updated'));
  sockRider.on('batch:offer', (payload) => riderOffers.push(payload));
  sockRider.on('wallet:updated', (payload) => riderWalletEvents.push(payload));

  try {
    // Rider goes online in Gulberg with 0 deposit
    await apiFetch('/rider/availability', {
      method: 'PATCH',
      token: rider.accessToken,
      body: { online: true },
    });

    // Seller A creates 5 orders in DHA -> batch forms as FORMING (wrong zone + 0 deposit)
    for (let i = 0; i < 5; i++) {
      const o = await apiFetch('/orders', {
        method: 'POST',
        token: sellerA.accessToken,
        body: {
          customerName: `DHA Cust ${i}`,
          customerPhone: `0300444000${i}`,
          address: `House ${i}, Phase 5, DHA, Lahore`,
          zoneId: dha.id,
          amountPaisa: 150000, // 5 x 1,500 = PKR 7,500
          paymentType: 'COD',
        },
      });
      assert.equal(o.status, 201);
    }

    await new Promise((r) => setTimeout(r, 150));

    // Seller A got real-time events; Seller B got ZERO of Seller A's events!
    assert.ok(sellerAEvents.includes('order:updated'), 'Seller A should receive order:updated');
    assert.ok(sellerAEvents.includes('batch:updated'), 'Seller A should receive batch:updated');
    assert.equal(sellerBEvents.length, 0, 'Seller B must NEVER receive Seller A socket events');

    // Rider in Gulberg got NO offer for DHA batch
    assert.equal(riderOffers.length, 0, 'Wrong-zone rider must not receive DHA batch offer');

    // Admin reassigns rider zone to DHA (still 0 deposit -> still not offered)
    const zonePatch = await apiFetch(`/admin/riders/${rider.userId}/zone`, {
      method: 'PATCH',
      token: adminToken,
      body: { zoneId: dha.id },
    });
    assert.equal(zonePatch.status, 200);
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(riderOffers.length, 0, 'Under-funded rider must not get offer before top-up');

    // Rider tops up PKR 10,000 -> waiting DHA batch MUST be offered AUTOMATICALLY via Socket.IO!
    const topup = await apiFetch('/payments/deposit-topup', {
      method: 'POST',
      token: rider.accessToken,
      body: { amountPaisa: 1000000 },
    });
    assert.equal(topup.status, 201);

    await new Promise((r) => setTimeout(r, 200));
    assert.ok(riderWalletEvents.length >= 1, 'Rider must receive wallet:updated on top-up');
    assert.equal(
      riderOffers.length,
      1,
      'Waiting DHA batch must arrive immediately on rider socket after deposit top-up',
    );
    assert.equal(riderOffers[0].zoneName, 'DHA');
  } finally {
    sockSellerA.disconnect();
    sockSellerB.disconnect();
    sockRider.disconnect();
  }
});

test('Fix 4 + Fix 5 + Fix 6: production strict mode gates (seller approval, rider docs, secure file auth)', async () => {
  await resetTestDb();
  const adminToken = await loginAdmin();
  const zonesRes = await apiFetch<{ zones: Array<{ id: string; slug: string }> }>('/zones');
  const gulberg = zonesRes.data.zones.find((z) => z.slug === 'gulberg')!;

  // Switch to PRODUCTION strict mode
  process.env.TEST_MODE = 'false';

  // 1) Rider registration WITHOUT zone / CNIC / photos / licence / plate rejected with clear error codes
  const noZone = await apiFetch<{ code: string }>('/auth/register', {
    method: 'POST',
    body: {
      role: 'RIDER',
      name: 'Strict Rider',
      phone: '03229991111',
      password: 'Password!1',
      vehicleType: 'Motorcycle',
    },
  });
  assert.equal(noZone.status, 400);
  assert.equal(noZone.data.code, 'ZONE_REQUIRED');

  const noCnic = await apiFetch<{ code: string }>('/auth/register', {
    method: 'POST',
    body: {
      role: 'RIDER',
      name: 'Strict Rider',
      phone: '03229991111',
      password: 'Password!1',
      vehicleType: 'Motorcycle',
      zoneId: gulberg.id,
    },
  });
  assert.equal(noCnic.status, 400);
  assert.equal(noCnic.data.code, 'CNIC_REQUIRED');

  const noPhotos = await apiFetch<{ code: string }>('/auth/register', {
    method: 'POST',
    body: {
      role: 'RIDER',
      name: 'Strict Rider',
      phone: '03229991111',
      password: 'Password!1',
      vehicleType: 'Motorcycle',
      zoneId: gulberg.id,
      cnic: '35202-1234567-1',
      vehicleNumber: 'LED-4821',
      licenceNumber: 'LHR-DL-9988',
      payoutMethod: 'JazzCash',
      payoutAccountNumber: '03229991111',
    },
  });
  assert.equal(noPhotos.status, 400);
  assert.equal(noPhotos.data.code, 'CNIC_PHOTOS_REQUIRED');

  // 2) Full valid rider registration WITH CNIC front/back + licence photos succeeds!
  const validRiderReg = await apiFetch<{ userId: string }>('/auth/register', {
    method: 'POST',
    body: {
      role: 'RIDER',
      name: 'Verified Rider',
      phone: '03229991111',
      password: 'Password!1',
      vehicleType: 'Motorcycle',
      zoneId: gulberg.id,
      cnic: '35202-1234567-1',
      vehicleNumber: 'LED-4821',
      licenceNumber: 'LHR-DL-9988',
      payoutMethod: 'JazzCash',
      payoutAccountNumber: '03229991111',
      cnicFrontBase64: TINY_JPEG_B64,
      cnicBackBase64: TINY_JPEG_B64,
      licencePhotoBase64: TINY_JPEG_B64,
      vehiclePhotoBase64: TINY_JPEG_B64,
    },
  });
  assert.equal(validRiderReg.status, 201);

  // Activate rider & seller in DB for strict gate testing
  await prisma.user.update({
    where: { id: validRiderReg.data.userId },
    data: { status: 'ACTIVE' },
  });
  const riderLogin = await apiFetch<{ accessToken: string }>('/auth/login', {
    method: 'POST',
    body: { phone: '03229991111', password: 'Password!1', role: 'RIDER' },
  });
  const riderToken = riderLogin.data.accessToken;

  // Register unapproved seller
  const sellerReg = await apiFetch<{ userId: string }>('/auth/register', {
    method: 'POST',
    body: {
      role: 'SELLER',
      name: 'Strict Seller',
      phone: '03019992222',
      password: 'Password!1',
      businessName: 'Strict Textiles',
      pickupAddress: '50 Gulberg, Lahore',
      zoneId: gulberg.id,
    },
  });
  assert.equal(sellerReg.status, 201);
  await prisma.user.update({
    where: { id: sellerReg.data.userId },
    data: { status: 'ACTIVE' },
  });
  const sellerLogin = await apiFetch<{ accessToken: string }>('/auth/login', {
    method: 'POST',
    body: { phone: '03019992222', password: 'Password!1', role: 'SELLER' },
  });
  const sellerToken = sellerLogin.data.accessToken;

  // 3) Unapproved seller POST /orders -> 403 SELLER_NOT_APPROVED
  const blockedOrder = await apiFetch<{ code: string }>('/orders', {
    method: 'POST',
    token: sellerToken,
    body: {
      customerName: 'Blocked Cust',
      customerPhone: '03001234567',
      address: '10 Gulberg, Lahore',
      amountPaisa: 200000,
      paymentType: 'COD',
    },
  });
  assert.equal(blockedOrder.status, 403);
  assert.equal(blockedOrder.data.code, 'SELLER_NOT_APPROVED');

  // 4) Unapproved rider going online -> 403 RIDER_NOT_APPROVED
  const blockedOnline = await apiFetch<{ code: string }>('/rider/availability', {
    method: 'PATCH',
    token: riderToken,
    body: { online: true },
  });
  assert.equal(blockedOnline.status, 403);
  assert.equal(blockedOnline.data.code, 'RIDER_NOT_APPROVED');

  // Admin approves rider WITHOUT verifying documents -> still 403 DOCUMENTS_NOT_VERIFIED!
  await apiFetch(`/admin/riders/${validRiderReg.data.userId}/approve`, {
    method: 'POST',
    token: adminToken,
    body: { approved: true, verifyDocuments: false },
  });
  const blockedDocs = await apiFetch<{ code: string }>('/rider/availability', {
    method: 'PATCH',
    token: riderToken,
    body: { online: true },
  });
  assert.equal(blockedDocs.status, 403);
  assert.equal(blockedDocs.data.code, 'DOCUMENTS_NOT_VERIFIED');

  // 5) Secure KYC document access: public 401, seller 403, owner rider 200, admin 200
  const docPath = `/files/rider-doc/${validRiderReg.data.userId}/cnic-front`;
  const noAuthDoc = await apiFetch(docPath);
  assert.equal(noAuthDoc.status, 401);
  const sellerDoc = await apiFetch(docPath, { token: sellerToken });
  assert.equal(sellerDoc.status, 403);
  const ownerDoc = await apiFetch(docPath, { token: riderToken });
  assert.equal(ownerDoc.status, 200);
  assert.ok(ownerDoc.contentType.includes('image/jpeg'));
  const adminDoc = await apiFetch(docPath, { token: adminToken });
  assert.equal(adminDoc.status, 200);

  // 6) Admin rejects CNIC with reason -> rider re-uploads -> status resets to PENDING -> admin verifies -> rider can go online!
  await apiFetch(`/admin/riders/${validRiderReg.data.userId}/documents`, {
    method: 'POST',
    token: adminToken,
    body: { cnicStatus: 'REJECTED', cnicRejectionReason: 'Blurry photo' },
  });
  const reup = await apiFetch<{ riderProfile: { cnicStatus: string } }>(
    '/rider/documents',
    {
      method: 'POST',
      token: riderToken,
      body: { cnicFrontBase64: TINY_JPEG_B64 },
    },
  );
  assert.equal(reup.status, 200);
  assert.equal(reup.data.riderProfile.cnicStatus, 'PENDING');

  await apiFetch(`/admin/riders/${validRiderReg.data.userId}/documents`, {
    method: 'POST',
    token: adminToken,
    body: { cnicStatus: 'VERIFIED', licenceStatus: 'VERIFIED' },
  });
  const nowOnline = await apiFetch('/rider/availability', {
    method: 'PATCH',
    token: riderToken,
    body: { online: true },
  });
  assert.equal(nowOnline.status, 200);

  // Restore TEST_MODE for any subsequent runs
  process.env.TEST_MODE = 'true';
});
