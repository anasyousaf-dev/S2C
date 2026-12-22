import { SellerPayments } from './SellerPayments';
import {
  SellerList,
  SellerResults,
  SellerTitle,
  SellerStops,
  SellerHistory,
  SellerReceipt,
} from './SellerDeliveries';
import { City } from './City';
import { Action, Label, Surface, s, size, space, useInk } from './sellerDesign';

import { HomeMap, Stops } from './TripTools';
import { ActiveTrips } from './ActiveTrips';
import { balances } from './balances';
import { SellerSummary, matches, groups } from './Overview';
import {
  Banknote,
  Repeat2,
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
  Switch,
  Platform,
  Keyboard,
  Pressable,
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
    c = useInk();
  const [seconds, set] = useState(remaining(o.expires));
  useEffect(() => {
    const tick = () => {
      const left = remaining(o.expires);
      set(left);
      if (!left) clearInterval(t);
    };
    const t = setInterval(tick, 500);
    tick();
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
    <View style={{ backgroundColor: c.surface }}>
      <View
        style={{
          width: '100%',
          maxWidth: size.offerWidth,
          alignSelf: 'center',
          paddingHorizontal: space.lg,
          paddingVertical: space.sm,
          gap: space.sm,
        }}
      >
        <View style={s.between}>
          <Label kind="caption" tone="muted">
            Stop safely first
          </Label>
          <Label strong tone={seconds <= 5 ? 'error' : 'warning'}>
            {seconds ? seconds + 's left' : 'Expired'}
          </Label>
        </View>
        <View style={s.row}>
          <View style={s.grow}>
            <Action
              title={busy ? 'Confirming…' : 'Accept'}
              busy={busy}
              disabled={!seconds}
              on={() => respond('Accept')}
            />
          </View>
          <View style={s.grow}>
            <Action
              kind="secondary"
              title="Decline"
              disabled={busy || !seconds}
              on={() => respond('Decline')}
            />
          </View>
        </View>
      </View>
    </View>
  );
}
function Offer() {
  const o = useApp().data!.offer!,
    c = useInk();
  const { height, fontScale } = useWindowDimensions();
  return (
    <>
      <View style={s.between}>
        <Label kind="title">New request</Label>
        <Label kind="caption" strong>
          {o.service}
        </Label>
      </View>
      {height / fontScale >= 800 && <City scene="route" compact />}
      <Surface>
        <View style={s.tight}>
          <Label kind="caption" tone="muted">
            Estimated earnings
          </Label>
          <Label kind="money">{money(o.earnings)}</Label>
        </View>
        <Stops
          pickup={o.from}
          drop={o.to}
          origin={'Pickup · ' + o.pickupKm.toFixed(1) + ' km away'}
          destination={'Drop-off · ' + o.km + ' km trip'}
        />
        <View style={s.between}>
          <View style={s.row}>
            <Timer color={c.muted} size={size.icon} />
            <Label tone="body" kind="caption">
              {o.minutes} min
            </Label>
          </View>
          <Label tone="body" kind="caption">
            {o.category} · {o.weight} kg
          </Label>
        </View>
        <View
          style={[
            s.row,
            s.divider,
            { borderColor: c.line, paddingTop: space.md },
          ]}
        >
          <Banknote size={size.icon} color={c.navy} />
          <Label strong>
            {o.cod ? 'Collect COD · ' + money(o.cod) : 'Prepaid · No cash due'}
          </Label>
        </View>
      </Surface>
    </>
  );
}
export function Home() {
  const { me, jobs, offer, settings, scenario } = useApp().data!,
    rider = me.role === 'Rider',
    c = useInk(),
    ongoing = jobs.filter(active),
    done = jobs.filter((j) => j.status === 'Delivered');
  const { due: outstanding } = balances(done);
  const capacity = settings['COD limit PKR'] * 100 - outstanding;
  const { width, height, fontScale } = useWindowDimensions();
  const wide = width / fontScale >= size.breakpoint;
  const compact = height / fontScale < size.compactHeight;
  if (!rider) return <SellerSummary />;
  if (rider && offer)
    return (
      <View
        style={{
          gap: space.md,
          width: '100%',
          maxWidth: size.offerWidth,
          alignSelf: 'center',
        }}
      >
        <Offer key={offer.id} />
        <Label tone="muted" kind="caption">
          Assignment requires confirmation.
        </Label>
      </View>
    );
  const statusRow = (
    <View style={s.row}>
      <RadioTower size={size.navIcon} color={me.online ? c.accent : c.muted} />
      <View style={s.grow}>
        <Label kind="heading">{me.online ? 'Online' : 'Offline'}</Label>
        <Label kind="caption" tone="muted">
          Lahore ·{' '}
          {me.profile.pin ? 'Location on file' : 'Location unavailable'}
        </Label>
      </View>
    </View>
  );
  const recent = jobs.filter((j) => !active(j)).slice(0, 3);
  return (
    <View style={wide ? s.cols : s.group}>
      <View style={[s.group, wide && s.column]}>
        <View style={s.stack}>
          <View style={s.between}>
            <Label kind="title">Welcome, {me.name.split(' ')[0]}</Label>
            <View
              style={[
                s.chip,
                { backgroundColor: c.surface, alignSelf: 'center' },
              ]}
            >
              <Label
                strong
                kind="caption"
                tone={me.status === 'Approved' ? 'success' : 'warning'}
              >
                {me.status}
              </Label>
            </View>
          </View>
          <View
            style={{ backgroundColor: c.surface, borderRadius: size.radius }}
          >
            {!compact && !ongoing.length && <HomeMap scene="rider" />}
            <View style={s.card}>
              {!compact && statusRow}
              {me.status === 'Approved' && (capacity > 0 || me.online) ? (
                <View
                  style={[
                    s.between,
                    {
                      paddingHorizontal: space.lg,
                      minHeight: size.button,
                      paddingVertical: space.xs,
                      backgroundColor: me.online ? c.soft : c.accent,
                      borderRadius: size.radius,
                    },
                  ]}
                >
                  <Pressable
                    accessible={false}
                    style={[
                      s.grow,
                      { minHeight: size.target, justifyContent: 'center' },
                    ]}
                    onPress={() => run(() => availability(!me.online))}
                  >
                    <Label strong tone={me.online ? 'navy' : 'on'}>
                      {me.online ? 'Go offline' : 'Go online'}
                    </Label>
                  </Pressable>
                  <Switch
                    hitSlop={space.sm}
                    accessibilityLabel={me.online ? 'Go offline' : 'Go online'}
                    value={me.online}
                    onValueChange={(v) => run(() => availability(v))}
                    trackColor={{ false: c.navy, true: c.accent }}
                    thumbColor={
                      Platform.OS === 'android' ? c.surface : undefined
                    }
                  />
                </View>
              ) : (
                <Label tone="warning">
                  {capacity <= 0
                    ? 'Deposit COD cash to restore capacity.'
                    : 'Approval required before going online.'}
                </Label>
              )}
              {compact && statusRow}
              <Label kind="caption" tone="muted">
                {ongoing.length
                  ? 'Finish your active delivery before accepting more.'
                  : me.online
                    ? scenario === 'No rider'
                      ? 'No eligible requests nearby.'
                      : 'Waiting for a new request.'
                    : 'Stop safely before using your phone.'}
              </Label>
            </View>
            {compact && !ongoing.length && mock && (
              <View style={{ overflow: 'hidden', borderRadius: size.radius }}>
                <HomeMap scene="rider" />
              </View>
            )}
          </View>
        </View>
        <ActiveTrips jobs={ongoing} />
        <View style={s.stack}>
          <Label kind="heading">Work summary</Label>
          {(['Earnings', 'Cash'] as const).map((page, i) => {
            const Icon = i ? Wallet : CircleCheck;
            return (
              <Pressable
                key={page}
                accessibilityRole="button"
                onPress={() => go(page, true)}
                style={({ pressed }) => [
                  s.card,
                  s.row,
                  { backgroundColor: pressed ? c.line : c.surface },
                ]}
              >
                <Icon size={size.navIcon} color={c.muted} />
                <View style={s.grow}>
                  <Label kind="caption" tone="body">
                    {i ? 'Outstanding COD' : 'Today’s earnings'}
                  </Label>
                  <Label kind="money">
                    {money(i ? outstanding : earnings(done, 1))}
                  </Label>
                  <Label kind="caption" tone="muted">
                    {i
                      ? money(capacity) + ' available capacity'
                      : done.length + ' completed overall'}
                  </Label>
                </View>
                <ChevronRight size={size.icon} color={c.muted} />
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={[s.stack, wide && s.column]}>
        <Label kind="heading">Recent activity</Label>
        {!recent.length ? (
          <Surface>
            <PackageOpen color={c.muted} size={size.navIcon} />
            <Label strong>No deliveries here yet.</Label>
            <Label tone="muted">
              New or matching deliveries will appear here.
            </Label>
          </Surface>
        ) : (
          recent.map((j) => (
            <Pressable
              key={j.id}
              accessibilityRole="button"
              onPress={() => openJob(j.id)}
              style={({ pressed }) => [
                s.card,
                { backgroundColor: pressed ? c.line : c.surface },
              ]}
            >
              <View style={s.between}>
                <Label kind="caption" tone="muted">
                  {j.id}
                </Label>
                <Label
                  kind="caption"
                  strong
                  tone={
                    j.status === 'Delivered'
                      ? 'success'
                      : j.status === 'Failed delivery'
                        ? 'error'
                        : 'body'
                  }
                >
                  {j.status}
                </Label>
              </View>
              <View style={s.row}>
                <View style={s.grow}>
                  <Label strong>{j.fields['Customer name']}</Label>
                  <Label tone="body" kind="caption">
                    {j.fields['Delivery address']}
                  </Label>
                  <Label tone="muted" kind="caption">
                    {date(j.created)} · {j.fields.Service}
                  </Label>
                </View>
                <ChevronRight size={size.icon} color={c.muted} />
              </View>
              <View style={s.between}>
                <Label kind="caption" strong>
                  {j.cod ? 'COD ' + money(j.cod) : 'Prepaid'}
                </Label>
                <Label kind="caption" tone="muted">
                  Fee {money(j.quote.fee)}
                </Label>
              </View>
            </Pressable>
          ))
        )}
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
function List({ jobs, seller }: { jobs: Job[]; seller: boolean }) {
  const [limit, set] = useState(8),
    c = useTheme();
  if (seller)
    return (
      <SellerResults jobs={jobs} limit={limit} more={() => set(limit + 8)} />
    );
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
  const seller = data!.me.role === 'Seller';
  const order = useApp((state) => state.deliveryOrder);
  const results = data!.jobs
    .filter(
      (j) =>
        matches(j, status) &&
        [
          j.id,
          j.fields['Customer name'],
          j.fields['Delivery address'],
          j.fields['Pickup address'],
        ]
          .join(' ')
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    .sort((a, b) =>
      order === 'Oldest'
        ? a.created - b.created
        : order === 'Active first'
          ? Number(active(b)) - Number(active(a)) || b.created - a.created
          : b.created - a.created,
    );
  const list = <List seller={seller} key={q + status} jobs={results} />;
  if (seller) return <SellerList count={results.length}>{list}</SellerList>;
  return (
    <>
      <Input
        label="Search deliveries"
        value={q}
        on={(query) => patch({ query })}
      />
      <View style={[s.row, { flexWrap: 'wrap' }]}>
        {['All', ...Object.keys(groups)].map((filter) => {
          const selected = status === filter;
          return (
            <Pressable
              key={filter}
              accessibilityRole="button"
              aria-pressed={selected}
              accessibilityState={{ selected }}
              onPress={() => patch({ filter })}
              style={({ pressed }) => ({
                maxWidth: '100%',
                paddingHorizontal: space.lg,
                paddingVertical: space.xs,
                minHeight: size.target,
                justifyContent: 'center',
                borderRadius: 24,
                backgroundColor: selected
                  ? c.accent
                  : pressed
                    ? c.tint
                    : c.surface,
              })}
            >
              <T size={15} bold center color={selected ? c.onAccent : c.text}>
                {filter}
              </T>
            </Pressable>
          );
        })}
      </View>
      <Row>
        <Select
          compact
          label="Sort"
          value={order}
          values={['Newest', 'Oldest', 'Active first']}
          on={(deliveryOrder) => patch({ deliveryOrder })}
        />
        <Select
          compact
          label="Status"
          value={status}
          values={['All', ...Object.keys(groups), ...stages]}
          on={(filter) => patch({ filter })}
        />
      </Row>
      <Row>
        <T size={15} color={c.muted}>
          {results.length}
          {q || status !== 'All' ? ' matching' : ''}
          {results.length === 1 ? ' delivery' : ' deliveries'}
        </T>
        {(q || status !== 'All') && (
          <B
            kind="link"
            title="Clear filters"
            on={() => patch({ query: '', filter: 'All' })}
          />
        )}
      </Row>
      {list}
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

  if (!earn && !cash)
    return (
      <SellerPayments
        pending={amount(pending)}
        settled={amount(total('Settled'))}
        breakdown={
          expanded
            ? [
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
            : []
        }
        failed={!hidden && total('Failed') > 0}
        expanded={expanded}
        toggleBreakdown={() => expand(!expanded)}
        hidden={hidden}
        toggleAmounts={() => hide(!hidden)}
        bankDetails={() => {
          patch({ f: {} });
          go('Bank details');
        }}
        filter={filter}
        statuses={['All', ...new Set(records.map(status))]}
        choose={(v) => {
          filterBy(v);
          set(8);
        }}
        transactions={visible.slice(0, limit)}
        status={status}
        amount={amount}
        showMore={limit < visible.length ? () => set(limit + 8) : undefined}
      />
    );
  return (
    <>
      <Panel hero>
        <Row>
          <T size={17} bold color={c.white}>
            {earn
              ? period === 1
                ? 'Today’s earnings'
                : 'Last ' + period + ' days'
              : 'Outstanding COD'}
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
            : 'Includes deposits awaiting verification.'}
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
          <T bold>{earn ? 'Pending payouts' : 'Available capacity'}</T>
          <T size={20} bold color={c.accent}>
            {amount(
              earn
                ? payout('Pending')
                : data!.settings['COD limit PKR'] * 100 - due,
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
              : [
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
                      total('Reconciled') + total('Settled') + total('Failed'),
                    ),
                  ],
                ]
          }
        />
      )}
      <Row>
        <H>{cash ? 'Deposits' : 'Payout history'}</H>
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
      <Sheet open={open} close={() => set(false)} title={title + '?'}>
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
function CollectionDue({ amount }: { amount: number }) {
  const c = useTheme();
  return (
    <View
      style={{
        backgroundColor: c.secondary,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
      }}
    >
      <Banknote size={21} color={c.text} />
      <T bold size={16}>
        {amount ? 'Collect COD · ' + money(amount) : 'Prepaid · No cash due'}
      </T>
    </View>
  );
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
      {i === 8 && (
        <View style={{ marginBottom: 8 }}>
          <CollectionDue amount={j.cod} />
        </View>
      )}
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
      {i === 9 && (
        <View style={{ marginBottom: 8 }}>
          <CollectionDue amount={j.cod} />
        </View>
      )}
      <B
        title={title}
        busy={busy}
        on={() => {
          patch({ error: '' });
          set(true);
        }}
      />
      <Sheet open={open} close={() => set(false)} title={title}>
        <Sub>
          {i === 6
            ? 'Enter the seller’s code and attach parcel evidence.'
            : 'Enter the customer’s code after handing over the parcel.'}
        </Sub>
        {i === 9 && <CollectionDue amount={j.cod} />}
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

function DeliveryLayout({
  enabled,
  columns,
  column,
  compact,
  children,
}: {
  enabled: boolean;
  columns?: boolean;
  column?: boolean;
  compact?: boolean;
  children: React.ReactNode;
}) {
  if (!enabled) return <>{children}</>;
  return (
    <View
      style={
        columns
          ? s.cols
          : [{ gap: compact ? space.sm : space.lg }, column && s.column]
      }
    >
      {children}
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
  const c = useTheme(),
    ink = useInk(),
    { width, fontScale } = useWindowDimensions();
  const wide = !rider && width / fontScale >= size.breakpoint;
  const Section = rider ? Panel : Surface;
  if (!j) return <Sub>Delivery unavailable. Return to your deliveries.</Sub>;
  const i = stages.indexOf(j.status),
    d = j.fields,
    stop = i <= 6 || i >= 11 ? 'Pickup' : 'Delivery',
    instructions = d[stop + ' instructions'],
    u = data!.users.find((x) => x.id === j.rider);

  return (
    <>
      {rider ? (
        <Row>
          <H>{id}</H>
          <Badge value={j.status} />
        </Row>
      ) : (
        <SellerTitle job={j} />
      )}
      <DeliveryLayout enabled={!rider} columns={wide}>
        <DeliveryLayout enabled={!rider} column={wide}>
          {i === 2 && (
            <>
              <City scene="search" />
              <Section>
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
                  {j.radius
                    ? j.radius + ' km search area'
                    : 'Matching in progress'}{' '}
                  · Waiting for a confirmed match
                </Sub>
              </Section>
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
              {rider && (
                <View style={{ gap: 4 }}>
                  <T color={c.accent} size={15} bold>
                    {i >= 11
                      ? 'Return to seller'
                      : i <= 6
                        ? 'Pickup stop'
                        : 'Delivery stop'}
                  </T>
                  <T size={23} bold>
                    {d[stop + ' address']}
                  </T>
                  {!!instructions && <Sub>{instructions}</Sub>}
                </View>
              )}
              <DeliveryLayout enabled={!rider} compact>
                <RouteMap j={j} />
                <Sub>
                  {mock ? 'Simulated GPS · ' : ''}
                  {j.updated && Date.now() - j.updated < 90000
                    ? 'Updated ' + date(j.updated)
                    : 'Location stale or unavailable'}{' '}
                  · Estimate {j.quote.minutes} min
                </Sub>
              </DeliveryLayout>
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
                  <B
                    kind="outline"
                    title="Tracking details"
                    on={() => set(true)}
                  />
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
              <Sheet open={expanded} close={() => set(false)} title={j.status}>
                <T>
                  {d['Pickup address']} → {d['Delivery address']}
                </T>
                <Sub>
                  {u?.name ? u.name + ' · ' : ''}
                  {j.quote.km} km
                </Sub>
                {rider ? <Timeline j={j} /> : <SellerHistory job={j} inline />}
              </Sheet>
            </>
          )}
          <Section>
            {rider ? (
              <>
                <Stops
                  pickup={d['Pickup address']}
                  drop={d['Delivery address']}
                  origin={'Pickup · ' + d['Contact person']}
                  destination={'Deliver to · ' + d['Customer name']}
                />
                {['Pickup', 'Delivery'].map((label) =>
                  d[label + ' instructions'] &&
                  !(rider && active(j) && label === stop) ? (
                    <T key={label}>
                      {label} · {d[label + ' instructions']}
                    </T>
                  ) : null,
                )}
                <Row>
                  <Sub>{d.Service}</Sub>
                  <T bold>{j.cod ? 'COD ' + money(j.cod) : 'Prepaid'}</T>
                </Row>
              </>
            ) : (
              <SellerStops job={j} />
            )}
            {!rider && i === 10 && (
              <>
                <Sub>
                  Reuse both stops with fresh recipient and parcel details.
                </Sub>
                <B
                  title="Send along this route"
                  icon={<Repeat2 size={size.icon} color={ink.on} />}
                  on={() => {
                    startBooking();
                    for (const key of [
                      'Pickup address',
                      'Pickup pin',
                      'Delivery address',
                      'Destination pin',
                    ])
                      field(key, d[key] || '');
                  }}
                />
              </>
            )}
          </Section>
        </DeliveryLayout>
        <DeliveryLayout enabled={!rider} column={wide}>
          {rider && (active(j) || i === 11) && (
            <Sheet
              open={contacts}
              close={() => showContacts(false)}
              title="Contact stops"
            >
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
                      if (mock)
                        throw Error('Calls disabled for sample numbers.');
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
              <B
                kind="link"
                title="Emergency support"
                on={() => go('Support')}
              />
            </Panel>
          )}
          {!rider && i >= 4 && u && (
            <Surface>
              <View style={s.between}>
                <Label kind="heading">{u.name}</Label>
                <Label kind="caption" tone="muted">
                  Rider
                </Label>
              </View>
              <Label kind="caption" tone="muted">
                Rider rating · {u.profile.Rating}
              </Label>
              {active(j) && (
                <B
                  title="Contact rider"
                  on={() =>
                    run(async () => {
                      if (mock)
                        throw Error('Calls disabled for sample numbers.');
                      await Linking.openURL('tel:' + u.phone);
                    })
                  }
                />
              )}
            </Surface>
          )}
          {rider ? (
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
          ) : (
            <SellerReceipt job={j} />
          )}
          {!rider && (
            <>
              <B
                kind={active(j) || i === 10 || i === 3 ? 'outline' : 'primary'}
                title={
                  mock ? 'Check demo tracking link' : 'Share tracking link'
                }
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
          <B
            title="Report an issue"
            kind={rider ? 'outline' : 'link'}
            on={() => go('Support')}
          />
          {!active(j) &&
            (rider ? <Timeline j={j} /> : <SellerHistory job={j} />)}
        </DeliveryLayout>
      </DeliveryLayout>
    </>
  );
}
