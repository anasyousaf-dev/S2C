import { City } from './City';
import { Stops } from './TripTools';
import { ActiveTrips } from './ActiveTrips';
import { balances } from './balances';
import { SellerSummary, matches, groups } from './Overview';
import {
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Receipt,
  Timer,
  PackageOpen,
  RadioTower,
  Phone,
  Eye,
  EyeOff,
  Navigation,
  Wallet,
  CircleCheck,
} from 'lucide-react-native';
import { availability } from './native';
import React, { useState, useEffect } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  Linking,
  Share,
  View,
  useWindowDimensions,
} from 'react-native';
import { Job, active, money, date, stages, remaining, demo } from '@s2c/shared';
import {
  get,
  refresh,
  useApp,
  api,
  mock,
  go,
  field,
  patch,
  run,
  openJob,
  startBooking,
} from './store';
import {
  H,
  Card,
  T,
  B,
  Panel,
  Row,
  Toggle,
  Timeline,
  Badge,
  Form,
  Select,
  Input,
  Sheet,
  Sub,
  useTheme,
} from './ui';
import RouteMap from './RouteMap';
export function Stats({ items }: { items: [string, string | number][] }) {
  const { width, fontScale } = useWindowDimensions();
  const c = useTheme();
  return (
    <View
      style={{
        borderRadius: 20,
        backgroundColor: c.surface,
        padding: 8,
        flexDirection: 'row',
        flexWrap: 'wrap',
      }}
    >
      {items.map(([label, value]) => (
        <View
          key={label}
          style={{
            padding: 12,
            gap: 4,
            flexGrow: 1,
            flexBasis: width / fontScale < 340 ? '100%' : '50%',
          }}
        >
          <Sub>{label}</Sub>
          <T bold size={20}>
            {value}
          </T>
        </View>
      ))}
    </View>
  );
}
export function OfferActions() {
  const { data, busy } = useApp(),
    o = data!.offer!,
    c = useTheme();
  const [seconds, set] = useState(remaining(o.expires));
  useEffect(() => {
    const t = setInterval(() => set(remaining(o.expires)), 400);
    return () => clearInterval(t);
  }, [o.expires]);
  const respond = (action: string) =>
    run(async () => {
      await api.call('assignment/respond', { action, id: o.id });
      if (action === 'Accept') {
        await refresh();
        if (
          get().data?.jobs.some(
            (j) => j.id === o.id && active(j) && j.rider === data!.me.id,
          )
        )
          openJob(o.id);
        else throw Error('Assignment not confirmed. Check your deliveries.');
      }
    });
  return (
    <View
      style={{
        width: '100%',
        maxWidth: 580,
        alignSelf: 'center',
        paddingHorizontal: 16,
        paddingVertical: 8,
        gap: 8,
        backgroundColor: c.surface,
      }}
    >
      <Row>
        <T size={15} color={c.muted}>
          Stop safely first
        </T>
        <T color={seconds <= 5 ? c.error : c.warning} size={18} bold>
          {seconds ? seconds + 's left' : 'Expired'}
        </T>
      </Row>
      <Row>
        <View style={{ flexGrow: 2, flexBasis: 140 }}>
          <B
            title={busy ? 'Confirming…' : 'Accept'}
            busy={busy}
            disabled={!seconds}
            on={() => respond('Accept')}
          />
        </View>
        <View style={{ flexGrow: 1, flexBasis: 100 }}>
          <B
            kind="outline"
            title="Decline"
            disabled={busy || !seconds}
            on={() => respond('Decline')}
          />
        </View>
      </Row>
    </View>
  );
}
function Offer() {
  const o = useApp().data!.offer!,
    c = useTheme();
  const { height, fontScale } = useWindowDimensions();
  return (
    <>
      {height / fontScale >= 800 && <City scene="route" compact />}
      <Panel>
        <Row>
          <T size={18} bold>
            New request
          </T>
          <Badge value={o.service} />
        </Row>
        <View style={{ gap: 4 }}>
          <Sub>Estimated earnings</Sub>
          <T size={34} bold color={c.accent}>
            {money(o.earnings)}
          </T>
        </View>
        <Stops
          pickup={o.from}
          drop={o.to}
          origin={'Pickup · ' + o.pickupKm.toFixed(1) + ' km away'}
          destination={'Drop-off · ' + o.km + ' km trip'}
        />
        <Row>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Timer color={c.muted} size={18} />
            <Sub>{o.minutes} min</Sub>
          </View>
          <Sub>
            {o.category} · {o.weight} kg
          </Sub>
        </Row>
        <T bold size={17}>
          {o.cod ? 'Collect COD · ' + money(o.cod) : 'Prepaid'}
        </T>
      </Panel>
    </>
  );
}
export function Home() {
  const { me, jobs, offer, settings, scenario } = useApp().data!,
    rider = me.role === 'Rider',
    c = useTheme(),
    ongoing = jobs.filter(active),
    done = jobs.filter((j) => j.status === 'Delivered');
  const { due: outstanding } = balances(done);
  const capacity = settings['COD limit PKR'] * 100 - outstanding;
  const { width, fontScale } = useWindowDimensions();
  const wide = width / fontScale >= 800;
  if (rider && offer)
    return (
      <View
        style={{ gap: 12, width: '100%', maxWidth: 540, alignSelf: 'center' }}
      >
        <Offer key={offer.id} />
        <Sub>Assignment requires confirmation.</Sub>
      </View>
    );
  return (
    <View style={{ flexDirection: wide ? 'row' : 'column', gap: 20 }}>
      <View style={{ gap: 12, ...(wide ? { flex: 1 } : {}) }}>
        {rider ? (
          <>
            <Row>
              <T size={19} bold>
                Welcome, {me.name.split(' ')[0]}
              </T>
              <Badge value={me.status} />
            </Row>
            {!ongoing.length && <City scene="rider" />}
            <View
              style={{
                marginTop: mock && !ongoing.length ? -24 : 0,
                backgroundColor: c.surface,
                borderRadius: 26,
                padding: 18,
                gap: 12,
              }}
            >
              <Row>
                <T size={26} bold>
                  {me.online ? 'Online' : 'Offline'}
                </T>
                <RadioTower size={26} color={me.online ? c.accent : c.muted} />
              </Row>
              <Sub>
                Lahore ·{' '}
                {me.profile.pin ? 'Location on file' : 'Location unavailable'}
              </Sub>
              {me.status === 'Approved' && (capacity > 0 || me.online) ? (
                <View
                  style={{
                    backgroundColor: c.tint,
                    borderRadius: 18,
                    paddingHorizontal: 16,
                    paddingVertical: 12,
                  }}
                >
                  <Toggle
                    title={me.online ? 'Go offline' : 'Go online'}
                    value={me.online}
                    on={(v) => run(() => availability(v))}
                  />
                </View>
              ) : (
                <T color={c.warning}>
                  {capacity <= 0
                    ? 'Deposit COD cash to restore capacity.'
                    : 'Approval required before going online.'}
                </T>
              )}
              <Sub>
                {ongoing.length
                  ? 'Finish your active delivery before accepting more.'
                  : me.online
                    ? scenario === 'No rider'
                      ? 'No eligible requests nearby.'
                      : 'Waiting for a new request.'
                    : 'Stop safely before using your phone.'}
              </Sub>
            </View>
            <ActiveTrips jobs={ongoing} rider />
            <H>Work summary</H>
            <View style={{ gap: 12 }}>
              {(['Earnings', 'Cash'] as const).map((page, i) => {
                const Icon = i ? Wallet : CircleCheck;
                return (
                  <Pressable
                    key={page}
                    accessibilityRole="button"
                    onPress={() => go(page, true)}
                    style={({ pressed }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      padding: 16,
                      borderRadius: 20,
                      backgroundColor: pressed ? c.tint : c.surface,
                    })}
                  >
                    <View
                      style={{
                        backgroundColor: c.tint,
                        borderRadius: 16,
                        padding: 12,
                      }}
                    >
                      <Icon size={22} color={c.accent} />
                    </View>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Sub>{i ? 'Outstanding COD' : 'Today’s earnings'}</Sub>
                      <T size={23} bold>
                        {money(i ? outstanding : earnings(done, 1))}
                      </T>
                      <Sub>
                        {i
                          ? money(capacity) + ' available capacity'
                          : done.length + ' completed overall'}
                      </Sub>
                    </View>
                    <ChevronRight size={20} color={c.muted} />
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : (
          <SellerSummary />
        )}
      </View>
      <View style={{ gap: 12, ...(wide ? { flex: 1 } : {}) }}>
        <H>Recent activity</H>
        <List jobs={jobs.filter((j) => !active(j)).slice(0, 3)} />
      </View>
    </View>
  );
}
function earnings(jobs: Job[], days: number) {
  const start = Math.floor((Date.now() + 18000000) / 86400000) - days + 1;
  return jobs
    .filter((j) => ((j.history.at(-1)?.at ?? 0) + 18000000) / 86400000 >= start)
    .reduce((n, j) => n + j.quote.earnings, 0);
}
function List({ jobs }: { jobs: Job[] }) {
  const [limit, set] = useState(8),
    c = useTheme();
  return (
    <>
      {!jobs.length && (
        <View style={{ padding: 24, alignItems: 'center', gap: 12 }}>
          <PackageOpen size={40} color={c.accent} />
          <T bold>No deliveries here yet.</T>
          <Sub>New or matching deliveries will appear here.</Sub>
        </View>
      )}
      {jobs.slice(0, limit).map((j) => (
        <Card key={j.id} j={j} on={() => openJob(j.id)} />
      ))}
      {jobs.length > limit && <B title="Show more" on={() => set(limit + 8)} />}
    </>
  );
}
export function Deliveries() {
  const { query: q, filter: status, data } = useApp();
  const c = useTheme();
  const results = data!.jobs.filter(
    (j) =>
      matches(j, status) &&
      [j.id, j.fields['Customer name'], j.fields['Delivery address']]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  return (
    <>
      <Input
        label="Search deliveries"
        value={q}
        on={(query) => patch({ query })}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ gap: 8 }}
      >
        {['All', ...Object.keys(groups)].map((filter) => {
          const selected = status === filter;
          return (
            <Pressable
              key={filter}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => patch({ filter })}
              style={({ pressed }) => ({
                paddingHorizontal: 16,
                minHeight: 48,
                justifyContent: 'center',
                borderRadius: 24,
                backgroundColor: selected
                  ? c.accent
                  : pressed
                    ? c.tint
                    : c.surface,
              })}
            >
              <T size={15} bold color={selected ? c.onAccent : c.text}>
                {filter}
              </T>
            </Pressable>
          );
        })}
      </ScrollView>
      <Row>
        <T size={15} color={c.muted}>
          {results.length}
          {q || status !== 'All' ? ' matching' : ''}
          {results.length === 1 ? ' delivery' : ' deliveries'}
        </T>
        <Select
          compact
          label="Status"
          value={status}
          values={['All', ...Object.keys(groups), ...stages]}
          on={(filter) => patch({ filter })}
        />
      </Row>
      {(q || status !== 'All') && (
        <B
          kind="secondary"
          title="Clear filters"
          on={() => patch({ query: '', filter: 'All' })}
        />
      )}
      <List key={q + status} jobs={results} />
    </>
  );
}
export function Finance() {
  const { data, page } = useApp(),
    done = data!.jobs.filter((j) => j.status === 'Delivered'),
    earn = page === 'Earnings',
    cash = page === 'Cash';
  const { total, due, pending } = balances(done);
  const [limit, set] = useState(8),
    c = useTheme();
  const [filter, filterBy] = useState('All');
  const [expanded, expand] = useState(false);
  const [hidden, hide] = useState(false),
    [period, choosePeriod] = useState(1);
  const Visibility = hidden ? Eye : EyeOff;
  const amount = (value: number) => (hidden ? '••••••' : money(value));
  const Indicator = expanded ? ChevronUp : ChevronDown;
  const records = earn
    ? done
    : cash
      ? done.filter((j) => j.cod > 0)
      : data!.jobs;
  const status = (j: Job) =>
    earn
      ? j.payout || 'Unavailable'
      : j.cash === 'Failed'
        ? 'Settlement failed'
        : j.cash;
  const visible = records.filter(
    (j) => filter === 'All' || status(j) === filter,
  );
  const payout = (state: string) =>
    done.reduce((s, j) => s + (j.payout === state ? j.quote.earnings : 0), 0);

  return (
    <>
      <Panel hero>
        <Row>
          <T size={17} bold color={c.white}>
            {earn
              ? period === 1
                ? 'Today’s earnings'
                : 'Last ' + period + ' days'
              : cash
                ? 'Outstanding COD'
                : 'Pending COD settlement'}
          </T>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show amounts' : 'Hide amounts'}
            onPress={() => hide(!hidden)}
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: c.white + '19',
            }}
          >
            <Visibility size={21} color={c.white} />
          </Pressable>
        </Row>
        <T color={c.mint} bold size={36}>
          {amount(earn ? earnings(done, period) : cash ? due : pending)}
        </T>
        {earn && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[1, 7, 30].map((day) => (
              <Pressable
                key={day}
                accessibilityRole="button"
                accessibilityState={{ selected: period === day }}
                onPress={() => choosePeriod(day)}
                style={{
                  backgroundColor: day === period ? c.mint : c.white + '16',
                  paddingHorizontal: 12,
                  borderRadius: 24,
                  minHeight: 48,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <T size={15} bold color={day === period ? c.navy : c.white}>
                  {day === 1 ? 'Today' : day + ' days'}
                </T>
              </Pressable>
            ))}
          </View>
        )}
        <T color={c.white} size={15}>
          {earn
            ? 'Excludes cash collected for sellers.'
            : cash
              ? 'Includes deposits awaiting verification.'
              : 'Awaiting settlement · Excludes failed transfers.'}
        </T>
      </Panel>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => expand(!expanded)}
        style={({ pressed }) => ({
          minHeight: 48,
          gap: 8,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 16,
          paddingVertical: 12,
          backgroundColor: pressed ? c.tint : c.surface,
          borderRadius: 16,
        })}
      >
        <View style={{ flex: 1, gap: 4 }}>
          <T bold>
            {earn
              ? 'Pending payouts'
              : cash
                ? 'Available capacity'
                : 'Settled COD'}
          </T>
          <T size={20} bold color={c.accent}>
            {amount(
              earn
                ? payout('Pending')
                : cash
                  ? data!.settings['COD limit PKR'] * 100 - due
                  : total('Settled'),
            )}
          </T>
        </View>
        <T size={14} color={c.accent} bold>
          {expanded ? 'Hide details' : 'Breakdown'}
        </T>
        <Indicator color={c.accent} size={18} />
      </Pressable>
      {expanded && (
        <Stats
          items={
            earn
              ? [
                  ['Last 7 days', amount(earnings(done, 7))],
                  ['Last 30 days', amount(earnings(done, 30))],
                  ['Pending payouts', amount(payout('Pending'))],
                  ['Paid out', amount(payout('Paid'))],
                  ['Completed', done.length],
                ]
              : cash
                ? [
                    [
                      'Total collected',
                      amount(done.reduce((s, j) => s + j.cod, 0)),
                    ],
                    [
                      'Available capacity',
                      amount(data!.settings['COD limit PKR'] * 100 - due),
                    ],
                    ['To deposit', amount(total('Collected'))],
                    ['Pending verification', amount(total('Deposit pending'))],
                    [
                      'Reconciled',
                      amount(
                        total('Reconciled') +
                          total('Settled') +
                          total('Failed'),
                      ),
                    ],
                  ]
                : [
                    [
                      'Total COD collected',
                      amount(done.reduce((s, j) => s + j.cod, 0)),
                    ],
                    ['Reconciled', amount(total('Reconciled'))],
                    ['Settled', amount(total('Settled'))],
                    ['Failed settlements', amount(total('Failed'))],
                    [
                      'Delivery fees paid',
                      amount(
                        data!.jobs.reduce(
                          (s, j) => s + (j.paid ? j.quote.fee : 0),
                          0,
                        ),
                      ),
                    ],
                  ]
          }
        />
      )}
      {!earn && !cash && (
        <B
          title="Bank details"
          kind="outline"
          on={() => {
            patch({ f: {} });
            go('Bank details');
          }}
        />
      )}
      <Row>
        <H>{cash ? 'Deposits' : earn ? 'Payout history' : 'Transactions'}</H>
        <Select
          compact
          label="Status"
          value={filter}
          values={['All', ...new Set(records.map(status))]}
          on={(v) => {
            filterBy(v);
            set(8);
          }}
        />
      </Row>
      {!visible.length && <Sub>No transactions yet.</Sub>}
      {visible.slice(0, limit).map((j) => (
        <Panel key={j.id}>
          <Pressable
            accessibilityRole="button"
            accessibilityHint="View receipt"
            onPress={() => openJob(j.id)}
            style={({ pressed }) => ({ gap: 8, opacity: pressed ? 0.7 : 1 })}
          >
            <Row>
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
              >
                <Receipt color={c.accent} size={20} />
                <T bold>{j.id}</T>
              </View>
              <Badge value={status(j)} />
            </Row>
            <Row>
              <T size={19} bold>
                {earn ? 'Earnings ' : 'COD '}
                {amount(earn ? j.quote.earnings : j.cod)}
              </T>
              <ChevronRight color={c.muted} size={20} />
            </Row>
            <Sub>
              {j.fields.Service} · {date(j.created)}
            </Sub>
            {cash && !!j.deposit && <Sub>Deposit · {j.deposit}</Sub>}
            {!earn && !cash && (
              <Sub>
                Delivery fee {amount(j.quote.fee)} ·{' '}
                {j.paid ? 'Paid' : 'Pending'}
              </Sub>
            )}
          </Pressable>
          {cash && !hidden && j.cash === 'Collected' && (
            <Confirm
              title="Record deposit"
              on={() =>
                run(
                  () => api.call('cod/deposit', { id: j.id }),
                  'Pending verification',
                )
              }
            />
          )}
        </Panel>
      ))}
      {limit < visible.length && (
        <B title="Show more" on={() => set(limit + 8)} />
      )}
    </>
  );
}
export function Confirm({ title, on }: { title: string; on: () => void }) {
  const [open, set] = useState(false);
  return (
    <>
      <B
        title={title}
        kind={title === 'Record deposit' ? 'secondary' : 'danger'}
        on={() => set(true)}
      />
      <Sheet open={open} close={() => set(false)}>
        <H>{title}?</H>
        <B
          title="Confirm"
          on={() => {
            set(false);
            on();
          }}
        />
      </Sheet>
    </>
  );
}
function advanceDelivery(action: string) {
  const { f, id } = get();
  return run(async () => {
    await api.call('delivery/update', {
      Code: f.Code,
      Evidence: f.Evidence,
      Collected: f.Collected,
      Reason: f.Reason,
      id,
      action,
    });
    patch({ f: {} });
  });
}
export function RiderStep() {
  const { data, id, busy } = useApp(),
    j = data?.jobs.find((job) => job.id === id);
  if (
    !j ||
    data?.me.role !== 'Rider' ||
    (!active(j) && j.status !== 'Failed delivery')
  )
    return null;
  const i = stages.indexOf(j.status);
  if (i === 6 || i === 9)
    return <Verification key={id + j.status} j={j} i={i} />;
  return (
    <View
      style={{ padding: 12, width: '100%', maxWidth: 640, alignSelf: 'center' }}
    >
      <B title={stages[i + 1]} busy={busy} on={() => advanceDelivery('Next')} />
    </View>
  );
}
function Verification({ j, i }: { j: Job; i: number }) {
  const [open, set] = useState(false),
    { f, busy, id, error } = useApp(),
    c = useTheme();
  const title = i === 6 ? 'Verify pickup' : 'Verify handover';
  return (
    <View
      style={{ padding: 12, width: '100%', maxWidth: 640, alignSelf: 'center' }}
    >
      <B
        title={title}
        busy={busy}
        on={() => {
          patch({ error: '' });
          set(true);
        }}
      />
      <Sheet open={open} close={() => set(false)}>
        <H>{title}</H>
        <Sub>
          {i === 6
            ? 'Enter the seller’s code and attach parcel evidence.'
            : 'Enter the customer’s code after handing over the parcel.'}
        </Sub>
        {i === 9 && (
          <T size={22} bold>
            {j.cod ? 'Collect ' + money(j.cod) : 'Prepaid · No cash due'}
          </T>
        )}
        {error ? (
          <View accessibilityRole="alert">
            <T color={c.error}>{error}</T>
          </View>
        ) : null}
        {(i === 6 || i === 9) && (
          <>
            {mock && <Sub>Demo verification {demo.otp}</Sub>}
            <Form f={f} set={field} labels={['Code']} />
            {i === 6 ? (
              <B
                title={
                  f.Evidence
                    ? 'Sample attached'
                    : 'Attach sample parcel evidence'
                }
                kind="outline"
                on={() =>
                  run(async () => {
                    if (!mock) throw Error('Secure upload service required.');
                    await api.call('rider/evidence', { id });
                    field('Evidence', 'sample');
                  })
                }
              />
            ) : (
              j.cod > 0 && (
                <Toggle
                  title={'Collected ' + money(j.cod)}
                  value={f.Collected === 'Yes'}
                  on={(v) => field('Collected', v ? 'Yes' : 'No')}
                />
              )
            )}
          </>
        )}
        {(i === 6 || i === 9) && (
          <B
            title={i === 9 ? 'Complete delivery' : stages[i + 1]}
            busy={busy}
            on={() => {
              Keyboard.dismiss();
              void advanceDelivery('Next');
            }}
          />
        )}
      </Sheet>
    </View>
  );
}
export function Delivery() {
  const { data, id, f } = useApp(),
    j = data!.jobs.find((x) => x.id === id),
    rider = data!.me.role === 'Rider',
    [expanded, set] = useState(false),
    [contacts, showContacts] = useState(false),
    [link, display] = useState('');
  const c = useTheme();
  if (!j) return <Sub>Delivery unavailable. Return to your deliveries.</Sub>;
  const i = stages.indexOf(j.status),
    d = j.fields,
    u = data!.users.find((x) => x.id === j.rider);

  return (
    <>
      <Row>
        <H>{id}</H>
        <Badge value={j.status} />
      </Row>
      {i === 10 && (
        <Row>
          <CircleCheck color={c.success} />
          <T bold color={c.success}>
            Delivery complete
          </T>
        </Row>
      )}
      {i === 2 && (
        <>
          <City scene="search" />
          <Panel>
            <View style={{ alignItems: 'center', gap: 12 }}>
              <View
                style={{
                  padding: 20,
                  borderRadius: 48,
                  backgroundColor: c.tint,
                }}
              >
                <RadioTower size={36} color={c.accent} />
              </View>
              <Row>
                <ActivityIndicator color={c.accent} />
                <H>Searching nearby</H>
              </Row>
              <T>{d['Pickup address']}</T>
            </View>
            <Sub>
              {j.radius ? j.radius + ' km search area' : 'Matching in progress'}{' '}
              · Waiting for a confirmed match
            </Sub>
          </Panel>
        </>
      )}
      {i === 1 && <Sub>Dispatch scheduled for {date(j.start)}</Sub>}
      {i === 3 && (
        <>
          <B
            title="Retry search"
            on={() => run(() => api.call('assignment/retry', { id }))}
          />
          {d.Service === 'Instant' && (
            <B
              kind="outline"
              title="Review same-day alternative"
              on={() => {
                startBooking();
                patch({
                  f: { ...d, Service: 'Same-day', replacing: id },
                  step: 3,
                  quote: undefined,
                });
              }}
            />
          )}
        </>
      )}
      {active(j) && (
        <>
          <RouteMap j={j} />
          <Sub>
            {mock ? 'Simulated GPS · ' : ''}
            {j.updated && Date.now() - j.updated < 90000
              ? 'Updated ' + date(j.updated)
              : 'Location stale or unavailable'}{' '}
            · Estimate {j.quote.minutes} min
          </Sub>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {rider && (
              <View style={{ flexGrow: 1, flexBasis: 128 }}>
                <B
                  icon={<Navigation color={c.accent} size={20} />}
                  title="Navigate"
                  kind="secondary"
                  on={() =>
                    run(async () => {
                      await Linking.openURL(
                        'https://www.google.com/maps/dir/?api=1&destination=' +
                          encodeURIComponent(
                            d[
                              i <= 6 || i >= 11
                                ? 'Pickup address'
                                : 'Delivery address'
                            ],
                          ),
                      );
                    })
                  }
                />
              </View>
            )}
            <View style={{ flexGrow: 1, flexBasis: 128 }}>
              <B kind="outline" title="Tracking details" on={() => set(true)} />
            </View>
          </View>
          {rider && (
            <B
              title="Contact stops"
              kind="link"
              icon={<Phone size={18} color={c.accent} />}
              on={() => showContacts(true)}
            />
          )}
          <Sheet open={expanded} close={() => set(false)}>
            <H>{j.status}</H>
            <T>
              {d['Pickup address']} → {d['Delivery address']}
            </T>
            <Sub>
              {u?.name ? u.name + ' · ' : ''}
              {j.quote.km} km
            </Sub>
            <Timeline j={j} />
          </Sheet>
        </>
      )}
      <Panel>
        <Stops
          pickup={d['Pickup address']}
          drop={d['Delivery address']}
          origin={'Pickup · ' + d['Contact person']}
          destination={'Deliver to · ' + d['Customer name']}
        />
        {['Pickup', 'Delivery'].map((label) =>
          d[label + ' instructions'] ? (
            <T key={label}>
              {label} · {d[label + ' instructions']}
            </T>
          ) : null,
        )}
        <Row>
          <Sub>{d.Service}</Sub>
          <T bold>{j.cod ? 'COD ' + money(j.cod) : 'Prepaid'}</T>
        </Row>
      </Panel>
      {rider && (active(j) || i === 11) && (
        <Sheet open={contacts} close={() => showContacts(false)}>
          <H>Contact stops</H>{' '}
          {['Contact number', 'Customer phone'].map((k) => (
            <B
              key={k}
              icon={<Phone size={18} color={c.accent} />}
              title={
                (k === 'Contact number' ? 'Call seller' : 'Call customer') +
                ' · ' +
                d[k]
              }
              kind="link"
              on={() =>
                run(async () => {
                  if (mock) throw Error('Calls disabled for sample numbers.');
                  await Linking.openURL('tel:' + d[k]);
                })
              }
            />
          ))}
        </Sheet>
      )}
      {rider && (active(j) || i === 11) && (
        <Panel>
          <H>
            {i === 6
              ? 'Verify pickup'
              : i === 9
                ? 'Confirm handover'
                : i >= 11
                  ? 'Return to seller'
                  : i < 6
                    ? 'Go to pickup'
                    : 'Go to customer'}
          </H>
          <Sub>Stop safely before taking action.</Sub>
          {i === 11 && (
            <>
              <B
                icon={<Navigation color={c.accent} size={20} />}
                title="Navigate"
                kind="secondary"
                on={() =>
                  run(async () => {
                    await Linking.openURL(
                      'https://www.google.com/maps/dir/?api=1&destination=' +
                        encodeURIComponent(
                          d[
                            i <= 6 || i >= 11
                              ? 'Pickup address'
                              : 'Delivery address'
                          ],
                        ),
                    );
                  })
                }
              />
              <B
                title="Contact stops"
                kind="link"
                on={() => showContacts(true)}
              />
            </>
          )}
          {i >= 7 && i <= 9 && (
            <>
              <Select
                label="Failure reason"
                values={['Customer unavailable', 'Refused', 'Damaged']}
                value={f.Reason}
                on={(v) => field('Reason', v)}
              />
              {f.Reason && (
                <Confirm
                  title="Report failed delivery"
                  on={() => advanceDelivery('Fail')}
                />
              )}
            </>
          )}
          <B kind="link" title="Emergency support" on={() => go('Support')} />
        </Panel>
      )}
      {!rider && i >= 4 && u && (
        <Panel>
          <Row>
            <H>{u.name}</H>
            <Badge value="Rider" />
          </Row>
          <Sub>Rider rating · {u.profile.Rating}</Sub>
          {active(j) && (
            <B
              title="Contact rider"
              on={() =>
                run(async () => {
                  if (mock) throw Error('Calls disabled for sample numbers.');
                  await Linking.openURL('tel:' + u.phone);
                })
              }
            />
          )}
        </Panel>
      )}
      <Panel>
        <Row>
          <H>Receipt</H>
          <Badge value={d.Service} />
        </Row>
        <Sub>
          {date(j.created)} · {j.id}
        </Sub>
        <T>
          {d.Description} · {d.Weight} kg
        </T>
        {!!d['Special handling'] && <Sub>{d['Special handling']}</Sub>}
        <Row>
          <Sub>Delivery fee · {j.paid ? 'Paid' : 'Pending'}</Sub>
          <T bold>{money(j.quote.fee)}</T>
        </Row>
        <Row>
          <Sub>Customer collection</Sub>
          <T bold>{j.cod ? money(j.cod) : 'Prepaid'}</T>
        </Row>
        <Sub>
          {d['Payment method']} · COD {j.cash}
        </Sub>
        {rider && (
          <T>
            Earnings {money(j.quote.earnings)} · {j.payout}
          </T>
        )}
      </Panel>
      {!rider && (
        <>
          <B
            title={mock ? 'Check demo tracking link' : 'Share tracking link'}
            on={() =>
              run(async () => {
                const url =
                  process.env.EXPO_PUBLIC_TRACKING_URL ||
                  (mock ? 'http://localhost:5174' : '');
                if (!url) throw Error('Tracking URL unavailable.');
                const message = url + '/track/' + j.token;
                if (mock || !Share.share) {
                  display(
                    mock && j.token !== 'lahore-demo'
                      ? 'Local demo records are independent. Use /track/lahore-demo for the shared example.'
                      : message,
                  );
                  return;
                }
                await Share.share({ message });
              })
            }
          />
          {!!link && <Sub>{link}</Sub>}
          {i < 5 && (
            <Confirm
              title="Cancel delivery"
              on={() => advanceDelivery('Cancel')}
            />
          )}
        </>
      )}
      <B title="Report an issue" kind="outline" on={() => go('Support')} />
      {!active(j) && <Timeline j={j} />}
    </>
  );
}
