import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMock, demo } from '../packages/shared/mock';
import {
  money,
  phone,
  remaining,
  Role,
  services,
  Call,
} from '../packages/shared';
import { light, dark } from '../packages/design-tokens';
const login = (call: Call, Role: Role) =>
  call('auth/login', { Role, Phone: demo[Role], Password: demo.password });
async function rider(scenario = 'Success') {
  let now = Date.now();
  const call = createMock(undefined, () => now);
  await login(call, 'Rider');
  await call('demo/scenario', { value: scenario });
  await call('rider/availability', { online: 'true' });
  const snapshot = () => call('account/state', undefined);
  const offer = (await snapshot()).offer!;
  return {
    call,
    offer,
    snapshot,
    advance: (n: number) => {
      now += n;
    },
  };
}
test('registration, OTP, duplicate, role gate and logout', async () => {
  const call = createMock(),
    d = {
      Name: 'Arif',
      Phone: '03000000123',
      Role: 'Rider',
      Password: 'sample123',
      Terms: 'Yes',
      OTP: demo.otp,
    };
  await assert.rejects(call('account/state', undefined));
  await call('auth/otp', d);
  await assert.rejects(call('auth/register', { ...d, OTP: '123456' }));
  await call('auth/register', d);
  await call('auth/otp', d);
  await assert.rejects(call('auth/register', d));
  await assert.rejects(call('auth/login', { ...d, Role: 'Seller' }));
  await call('auth/login', d);
  await assert.rejects(call('rider/availability', { online: 'true' }));
  await assert.rejects(call('admin/update', {}));
  await call('auth/logout', undefined);
  await assert.rejects(call('account/state', undefined));
});
test('incoming offer hides PII, acceptance and gated delivery transitions', async () => {
  const { call, offer, snapshot } = await rider(),
    id = offer.id;
  assert(
    !JSON.stringify(offer).includes('03000000000') && !('fields' in offer),
  );
  assert(!(await snapshot()).jobs.some((j) => j.id === id));
  await call('assignment/respond', { id, action: 'Accept' });
  await call('assignment/respond', { id, action: 'Accept' });
  assert(!(await snapshot()).offer);
  const next = () => call('delivery/update', { id, action: 'Next' });
  await next();
  await next();
  await assert.rejects(next());
  await call('delivery/update', { id, Code: demo.otp, Evidence: 'sample' });
  await next();
  await next();
  await assert.rejects(next());
  await call('delivery/update', { id, Code: demo.otp, Collected: 'Yes' });
  await assert.rejects(next());
  assert.equal((await snapshot()).jobs[0].cash, 'Collected');
  await call('cod/deposit', { id });
  await assert.rejects(call('cod/deposit', { id }));
  assert.equal((await snapshot()).jobs[0].cash, 'Deposit pending');
});
test('concurrent winner and authoritative refresh', async () => {
  const { call, offer, snapshot } = await rider('Concurrent acceptance');
  await assert.rejects(
    call('assignment/respond', { id: offer.id, action: 'Accept' }),
    /another rider/,
  );
  assert.equal((await snapshot()).offer, undefined);
  assert(!(await snapshot()).jobs.some((j) => j.id === offer.id));
});
test('rejection removes request', async () => {
  const { call, offer, snapshot } = await rider();
  await call('assignment/respond', { id: offer.id, action: 'Decline' });
  assert(!(await snapshot()).offer);
});
test('countdown and service expiry', async () => {
  const { call, offer, snapshot, advance } = await rider();
  assert.equal(remaining(offer.expires, offer.expires - 1), 1);
  advance(21000);
  await assert.rejects(
    call('assignment/respond', { id: offer.id, action: 'Accept' }),
  );
  assert(!(await snapshot()).offer);
});
test('quote, payment failure, idempotent booking, no rider, retry and scheduled dispatch', async () => {
  let now = Date.now();
  const call = createMock(undefined, () => now);
  await login(call, 'Seller');
  const f = {
    Service: 'Instant',
    'Pickup pin': '31.5101,74.344',
    Weight: '2',
    Payment: 'COD',
    'COD amount': '500',
  };
  const q = await call('pricing/quote', f);
  assert.equal(money(q.fee), 'PKR 290');
  const book = () => call('delivery/book', { ...f, quote: q.id });
  const scenario = (value: string) => call('demo/scenario', { value });
  await scenario('Payment failure');
  await assert.rejects(book());
  await scenario('No rider');
  const { id } = await book();
  assert.equal((await book()).id, id);
  const job = async () => (await call('account/state', undefined)).jobs[0];
  assert.equal((await job()).status, 'No rider available');
  await scenario('Success');
  await call('assignment/retry', { id });
  assert.equal((await job()).status, 'Searching for rider');
  now += 4000;
  assert.equal((await job()).status, 'Rider assigned');
  await call('delivery/book', {
    ...f,
    Service: 'Same-day',
    quote: (await call('pricing/quote', { Service: 'Same-day' })).id,
  });
  assert.equal((await job()).status, 'Scheduled');
  now += 16000;
  assert.equal((await job()).status, 'Searching for rider');
});
test('payments and settlement history', async () => {
  const call = createMock();
  await login(call, 'Admin');
  const id = 'S2C-8236';
  await call('admin/update', { id, action: 'Verify deposit' });
  await call('settlement/update', { id, action: 'Settle' });
  assert.equal(
    (await call('account/state', undefined)).jobs[4].cash,
    'Settled',
  );
  await assert.rejects(call('settlement/update', { id, action: 'Settle' }));
});
test('only demonstration preferences persist', async () => {
  let saved = '';
  const storage = {
    read: async () => saved,
    write: async (s: string) => {
      saved = s;
    },
  };
  const a = createMock(storage);
  await login(a, 'Seller');
  await a('account/profile', { Theme: 'Dark', Name: 'secret' });
  assert(!saved.includes('secret'));
  const b = createMock(storage);
  await login(b, 'Seller');
  assert.equal((await b('account/state', undefined)).me.profile.Theme, 'Dark');
});
test('tracking privacy, invalid link, fail closed without API', async () => {
  const call = createMock(),
    view = await call('tracking/view', { token: 'lahore-demo' });
  assert(!('id' in view || 'fields' in view || 'cash' in view));
  await assert.rejects(call('tracking/view', { token: 'bad' }));
  await assert.rejects(login(services({ mock: false }).call, 'Admin'));
});
test('Pakistan formats', () => {
  assert.equal(money(123450), 'PKR 1,234.50');
  assert(phone('+92 300 0000001'));
  assert(!phone('01'));
});
function luminance(s: string) {
  return [0, 1, 2].reduce((n, i) => {
    const v = parseInt(s.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return (
      n +
      [0.2126, 0.7152, 0.0722][i] *
        (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    );
  }, 0);
}
test('foreground contrast in both palettes', () => {
  for (const c of [light, dark])
    for (const [fg, bg, min] of [
      [c.text, c.bg, 4.5],
      [c.textSecondary, c.bg, 4.5],
      [c.text, c.primaryTintBg, 4.5],
      [c.white, c.blackCard, 4.5],
      [c.danger, c.bg, 4.5],
      [c.primaryPressed, c.bg, 3.0],
    ] as const) {
      const a = luminance(fg),
        b = luminance(bg);
      assert(
        (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= min,
        fg + ' ' + bg,
      );
    }
});
test('batch size, stale locations and expansion', async () => {
  const { dispatch } = await import('../packages/shared/dispatch');
  const call = createMock();
  await login(call, 'Admin');
  const { jobs, users, settings } = await call('account/state', undefined),
    now = Date.now();
  const job = {
    ...jobs[0],
    rider: undefined,
    status: 'Searching for rider' as const,
    start: now,
    batch: [] as string[],
    tried: [] as string[],
    radius: 0,
  };
  const online = users.filter((u) => u.online);
  online[0].profile.updated = '0';
  online[1].profile.pin = '31.54,74.344';
  dispatch(job, users, [], settings, now, 'Success');
  assert.equal(job.batch.length, 3);
  assert(!job.batch.includes(online[0].id));
  dispatch(job, users, [], settings, now + 21000, 'Success');
  assert.equal(job.radius, 5);
  assert.deepEqual(job.batch, [online[1].id]);
});
test('recovery after disconnected session retrieves the current assignment', async () => {
  const { call, offer, snapshot } = await rider();
  await call('assignment/respond', { action: 'Accept', id: offer.id });
  await call('demo/scenario', { value: 'Network failure' });
  await assert.rejects(snapshot());
  await call('demo/scenario', { value: 'Success' });
  assert.equal((await snapshot()).jobs[0].status, 'Rider assigned');
});
