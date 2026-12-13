import {
  Account,
  Job,
  Fields,
  Quote,
  Snapshot,
  Call,
  defaults,
  prices,
  phone,
  active,
  date,
  point,
  stages,
  Issue,
  Notice,
  Stage,
} from './contracts';
import { move, dispatch, candidates } from './dispatch';
export const demo = {
  Seller: '03000000001',
  Rider: '03000000002',
  Admin: '03000000003',
  password: 'Lahore26',
  otp: '246810',
};
const base = {
  'Pickup address': 'Liberty Market, Gulberg',
  'Pickup pin': '31.5101,74.344',
  'Destination pin': '31.487,74.323',
  'Contact person': 'Maha Ali',
  'Contact number': demo.Seller,
  'Customer phone': '03000000000',
  Category: 'Clothing',
  Weight: '1.5',
  Service: 'Instant',
  Payment: 'COD',
  'Payment method': 'Demo balance',
  Description: 'Cotton shirts',
  'Declared value': '3200',
};
const names = [
  'Hira Shah',
  'Saad Malik',
  'Nimra Khan',
  'Hassan Ali',
  'Areeba Mir',
  'Zain Raza',
];
const areas = [
  'Model Town',
  'DHA Phase 5',
  'Garden Town',
  'Johar Town',
  'Faisal Town',
  'Cantt',
];
function fixture(i: number, status: Stage, now: number): Job {
  const created = now - (i * i * 81000 + 900000);
  const delivered = status === 'Delivered';
  return {
    id: 'S2C-' + (8240 - i),
    owner: 'Seller',
    business: 'Loom & Line',
    fields: {
      ...base,
      'Customer name': names[i % 6],
      'Delivery address': 12 + i + ' Block B, ' + areas[i % 6],
    },
    cod: 320000 + i * 10000,
    cash: delivered
      ? ['Collected', 'Reconciled', 'Settled', 'Failed'][i % 4]
      : 'Pending',
    quote: {
      id: 'sample',
      km: 6.4,
      fee: 29000,
      minutes: 28,
      expires: 0,
      earnings: 20300,
    },
    status,
    created,
    start: created,
    history: stages
      .slice(4, Math.min(stages.indexOf(status), 10))
      .concat(status)
      .map((s, k) => ({
        status: s,
        at: Math.min(now, created + 12 * 1000 + (i % 6) * 1000 + k * 90000),
      })),
    token: i ? 'sample-' + i : 'lahore-demo',
    rider: i < 3 ? 'r4' : 'Rider',
    paid: true,
    updated: now,
    location: { latitude: 31.5, longitude: 74.334 },
    payout: i % 2 ? 'Pending' : 'Paid',
  };
}
function seed(now: number) {
  const users: Account[] = [
    'Maha Ali',
    'Ali Raza',
    'Zara Khan',
    'Bilal Shah',
    'Hamza Malik',
    'Usman Ali',
    'Sana Noor',
    'Omar Javed',
    'Danish Mir',
  ].map((name, i) => ({
    id: ['Seller', 'Rider', 'Admin'][i] || 'r' + i,
    name,
    role: i === 0 ? 'Seller' : i === 2 ? 'Admin' : 'Rider',
    business: i ? '' : 'Loom & Line',
    status: i === 6 ? 'Under review' : 'Approved',
    online: i > 2 && i !== 6,
    phone: '0300000000' + (i + 1),
    profile: {
      vehicle: 'Motorcycle',
      pin: (31.5101 + i * 0.001).toFixed(4) + ',74.344',
      updated: String(now),
      Rating: '4.9',
      'Pickup address': base['Pickup address'],
      'Pickup pin': base['Pickup pin'],
    },
  }));
  const jobs = Array.from({ length: 24 }, (_, i) =>
    fixture(
      i,
      (['Out for delivery', 'Parcel collected', 'Failed delivery'] as Stage[])[
        i
      ] || 'Delivered',
      now,
    ),
  );
  jobs[1].rider = 'r5';
  jobs[2].rider = 'r7';
  jobs[4].deposit = 'Pending';
  jobs[4].cash = 'Deposit pending';
  return {
    users,
    jobs,
    issues: [
      {
        id: 'Case 41',
        owner: 'Seller',
        fields: {
          Type: 'Damaged parcel',
          Details: 'Outer wrapping torn. Please review the handover.',
        },
        status: 'Open',
      },
    ] as Issue[],
    settings: { ...defaults },
    pricing: { ...prices },
    scenario: 'Success',
    audit: ['Demo workspace initialized'],
    notices: [] as (Notice & { owner: string })[],
  };
}
export interface Persistence {
  read: () => Promise<string | null>;
  write: (s: string) => Promise<void>;
}
export function createMock(storage?: Persistence, clock = Date.now) {
  let db = seed(clock()),
    session = '',
    counter = 0,
    otp = '',
    until = 0;
  const passwords = new Map<string, string>(),
    quotes = new Map<string, Quote>(),
    bookings = new Map<string, string>();
  const ready = storage?.read().then((raw) => {
    if (raw) {
      const saved = JSON.parse(raw);
      Object.assign(db.settings, saved.settings);
      Object.assign(db.pricing, saved.pricing);
      db.scenario = saved.scenario || 'Success';
      for (const u of db.users)
        u.profile.Theme = saved.themes?.[u.id] || 'System';
    }
  });
  const save = () =>
    storage?.write(
      JSON.stringify({
        pricing: db.pricing,
        settings: db.settings,
        scenario: db.scenario,
        themes: Object.fromEntries(
          db.users
            .filter(
              (u) => u.id === 'Seller' || u.id === 'Rider' || u.id === 'Admin',
            )
            .map((u) => [u.id, u.profile.Theme]),
        ),
      }),
    );
  function notify(owner: string, message: string, job?: string) {
    db.notices.unshift({
      owner,
      id: String(++counter),
      message,
      job,
      read: false,
    });
  }
  const change = (j: Job, status: Stage) => {
    move(j, status, clock());
    notify(j.owner, status, j.id);
    if (j.rider) notify(j.rider, status, j.id);
  };
  function tick() {
    const now = clock();
    for (const u of db.users) if (u.online) u.profile.updated = String(now);
    for (const j of db.jobs) {
      const before = j.status;
      if (
        j.owner === session &&
        j.id.startsWith('S2C-9') &&
        active(j) &&
        db.scenario === 'Success'
      ) {
        const index = stages.indexOf(j.status);
        if (
          index >= 4 &&
          index <= 9 &&
          now - j.history[j.history.length - 1].at >= 18000
        ) {
          if (index === 9) {
            j.cash = j.cod ? 'Collected' : 'Prepaid';
            j.payout = 'Pending';
          }
          change(j, stages[index + 1]);
        }
      }
      if (
        j.batch?.length &&
        now >= j.start + 3500 &&
        ['Success', 'Concurrent acceptance'].includes(db.scenario) &&
        j.owner === session &&
        now < (j.expires || 0)
      ) {
        const winner = candidates(j, db.users, db.jobs, db.settings, now).find(
          (c) => j.batch?.includes(c.id),
        );
        if (winner) {
          j.rider = winner.id;
          change(j, 'Rider assigned');
        }
      }
      if (j.batch?.includes(session) && now >= (j.expires || 0))
        notify(session, 'Request expired');
      if (db.scenario === 'Rejection' && now >= j.start + 2000) j.batch = [];
      dispatch(j, db.users, db.jobs, db.settings, now, db.scenario);
      if (before !== j.status && j.status === 'No rider available')
        notify(j.owner, j.status, j.id);
      if (active(j)) {
        const a = point(j.fields['Pickup pin']),
          b = point(j.fields['Destination pin']);
        const ratio =
          j.status === 'Out for delivery'
            ? 0.4 + (now % 120000) / 300000
            : j.status === 'Arrived at destination'
              ? 1
              : 0;
        if (a && b) {
          j.location = {
            latitude: a.latitude + (b.latitude - a.latitude) * ratio,
            longitude: a.longitude + (b.longitude - a.longitude) * ratio,
          };
          j.updated = now;
        }
      }
    }
  }
  function execute(route: string, d: Fields) {
    const now = clock(),
      { users, jobs, scenario, settings, pricing } = db;
    const me = users.find((u) => u.id === session);
    if (route === 'demo/reset') {
      db = seed(now);
      passwords.clear();
      quotes.clear();
      bookings.clear();
      session = '';
      otp = '';
      return;
    }
    if (route === 'demo/scenario') {
      db.scenario = d.value;
      if (
        me?.role === 'Rider' &&
        [
          'Approved',
          'Rejected',
          'Suspended',
          'Incomplete',
          'Under review',
        ].includes(d.value)
      ) {
        me.status = d.value;
        me.online = false;
        for (const x of jobs) x.batch = x.batch?.filter((id) => id !== session);
        db.scenario = 'Success';
        notify(me.id, 'Verification · ' + d.value);
      }
      return;
    }
    if (scenario === 'Network failure' && route !== 'auth/logout')
      throw Error('Network unavailable. Switch scenario and retry.');
    if (route === 'auth/logout') {
      if (me) me.online = false;
      session = '';
      return;
    }
    if (route.startsWith('auth/') && route !== 'auth/delete') {
      const user = users.find((u) => u.phone === d.Phone && u.role === d.Role);
      if (!phone(d.Phone || ''))
        throw Error('Enter a Pakistani mobile number.');
      if (route === 'auth/login') {
        if (!user || d.Password !== (passwords.get(user.id) || demo.password))
          throw Error('Check your phone, role and password.');
        session = user.id;
        return {};
      }
      if (route === 'auth/otp') {
        otp = d.Phone + d.Role;
        until = now + 120000;
        return;
      }
      if (now >= until || scenario === 'Expired OTP')
        throw Error('Code expired. Request another code.');
      if (otp !== d.Phone + d.Role || d.OTP !== demo.otp)
        throw Error('Incorrect verification code.');
      if (d.Password?.length < 8) throw Error('Use 8 or more characters.');
      if (route === 'auth/reset') {
        if (!user) throw Error('Account unavailable.');
        passwords.set(user.id, d.Password);
        otp = '';
        return;
      }
      if (user) throw Error('This account exists. Sign in instead.');
      if (!['Seller', 'Rider'].includes(d.Role) || !d.Name || d.Terms !== 'Yes')
        throw Error('Complete your profile and accept the terms.');
      const id = 'member' + ++counter;
      users.push({
        id,
        name: d.Name,
        role: d.Role as Account['role'],
        phone: d.Phone,
        business: d.Business || '',
        online: false,
        status: d.Role === 'Seller' ? 'Approved' : 'Under review',
        profile: {
          Email: d.Email,
          vehicle: 'Motorcycle',
          'Pickup address': d['Pickup address'],
          'Pickup pin': base['Pickup pin'],
          Documents: 'Sample files submitted',
        },
      });
      passwords.set(id, d.Password);
      otp = '';
      return;
    }
    tick();
    const j = jobs.find((x) => x.id === d.id);
    if (route === 'tracking/view' || (route === 'support/report' && d.token)) {
      if (d.token === 'expired')
        throw Error('This link has expired. Ask the seller for a new one.');
      if (d.token === 'unavailable')
        throw Error('Tracking temporarily unavailable. Please retry.');
      const x = jobs.find((x) => x.token === d.token);
      if (!x)
        throw Error('Invalid tracking link. Check the link from your seller.');
      if (route === 'tracking/view')
        return {
          business: x.business,
          status: x.status,
          history: x.history,
          cod: x.cod,
          updated: x.updated,
          location: active(x) ? x.location : undefined,
          eta: active(x) ? now + 18 * 60000 : undefined,
          rider: users.find((u) => u.id === x.rider)?.name.split(' ')[0],
          pickup: point(x.fields['Pickup pin']),
          destination: point(x.fields['Destination pin']),
        };
    }
    if (route === 'support/report' && (d.token || me)) {
      db.issues.push({
        id: 'Case ' + ++counter,
        owner: d.token ? 'Customer' : session,
        fields: { Type: d.Type, Details: d.Details, Delivery: d.id || '' },
        status: 'Open',
      });
      notify(session, 'Support request opened');
      return;
    }
    if (
      route === 'rider/evidence' &&
      ['Front', 'Back', 'Photo'].includes(d.sample)
    ) {
      if (scenario === 'Upload failure') throw Error('Upload failed. Retry.');
      return;
    }
    if (!me) throw Error('Session expired. Sign in again.');
    const admin = me.role === 'Admin',
      rider = me.role === 'Rider';
    if (route === 'account/state') {
      const x = jobs.find((x) => x.batch?.includes(session));
      const offer = x
        ? {
            id: x.id,
            expires: x.expires!,
            km: x.quote.km,
            minutes: x.quote.minutes,
            earnings: x.quote.earnings,
            cod: x.cod,
            service: x.fields.Service,
            category: x.fields.Category,
            weight: x.fields.Weight,
            from: 'Gulberg',
            to: x.fields['Delivery address'].split(',').pop()!,
            pickupKm:
              candidates(x, users, jobs, settings, now).find(
                (c) => c.id === session,
              )?.km || 0,
          }
        : undefined;
      const visible = jobs.filter(
        (x) => admin || (rider ? x.rider === session : x.owner === session),
      );
      return {
        me,
        jobs: admin
          ? visible
          : visible.map((x) => ({ ...x, batch: undefined, tried: undefined })),
        users: admin
          ? users
          : users
              .filter((u) => visible.some((j) => j.rider === u.id))
              .map((u) => ({ ...u, profile: { Rating: u.profile.Rating } })),
        notices: db.notices.filter((n) => n.owner === session || admin),
        issues: db.issues.filter((i) => admin || i.owner === session),
        audit: admin ? db.audit : [],
        settings,
        pricing,
        scenario,
        offer,
      } satisfies Snapshot;
    }
    if (route === 'auth/delete') {
      passwords.delete(me.id);
      users.splice(users.indexOf(me), 1);
      session = '';
      return;
    }
    if (route === 'notification/read') {
      db.notices
        .filter((n) => n.owner === session || admin)
        .forEach((n) => (n.read = true));
      return;
    }
    if (route === 'payment/method') {
      me.profile.Bank = '•••• ' + d.Bank.slice(-4);
      return;
    }
    if (route === 'account/pickup' && me.role === 'Seller') {
      const label = d.label?.trim();
      if (!label || label === 'Primary')
        throw Error('Choose a unique location name.');
      const rest = (me.pickups || []).filter((x) => x.label !== label);
      if (d.action === 'Save') {
        if (!d.address?.trim() || !point(d.pin))
          throw Error('Enter the address and a valid location pin.');
        rest.push({ label, address: d.address, pin: d.pin });
      }
      me.pickups = rest;
      return;
    }
    if (route === 'account/profile') {
      for (const k of [
        'Theme',
        'Push',
        'Email',
        'Pickup pin',
        'Pickup address',
        'Motorcycle',
        'Vehicle registration',
      ])
        if (k in d) me.profile[k] = d[k];
      if (d.Name) me.name = d.Name;
      if (d.Business) me.business = d.Business;
      return;
    }
    if (route === 'rider/evidence') {
      if (scenario === 'Upload failure') throw Error('Upload failed. Retry.');
      return;
    }
    if (admin && (route === 'admin/update' || route === 'settlement/update')) {
      const u = users.find((x) => x.id === d.id),
        issue = db.issues.find((x) => x.id === d.id);
      if (d.group === 'Pricing' || d.group === 'Assignment Settings') {
        const target = d.group === 'Pricing' ? pricing : settings;
        const values = Object.fromEntries(
          Object.keys(target).map((k) => [k, Number(d[k])]),
        );
        if (
          Object.values(values).some((v) => !Number.isFinite(v) || v < 0) ||
          (d.group === 'Assignment Settings' &&
            (!(
              values['Initial km'] < values['Second km'] &&
              values['Second km'] < values['Third km']
            ) ||
              Object.values(values).some((v) => !Number.isInteger(v)) ||
              !values['Batch size'] ||
              !values['Response seconds'] ||
              values['Manual reassignment'] > 1 ||
              !values['Initial km'] ||
              !values['Freshness seconds'] ||
              values['Maximum seconds'] < values['Response seconds'])) ||
          values['Rider percent'] > 100
        )
          throw Error(
            'Check numbers, batch size, duration and increasing radii.',
          );
        Object.assign(target, values);
      } else if (u) {
        u.status = d.action;
        u.online = false;
        notify(u.id, 'Account ' + u.status);
      } else if (issue) {
        issue.status = d.action;
        Object.assign(issue.fields, d);
      } else if (j) {
        if (d.action === 'Reassign') {
          if (
            ![
              'Rider assigned',
              'Travelling to pickup',
              'No rider available',
              'Searching for rider',
            ].includes(j.status) ||
            !settings['Manual reassignment'] ||
            !candidates(
              { ...j, radius: settings['Third km'] },
              users,
              jobs,
              settings,
              now,
            ).some((c) => c.id === d.rider)
          )
            throw Error('Choose an eligible available rider.');
          if (j.rider) notify(j.rider, 'Assignment revoked');
          j.rider = d.rider;
          change(j, 'Rider assigned');
        } else if (d.action === 'Verify deposit' && j.deposit === 'Pending') {
          j.deposit = 'Verified';
          j.cash = 'Reconciled';
        } else if (
          d.action === 'Settle' &&
          ['Failed', 'Reconciled'].includes(j.cash)
        ) {
          j.cash = scenario === 'Settlement failure' ? 'Failed' : 'Settled';
          notify(j.owner, 'Settlement ' + j.cash, j.id);
        } else if (d.action === 'Pay rider' && j.payout === 'Pending')
          j.payout = 'Paid';
        else throw Error('Refresh the record and try again.');
      }
      db.audit.unshift(
        date(now) + ' · ' + (d.group || d.id) + ' · ' + (d.action || 'Updated'),
      );
      return;
    }
    if (me.status !== 'Approved')
      throw Error('Account ' + me.status + '. Approval required.');
    if (route === 'rider/availability' && rider) {
      me.online = d.online === 'true';
      me.profile.updated = String(now);
      me.profile.pin = '31.511,74.344';
      if (
        me.online &&
        !jobs.some(
          (x) =>
            (x.rider === session && active(x)) || x.batch?.includes(session),
        )
      ) {
        const x = fixture(0, 'Searching for rider', now);
        x.id = 'Offer-' + ++counter;
        x.token = x.id;
        x.created = now;
        x.start = now;
        x.history = [];
        x.rider = undefined;
        jobs.unshift(x);
        tick();
        if (x.batch?.includes(session)) notify(session, 'New delivery request');
      }
      if (!me.online)
        for (const x of jobs) x.batch = x.batch?.filter((id) => id !== session);
      return;
    }
    if (route === 'assignment/respond' && rider && j) {
      if (j.rider === session) return;
      if (j.rider) throw Error('Assigned to another rider.');
      if (!j.batch?.includes(session) || now >= Number(j.expires))
        throw Error('Request expired or withdrawn.');
      if (d.action === 'Decline' || scenario === 'Rejection') {
        j.batch = j.batch.filter((id) => id !== session);
        if (d.action !== 'Decline')
          throw Error('Request declined in simulation.');
        return;
      }
      if (
        !candidates(j, users, jobs, settings, now).some((c) => c.id === session)
      )
        throw Error('No longer eligible.');
      if (scenario === 'Timeout') {
        j.batch = [];
        throw Error('Request expired.');
      }
      if (scenario === 'Concurrent acceptance') {
        const other = j.batch.find((id) => id !== session);
        if (other) {
          j.rider = other;
          change(j, 'Rider assigned');
          throw Error('Assigned to another rider.');
        }
      }
      if (scenario === 'Revoked') {
        j.batch = [];
        throw Error('Assignment revoked.');
      }
      j.rider = session;
      change(j, 'Rider assigned');
      return;
    }
    if (
      route === 'cod/deposit' &&
      j?.rider === session &&
      j.cash === 'Collected'
    ) {
      j.deposit = 'Pending';
      j.cash = 'Deposit pending';
      return;
    }
    if (route === 'delivery/update' && j && j.rider === session && rider) {
      const i = stages.indexOf(j.status);
      if (d.action === 'Fail' && i >= 7 && i <= 9 && d.Reason) {
        change(j, 'Failed delivery');
        j.fields.Reason = d.Reason;
        return;
      }
      if (i < 4 || i > 12 || i === 10) throw Error('Refresh this delivery.');
      if (i === 6 && (d.Code !== demo.otp || !d.Evidence))
        throw Error('Verify pickup code and attach condition evidence.');
      if (i === 9 && (d.Code !== demo.otp || (j.cod && d.Collected !== 'Yes')))
        throw Error('Confirm collection and verify customer code.');
      if (i === 9) {
        j.cash = j.cod ? 'Collected' : 'Prepaid';
        j.payout = 'Pending';
      }
      change(j, stages[i + 1]);
      return;
    }
    if (me.role !== 'Seller') throw Error('Action unavailable.');
    if (route === 'pricing/quote') {
      const roadSamples: Record<string, number> = {
        'model town': 6.4,
        'johar town': 11.1,
        'garden town': 4.3,
        'dha phase 5': 9.7,
      };
      const km =
          Object.entries(roadSamples).find(([area]) =>
            d['Delivery address']?.toLowerCase().includes(area),
          )?.[1] ?? 6.4,
        fee = Math.round(
          100 *
            Math.max(
              pricing['Minimum PKR'],
              pricing['Base PKR'] +
                km * pricing['Per km PKR'] +
                (d.Service === 'Instant'
                  ? pricing['Instant PKR']
                  : pricing['Same-day PKR']),
            ),
        );
      const quote = {
        km,
        fee,
        id: 'Q' + ++counter,
        minutes: d.Service === 'Instant' ? 28 : 180,
        earnings: Math.round((fee * pricing['Rider percent']) / 100),
        expires: now + (scenario === 'Expired quote' ? 0 : 120000),
      };
      quotes.set(quote.id, quote);
      return quote;
    }
    if (route === 'delivery/book') {
      if (bookings.has(d.quote)) return { id: bookings.get(d.quote) };
      const quote = quotes.get(d.quote);
      if (!quote || now >= quote.expires)
        throw Error('Quote expired. Go back for a new quote.');
      if (scenario === 'Payment failure')
        throw Error('Payment declined. No booking created.');
      if (d.replacing) {
        const old = jobs.find(
          (x) => x.id === d.replacing && x.owner === session,
        );
        if (!old || old.status !== 'No rider available')
          throw Error('Check original delivery before switching.');
        change(old, 'Cancelled');
      }
      const id = 'S2C-' + (9000 + ++counter),
        scheduled = d.Service === 'Same-day';
      const x: Job = {
        id,
        owner: session,
        business: me.business,
        fields: d,
        cod:
          d.Payment === 'COD' ? Math.round(Number(d['COD amount']) * 100) : 0,
        cash: d.Payment === 'COD' ? 'Pending' : 'Prepaid',
        quote,
        created: now,
        start:
          now + (scheduled ? settings['Dispatch delay seconds'] * 1000 : 0),
        status: scheduled ? 'Scheduled' : 'Searching for rider',
        history: [],
        token: 'demo-' + id,
        paid: true,
      };
      change(x, x.status);
      jobs.unshift(x);
      bookings.set(d.quote, id);
      tick();
      return { id };
    }
    if (j && j.owner === session) {
      if (
        route === 'delivery/update' &&
        d.action === 'Cancel' &&
        stages.indexOf(j.status) < 5
      ) {
        change(j, 'Cancelled');
        return;
      }
      if (route === 'assignment/retry' && j.status === 'No rider available') {
        j.tried = [];
        j.radius = 0;
        j.start = now;
        change(j, 'Searching for rider');
        return;
      }
    }
    throw Error('Action unavailable. Refresh and retry.');
  }
  const call: Call = async (route, data, signal) => {
    await ready;
    if (signal?.aborted) throw Error('Cancelled');
    const result = execute(route, (data || {}) as Fields);
    if (
      [
        'demo/reset',
        'demo/scenario',
        'account/profile',
        'admin/update',
      ].includes(route)
    )
      await save();
    return result === undefined ? result : JSON.parse(JSON.stringify(result));
  };
  return call;
}
