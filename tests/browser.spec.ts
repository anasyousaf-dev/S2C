import { randomInt } from 'node:crypto';
import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test';

test.use({ launchOptions: { channel: process.env.CI ? undefined : 'chrome' } });

const api = 'http://127.0.0.1:4000';
const mobile = 'http://localhost:8081';
const admin = 'http://localhost:5173';
const tracking = 'http://localhost:5174';
const adminAccount = { phone: '03009990091', password: 'BrowserTestAdmin!91' };
const customerName = 'Test Parcel Recipient';
type Account = { phone: string; password: string };
type Role = 'Seller' | 'Rider';

async function provision(request: APIRequestContext, role: Role) {
  const account = {
    phone: '030' + randomInt(10000000, 99999999),
    password: 'BrowserFixture!25',
  };
  const registered = await request.post(api + '/auth/register', {
    data: {
      ...account,
      role: role.toUpperCase(),
      name: 'Browser Test ' + role,
      ...(role === 'Seller'
        ? {
            businessName: 'Browser Test Shop',
            pickupAddress: 'Gulberg, Lahore',
            pickupLat: 31.5101,
            pickupLng: 74.344,
          }
        : { vehicleType: 'Motorcycle', zoneId: 'model-town' }),
    },
  });
  expect(registered.status()).toBe(201);
  const body = await registered.json();
  const verified = await request.post(api + '/auth/otp/verify', {
    data: { phone: body.phone, code: body.otp.devOtp, purpose: 'REGISTER' },
  });
  expect(verified.status()).toBe(200);
  const auth = await request.post(api + '/auth/login', {
    data: { ...adminAccount, role: 'ADMIN' },
  });
  expect(auth.status()).toBe(200);
  const { accessToken } = await auth.json();
  const path = role === 'Seller' ? '/admin/sellers/' : '/admin/riders/';
  const approval = await request.post(api + path + body.userId + '/approve', {
    headers: { Authorization: 'Bearer ' + accessToken },
    data: {
      approved: true,
      ...(role === 'Rider' && { verifyDocuments: true }),
    },
  });
  expect(approval.status()).toBe(200);
  return account;
}

async function signIn(page: Page, role: Role, account: Account) {
  await page.getByRole('button', { name: 'Get started', exact: true }).click();
  await page
    .getByRole('radio', { name: 'I am a ' + role, exact: true })
    .click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByLabel('Phone', { exact: true }).fill(account.phone);
  const password = page.getByLabel('Password', { exact: true });
  await expect(password).toHaveAttribute('autocomplete', 'current-password');
  await password.fill(account.password);
  const login = page.waitForResponse((res) =>
    res.url().endsWith('/auth/login'),
  );
  await password.press('Enter');
  expect((await login).status()).toBe(200);
  await expect(page.getByRole('tab', { name: 'Home' })).toBeEnabled();
}

async function checkWidths(page: Page) {
  for (const width of [320, 390, 800, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      )
      .toBeLessThanOrEqual(0);
  }
}

test('seller creates an order in the app and the public tracker reads it after reload', async ({
  page,
  request,
}) => {
  const account = await provision(request, 'Seller');
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto(mobile);
  await signIn(page, 'Seller', account);
  await page.getByRole('tab', { name: 'Create order' }).click();
  await expect(page.getByRole('heading', { name: 'Booking' })).toBeVisible();
  for (const [label, value] of [
    ['Customer name', customerName],
    ['Phone', '03210000001'],
    ['Address', 'Gulberg III, Lahore'],
    ['Amount', '1500'],
  ]) {
    await page.getByLabel(label, { exact: true }).fill(value);
  }
  const created = page.waitForResponse(
    (res) => res.url().endsWith('/orders') && res.request().method() === 'POST',
  );
  await page
    .getByRole('button', { name: 'Generate label and book rider' })
    .click();
  const response = await created;
  expect(response.status()).toBe(201);
  const { order } = await response.json();
  expect(order.amountPaisa).toBe(150000);
  await expect(page.getByText(/order saved/i)).toBeVisible();
  const publicPage = await page.context().newPage();
  await publicPage.goto(
    tracking + '/?token=' + encodeURIComponent(order.trackingToken),
  );
  await expect(
    publicPage.getByRole('heading', { name: order.publicCode }),
  ).toBeVisible();
  await publicPage.reload();
  await expect(
    publicPage.getByRole('heading', { name: order.publicCode }),
  ).toBeVisible();
  await checkWidths(publicPage);
  await publicPage.setViewportSize({ width: 390, height: 844 });
  await publicPage.screenshot({
    path: test.info().outputPath('tracking-light.png'),
  });
});

test('seller order filters wrap and expose selection at 320 px', async ({
  page,
  request,
}) => {
  const account = await provision(request, 'Seller');
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto(mobile);
  await signIn(page, 'Seller', account);
  await page.getByRole('tab', { name: 'Orders' }).click();
  await expect(page.getByRole('heading', { name: 'Orders' })).toBeVisible();
  const create = page.getByRole('tab', { name: 'Create order' });
  expect((await create.boundingBox())?.width).toBeGreaterThanOrEqual(56);
  const filters = page.locator('button[aria-pressed]');
  await expect(filters).toHaveCount(4);
  for (const filter of await filters.all()) {
    await expect(filter).toBeInViewport({ ratio: 1 });
    expect((await filter.boundingBox())?.height).toBeGreaterThanOrEqual(48);
  }
  await filters.last().press('Enter');
  await expect(filters.last()).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: test.info().outputPath('mobile-compact.png') });
});

test('rider can sign in and open the wallet on the connected API', async ({
  page,
  request,
}) => {
  const account = await provision(request, 'Rider');
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto(mobile);
  await signIn(page, 'Rider', account);
  const navigation = page.getByRole('tablist', { name: 'Rider navigation' });
  await expect(navigation.getByRole('tab')).toHaveCount(4);
  const wallet = navigation.getByRole('tab', { name: 'Wallet' });
  await expect(wallet).toBeEnabled();
  await wallet.press('Enter');
  await expect(wallet).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: 'Wallet' })).toBeVisible();
  await checkWidths(page);
});

test('admin dashboard uses the shared palette in both appearances', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto(admin);
  await page.getByLabel('Phone', { exact: true }).fill(adminAccount.phone);
  await page
    .getByLabel('Password', { exact: true })
    .fill(adminAccount.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(
    page.getByRole('navigation', { name: 'Admin navigation' }),
  ).toBeVisible();
  const primary = () =>
    page.evaluate(() =>
      getComputedStyle(document.documentElement)
        .getPropertyValue('--primary')
        .trim()
        .toLowerCase(),
    );
  await expect.poll(primary).toBe('#006b59');
  await page.getByRole('button', { name: 'Switch appearance' }).click();
  await expect.poll(primary).toBe('#62eac2');
  await checkWidths(page);
  await page.screenshot({ path: test.info().outputPath('admin-dark.png') });
});

test('public tracking reports an invalid link without exposing order details', async ({
  page,
}) => {
  await page.goto(tracking + '/?token=invalid-browser-test-token');
  await expect(page.getByText(/not found|invalid/i).first()).toBeVisible();
  await expect(page.getByText('Order number', { exact: true })).toHaveCount(0);
});
