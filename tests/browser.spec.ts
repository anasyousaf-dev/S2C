import { test, expect, Page } from '@playwright/test';
test.use({ launchOptions: { channel: process.env.CI ? undefined : 'chrome' } });
const widths = [320, 360, 375, 390, 430, 768, 1024, 1280, 1440, 1920];
async function sizes(page: Page, name: string) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({
      colorScheme: width === 375 ? 'dark' : 'light',
      reducedMotion: 'reduce',
    });
    await page.waitForTimeout(120);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      name + width,
    ).toBeLessThanOrEqual(width);
    if ([320, 390, 768, 1440].includes(width))
      await page.screenshot({ path: 'test-results/' + name + width + '.png' });
  }
}
test('tracking, support, expiry', async ({ page }) => {
  await page.goto('http://localhost:5174/track/lahore-demo');
  await expect(page.getByText('Loom & Line')).toBeVisible();
  await sizes(page, 'track');
  await page.getByText('Report an issue').click();
  await page.locator('textarea').fill('Test issue');
  await page.getByText('Send report').click();
  await expect(page.getByText('Report received.')).toBeVisible();
  await page.goto('http://localhost:5174/track/expired');
  await expect(page.getByText(/link has expired/)).toBeVisible();
});
test('admin operations', async ({ page }) => {
  await page.goto('http://localhost:5173');
  await page.getByText('Sign in', { exact: true }).click();
  await expect(page.getByText('Delivery volume')).toBeVisible();
  await sizes(page, 'admin');
  await page.getByLabel('Switch appearance').click();
  await page.screenshot({ path: 'test-results/night.png' });
  await page.getByText('COD Management', { exact: true }).click();
  await page.getByText('S2C-8236').click();
  await page.getByText('Verify deposit', { exact: true }).click();
  await page.locator('textarea').fill('Sample checked');
  await page.getByText('Confirm · Verify deposit').click();
  await expect(page.locator('dialog')).toHaveCount(0);
  await page.getByText('Assignment Settings', { exact: true }).click();
  await page.getByText('Review changes').click();
  await page.getByText('Confirm changes').click();
  await expect(page.locator('dialog')).toHaveCount(0);
});
async function sign(page: Page, role: string) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('http://localhost:8081');
  for (const name of [
    'Get started',
    'I am a ' + role,
    'Fill demo account',
    'Sign in',
  ])
    await page
      .getByRole('button', { name, exact: true })
      .click({ timeout: 20000 });
  await expect(page.getByText(/Welcome,/)).toBeVisible({ timeout: 10000 });
}
test('seller booking', async ({ page }) => {
  const bookingTime = Date.now();
  await page.clock.setFixedTime(bookingTime);
  await sign(page, 'Seller');
  await sizes(page, 'seller');
  await page.setViewportSize({ width: 375, height: 812 });
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).click({ timeout: 5000 });
  await click('Create delivery');
  await page.screenshot({ path: 'test-results/pickup.png' });
  await click('Continue');
  for (const [label, v] of [
    ['Customer name', 'Ali Shah'],
    ['Customer phone', '03000000000'],
    ['Delivery address', 'B Block, Model Town'],
  ])
    await page.getByLabel(label, { exact: true }).fill(v);
  await click('Continue');
  for (const [label, v] of [
    ['Description', 'Shirt'],
    ['Weight', '1'],
    ['Declared value', '500'],
    ['COD amount', '500'],
  ])
    await page.getByLabel(label, { exact: true }).fill(v);
  await click('Continue');
  await expect(page.getByText(/Quote valid/)).toBeVisible();
  await click('Continue');
  await page.getByRole('button', { name: 'Edit Customer' }).click();
  await expect(page.getByLabel('Customer name', { exact: true })).toHaveValue(
    'Ali Shah',
  );
  for (let i = 0; i < 3; i++) await click('Continue');
  await click('Confirm booking & pay');
  await expect(page.getByText('Searching nearby')).toBeVisible();
  await page.clock.setFixedTime(bookingTime + 5000);
  await expect(
    page.getByText('Rider assigned', { exact: true }).first(),
  ).toBeVisible({ timeout: 8000 });
});
test('rider offer', async ({ page }) => {
  await sign(page, 'Rider');
  await page.getByRole('switch').click();
  await expect(page.getByText('Estimated earnings')).toBeVisible();
  await page.screenshot({ path: 'test-results/offer.png' });
  await page.getByText('Accept', { exact: true }).click();
  await expect(
    page.getByText('Travelling to pickup', { exact: true }),
  ).toBeVisible();
});
test('seller list, enlarged browser text, empty state, dark theme and logout', async ({
  page,
}) => {
  await sign(page, 'Seller');
  await page.getByRole('tab', { name: 'Deliveries' }).click();
  await page.getByLabel('Search deliveries').fill('not a real order');
  await expect(page.getByText('No deliveries here yet.')).toBeVisible();
  await page.getByRole('tab', { name: 'Profile' }).click();
  const appearance = page.getByRole('button', {
    name: /^Appearance, /,
  });
  await appearance.click();
  await page.getByText('Dark', { exact: true }).click();
  await expect(appearance).toHaveAccessibleName('Appearance, Dark');
  await page.screenshot({ path: 'test-results/profile-dark.png' });
  await page.getByText('Log out', { exact: true }).click();
  await expect(page.getByText('Get started')).toBeVisible();
  await page.goto('http://localhost:5174/track/lahore-demo');
  await expect(page.getByText('Loom & Line')).toBeVisible();
  await page.addStyleTag({ content: 'html{font-size:22px!important}' });
  await page.screenshot({ path: 'test-results/large.png' });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
test('rider rejects and goes offline', async ({ page }) => {
  await sign(page, 'Rider');
  await page.getByRole('switch').click();
  await page.getByRole('button', { name: 'Decline' }).click();
  await expect(page.getByText('Waiting for a new request.')).toBeVisible();
  await page.getByRole('switch').click();
  await expect(page.getByText('Go online')).toBeVisible();
});
test('tracking offline error and recovery', async ({ page, context }) => {
  await page.goto('http://localhost:5174/track/invalid');
  await expect(page.getByText(/Invalid tracking link/)).toBeVisible();
  await context.setOffline(true);
  await page.goto('http://localhost:5174/track/invalid').catch(() => {});
  await context.setOffline(false);
  await page.goto('http://localhost:5174/track/lahore-demo');
  await expect(page.getByText('Loom & Line')).toBeVisible();
});
for (const role of ['Rider', 'Seller'])
  test(role + ' registration and OTP', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('http://localhost:8081');
    const click = (name: string) =>
      page.getByRole('button', { name, exact: true }).click({ timeout: 15000 });
    const fill = async (fields: Record<string, string>) => {
      for (const [k, v] of Object.entries(fields))
        await page.getByLabel(k, { exact: true }).fill(v, { timeout: 5000 });
    };
    await click('Get started');
    await click('I am a ' + role);
    await click('Create account');
    await fill({
      Name: 'Danish Khan',
      Phone: '03000000401',
      Email: 'dk@example.invalid',
      Password: 'Sample123',
    });
    await click('Continue');
    if (role === 'Rider') {
      await fill({
        CNIC: '0000000000000',
        'Driving licence': 'Sample',
        'Vehicle registration': 'Test',
        Motorcycle: 'Demo',
      });
      for (const text of ['CNIC Front', 'CNIC Back', 'Profile photo']) {
        await click('Attach sample · ' + text);
        await expect(page.getByText('Attached · ' + text)).toBeVisible();
      }
      await click('Continue');
      await fill({
        'Emergency contact': '03000000101',
        'Payout details': 'Sample',
      });
    } else
      await fill({
        Business:
          'Lahore Handcrafted Textile and Fabric Studio for Contemporary Design',
        'Pickup address':
          'A long sample pickup address on the third floor of a building near Main Market, Gulberg, Lahore',
      });
    await page.getByRole('checkbox').click();
    await click('Send verification code');
    await fill({ OTP: '246810' });
    await click('Verify code');
    await fill({ Password: 'Sample123' });
    await click('Sign in');
    await expect(page.getByText(/Welcome, Danish/)).toBeVisible();
    await page.screenshot({ path: 'test-results/registered' + role + '.png' });
    if (role === 'Rider') {
      await expect(page.getByText('Under review')).toBeVisible();
      await expect(page.getByRole('switch')).toHaveCount(0);
    }
  });
test('save and reuse a pickup', async ({ page }) => {
  await sign(page, 'Seller');
  await page.getByRole('tab', { name: 'Profile' }).click();
  await page.getByText('Saved pickups', { exact: true }).click();
  for (const [label, value] of [
    ['Label', 'Studio'],
    ['Address', 'Township, Lahore'],
    ['Pin', '31.44,74.32'],
  ])
    await page.getByLabel(label, { exact: true }).fill(value);
  await page.getByText('Save pickup', { exact: true }).click();
  await expect(page.getByText('Location saved')).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('tab', { name: 'Deliveries' }).click();
  await page.getByRole('button', { name: 'New delivery', exact: true }).click();
  await page.getByRole('combobox', { name: 'Saved pickup' }).click();
  await page.getByText('Studio', { exact: true }).click();
  await expect(page.getByLabel('Pickup address', { exact: true })).toHaveValue(
    'Township, Lahore',
  );
  await expect(page.getByLabel('Pickup pin', { exact: true })).toHaveValue(
    '31.44,74.32',
  );
});
test('admin theme, chart period and metric navigation', async ({ page }) => {
  await page.goto('http://localhost:5173');
  await page.getByLabel('Switch appearance').click();
  await expect(
    page.getByRole('heading', { name: 'Operations sign in' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByLabel('Delivery volume period').selectOption('6');
  await expect(page.getByLabel('Delivery volume period')).toHaveValue('6');
  await page.getByRole('link', { name: /Active deliveries/ }).click();
  await expect(page.getByText('2 records')).toBeVisible();
  await page.getByText('Clear filters').click();
  await expect(page.getByText('24 records')).toBeVisible();
});
test('seller filters stay selected after viewing a delivery', async ({
  page,
}) => {
  await sign(page, 'Seller');
  await page.getByRole('button', { name: 'Active deliveries, 2' }).click();
  await expect(page.getByText('2 matching deliveries')).toBeVisible();
  await page.getByText('S2C-8240', { exact: true }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByText('Status · Active')).toBeVisible();
  await page.getByText('Clear filters').click();
  await expect(page.getByText('Status · All')).toBeVisible();
});
test('welcome, roles and mobile password visibility', async ({ page }) => {
  await page.goto('http://localhost:8081');
  await expect(page.getByText('Get started')).toBeVisible();
  await sizes(page, 'welcome');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByText('Get started').click();
  await page.screenshot({ path: 'test-results/roles.png' });
  await page.getByText('I am a Seller').click();
  await page.getByText('Fill demo account').click();
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute(
    'type',
    'text',
  );
  await page.getByRole('button', { name: 'Hide password' }).click();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute(
    'type',
    'password',
  );
});
test('mobile keyboard sign-in and selection sheet dismissal', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('http://localhost:8081');
  await page.getByRole('button', { name: 'Get started', exact: true }).click();
  await page
    .getByRole('button', { name: 'I am a Seller', exact: true })
    .click();
  const password = page.getByLabel('Password', { exact: true });
  await expect(password).toHaveAttribute('autocomplete', 'current-password');
  await password.press('Enter');
  await expect(page.getByRole('alert')).toHaveText('Enter phone.');
  await page.getByRole('button', { name: 'Fill demo account' }).click();
  await password.press('Enter');
  await expect(page.getByText(/Welcome,/)).toBeVisible();

  await page.getByRole('tab', { name: 'Deliveries' }).click();
  const status = page.getByRole('button', {
    name: 'Status · All',
    exact: true,
  });
  await status.focus();
  await page.keyboard.press('Enter');
  const close = page.getByRole('button', { name: 'Close', exact: true });
  await expect(close).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(close).toHaveCount(0);
  await expect(status).toBeFocused();
});
test('mobile loading indicators expose their busy state', async ({ page }) => {
  await page.goto('http://localhost:8081');
  await page.getByRole('button', { name: /Demo tools/ }).click();
  await page.getByRole('button', { name: 'Gallery', exact: true }).click();
  await expect(
    page.getByRole('progressbar', { name: 'Loading…' }),
  ).toHaveAttribute('aria-busy', 'true');
  const action = page.getByRole('button', { name: 'Loading', exact: true });
  await expect(action).toBeDisabled();
  await expect(action).toHaveAttribute('aria-busy', 'true');
});
test('both mobile roles keep labelled tabs and a clear selection at compact widths', async ({
  page,
}) => {
  await sign(page, 'Seller');
  await page.setViewportSize({ width: 320, height: 660 });
  const sellerNav = page.getByRole('tablist', { name: 'Seller navigation' });
  await expect(sellerNav.getByRole('tab')).toHaveCount(4);
  const payments = sellerNav.getByRole('tab', { name: 'Payments' });
  await payments.press('Enter');
  await expect(payments).toHaveAttribute('aria-selected', 'true');
  await expect(sellerNav.getByRole('tab', { name: 'Home' })).toHaveAttribute(
    'aria-selected',
    'false',
  );
  await sellerNav.getByRole('tab', { name: 'Deliveries' }).click();
  const title = page.getByRole('heading', { name: 'Deliveries', exact: true });
  await expect(title).toBeVisible();
  expect(
    await title.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return range.getClientRects().length;
    }),
  ).toBe(1);
  await expect(
    page.getByRole('button', { name: 'New delivery', exact: true }),
  ).toBeInViewport();

  await sign(page, 'Rider');
  await page.setViewportSize({ width: 320, height: 660 });
  const riderNav = page.getByRole('tablist', { name: 'Rider navigation' });
  await expect(riderNav.getByRole('tab')).toHaveCount(5);
  const cash = riderNav.getByRole('tab', { name: 'Cash' });
  await cash.press('Enter');
  await expect(cash).toHaveAttribute('aria-selected', 'true');
  for (const tab of await riderNav.getByRole('tab').all()) {
    await expect(tab).toBeInViewport();
    expect((await tab.boundingBox())?.height).toBeGreaterThanOrEqual(48);
  }
  await riderNav.getByRole('tab', { name: 'Deliveries' }).click();
  for (const name of ['All', 'Active', 'Pending', 'Completed', 'Failed']) {
    const filter = page.getByRole('button', { name, exact: true });
    await expect(filter).toBeInViewport({ ratio: 1 });
    expect((await filter.boundingBox())?.height).toBeGreaterThanOrEqual(48);
  }
  const completed = page.getByRole('button', {
    name: 'Completed',
    exact: true,
  });
  await completed.press('Enter');
  await expect(completed).toHaveAttribute('aria-pressed', 'true');
});
test('admin drawer closes on escape and desktop resize', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('http://localhost:5173');
  await page.getByRole('button', { name: 'Sign in' }).click();
  const menu = page.getByRole('button', { name: 'Navigation', exact: true });
  await menu.click();
  await page.keyboard.press('Escape');
  await expect(menu).toBeEnabled();
  await menu.click();
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.locator('main')).not.toHaveAttribute('inert', '');
  await page
    .getByRole('link', { name: 'Live operations', exact: true })
    .last()
    .click();
  await expect(
    page.getByRole('heading', { name: 'Live Operations', exact: true }),
  ).toBeVisible();
});

test('inspect active trips and switch filters without losing the search', async ({
  page,
}) => {
  await sign(page, 'Seller');
  await expect(page.getByText('2 active deliveries')).toBeVisible();
  await page
    .getByRole('button', { name: 'View all', exact: true })
    .first()
    .click();
  await expect(page.getByText('2 matching deliveries')).toBeVisible();
  const search = page.getByLabel('Search deliveries', { exact: true });
  await search.fill('8240');
  await page.getByRole('button', { name: 'Active', exact: true }).click();
  await expect(search).toHaveValue('8240');
  await expect(page.getByText('S2C-8240', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(page.getByText('2 matching deliveries')).toBeVisible();
});

test('review settlement details and revisit a completed booking step', async ({
  page,
}) => {
  await sign(page, 'Seller');
  await page.getByRole('tab', { name: 'Payments' }).click();
  await page.getByText('Breakdown', { exact: true }).click();
  await expect(
    page.getByText('Failed settlements', { exact: true }),
  ).toBeVisible();
  await page.getByText('Hide details', { exact: true }).click();
  await expect(
    page.getByText('Failed settlements', { exact: true }),
  ).toHaveCount(0);
  await page.getByRole('tab', { name: 'Deliveries' }).click();
  await page.getByRole('button', { name: 'New delivery', exact: true }).click();
  const next = page.getByRole('button', { name: 'Continue', exact: true });
  await next.click();
  const customer = page.getByLabel('Customer name', { exact: true });
  await customer.fill('Sample customer');
  await page.getByRole('button', { name: 'Step 1, Pickup, completed' }).click();
  await next.click();
  await expect(customer).toHaveValue('Sample customer');
});
