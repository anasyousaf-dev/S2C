import React, { useState, useEffect } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  Linking,
  View,
} from 'react-native';
import {
  ChevronRight,
  Route as RouteIcon,
  Star,
  CornerUpRight,
  Clock3,
  Package,
  RadioTower,
  Phone,
  Navigation,
  Copy,
  Check,
  ShieldCheck,
  FileText,
  Plus,
  Landmark,
} from 'lucide-react-native';
import { Job, active, money, date, stages, remaining } from '@s2c/shared';
import { availability } from './native';
import { balances } from './balances';
import { SellerSummary, matches } from './Overview';
import { Stops, ActionLine } from './TripTools';
import { MapPanel } from './City';
import RouteMap from './RouteMap';
import { illustrations } from './illustrations';
import {
  MOCK_BATCH_OFFER,
  MOCK_RIDER_BATCH,
  MOCK_RIDER_WALLET,
  MOCK_SELLER_DASHBOARD,
  MOCK_SELLER_WEEKLY_INVOICE,
} from './mockUi';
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
  HeroBanner,
  Row,
  Toggle,
  Timeline,
  StatusPill,
  Form,
  Select,
  Input,
  Sheet,
  Sub,
  ProgressBar,
  ParcelLabelPreview,
  EmptyState,
  ErrorState,
  LoadingState,
  useTheme,
} from './ui';

export function BatchOfferScreen({
  onDismiss,
}: {
  onDismiss?: () => void;
}) {
  const c = useTheme();
  const { data, busy } = useApp();
  const liveOffer = data?.offer;
  const [seconds, setSeconds] = useState(
    liveOffer
      ? remaining(liveOffer.expires)
      : MOCK_BATCH_OFFER.secondsRemaining,
  );

  useEffect(() => {
    const id = setInterval(() => {
      setSeconds((prev) =>
        liveOffer ? remaining(liveOffer.expires) : Math.max(0, prev - 1),
      );
    }, 1000);
    return () => clearInterval(id);
  }, [liveOffer]);

  const company = liveOffer ? 'Zainab Store' : MOCK_BATCH_OFFER.company;
  const ordersCount = liveOffer ? 5 : MOCK_BATCH_OFFER.ordersCount;
  const totalValueMinor = liveOffer
    ? liveOffer.cod
    : MOCK_BATCH_OFFER.totalValueMinor;
  const distanceKm = liveOffer ? liveOffer.km : MOCK_BATCH_OFFER.distanceKm;
  const earningMinor = liveOffer
    ? liveOffer.earnings
    : MOCK_BATCH_OFFER.earningMinor;

  function respond(action: 'Accept' | 'Decline') {
    if (liveOffer) {
      void run(async () => {
        await api.call('assignment/respond', { action, id: liveOffer.id });
        if (action === 'Accept') {
          await refresh();
          if (
            get().data?.jobs.some(
              (j) =>
                j.id === liveOffer.id && active(j) && j.rider === data!.me.id,
            )
          ) {
            openJob(liveOffer.id);
          } else {
            go('Batch route');
          }
        }
      });
      return;
    }
    if (action === 'Accept') {
      patch({
        hasActiveBatch: true,
        message: `Accepted ${MOCK_BATCH_OFFER.id}. Route ready.`,
      });
      onDismiss?.();
      go('Batch route');
    } else {
      patch({ message: 'Batch offer declined.' });
      onDismiss?.();
      go('Home', true);
    }
  }

  return (
    <View style={{ gap: 16 }}>
      <Row nowrap>
        <View style={{ gap: 2 }}>
          <T size={12} color={c.textSecondary}>
            New batch offer • {MOCK_BATCH_OFFER.zone}
          </T>
          <T size={22} bold color={c.text}>
            {company}
          </T>
        </View>
        <StatusPill
          value={seconds > 0 ? `${seconds}s left` : 'Expired'}
          toneOverride={seconds <= 5 ? 'danger' : 'warning'}
        />
      </Row>

      <MapPanel scene="batch" stops={MOCK_RIDER_BATCH.stops} compact />

      <Panel variant="tint" pattern>
        <Sub size={13}>Your earning for this batch</Sub>
        <T size={30} bold color={c.primaryPressed}>
          {money(earningMinor)}
        </T>
        <Sub size={12}>Paid end of day • Verified deliveries & km</Sub>
      </Panel>

      <Panel variant="white">
        <Row nowrap>
          <Sub size={14}>Company</Sub>
          <T size={15} semibold>
            {company}
          </T>
        </Row>
        <View style={{ height: 1, backgroundColor: c.border }} />
        <Row nowrap>
          <Sub size={14}>Zone</Sub>
          <T size={15} semibold>
            {MOCK_BATCH_OFFER.zone}
          </T>
        </Row>
        <View style={{ height: 1, backgroundColor: c.border }} />
        <Row nowrap>
          <Sub size={14}>Orders in batch</Sub>
          <T size={15} semibold>
            {ordersCount} orders
          </T>
        </Row>
        <View style={{ height: 1, backgroundColor: c.border }} />
        <Row nowrap>
          <Sub size={14}>Total parcel / COD value</Sub>
          <T size={15} semibold>
            {money(totalValueMinor)}
          </T>
        </Row>
        <View style={{ height: 1, backgroundColor: c.border }} />
        <Row nowrap>
          <Sub size={14}>Estimated distance</Sub>
          <T size={15} semibold>
            {distanceKm} km
          </T>
        </Row>
      </Panel>

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <B
            kind="outline"
            title="Decline"
            disabled={busy || seconds === 0}
            on={() => respond('Decline')}
          />
        </View>
        <View style={{ flex: 1.5 }}>
          <B
            title="Accept"
            busy={busy}
            disabled={seconds === 0}
            on={() => respond('Accept')}
          />
        </View>
      </View>
    </View>
  );
}

export function OfferActions() {
  return null;
}

export function Home() {
  const { data, hasActiveBatch, batchStops } = useApp();
  const c = useTheme();
  if (!data) return <LoadingState rows={4} />;
  const { me, offer } = data;
  const rider = me.role === 'Rider';

  if (!rider) return <SellerSummary />;
  if (offer) return <BatchOfferScreen />;

  const depositRatio =
    MOCK_RIDER_WALLET.depositInUseMinor / MOCK_RIDER_WALLET.depositTotalMinor;
  const deliveredStops = batchStops.filter(
    (s) => s.status === 'delivered',
  ).length;

  return (
    <View style={{ gap: 18 }}>
      {/* Greeting + Online pill */}
      <Row nowrap>
        <View style={{ gap: 2 }}>
          <T size={18} semibold color={c.text}>
            Assalam-o-Alaikum, {me.name.split(' ')[0]}
          </T>
          <Sub size={12}>Lahore • Zone rider</Sub>
        </View>
        <StatusPill value={me.online ? 'Online' : 'Offline'} />
      </Row>

      {/* Rider Home Banner Strip */}
      <HeroBanner
        source={illustrations.riderHomeBanner}
        height={136}
        alt="Rider cruising along Lahore road with orange delivery route pins"
      />

      {/* Online for batches card with orange toggle */}
      <Panel variant={me.online ? 'tint' : 'white'}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              backgroundColor: me.online ? c.primary : c.inputFill,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <RadioTower
              size={20}
              color={me.online ? c.onPrimary : c.textSecondary}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Toggle
              title={me.online ? 'Online for batches' : 'Offline'}
              value={me.online}
              on={(v) => {
                if (me.status !== 'Approved' || me.id.startsWith('preview-')) {
                  patch({
                    data: { ...data, me: { ...me, online: v } },
                    message: v
                      ? 'You are online for Lahore batches.'
                      : 'You are now offline.',
                  });
                  return;
                }
                void run(() => availability(v));
              }}
            />
          </View>
        </View>
        <Sub size={12}>
          {me.online
            ? 'Receiving 5–10 order batches within your security deposit limit.'
            : 'Go online to accept batches in your Lahore zone.'}
        </Sub>
      </Panel>

      {/* Earnings hero: solid orange card with flat dot pattern */}
      <Pressable
        accessibilityRole="button"
        onPress={() => go('Earnings', true)}
        style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}
      >
        <Panel variant="primary" pattern padding={20}>
          <Row nowrap>
            <T size={13} color={c.primarySoft}>
              Today’s earnings
            </T>
            <StatusPill
              value={MOCK_RIDER_WALLET.payoutTimingLabel}
              toneOverride="onPrimary"
            />
          </Row>
          <T size={30} bold color={c.onPrimary}>
            {money(MOCK_RIDER_WALLET.todayEarnedMinor)}
          </T>
          <T size={12} color={c.primarySoft}>
            Tap to view breakdown & JazzCash COD settlement
          </T>
        </Panel>
      </Pressable>

      {/* Deposit limit card */}
      <Pressable
        accessibilityRole="button"
        onPress={() => go('Earnings', true)}
        style={({ pressed }) => ({ opacity: pressed ? 0.88 : 1 })}
      >
        <Panel variant="warm">
          <Row nowrap>
            <View style={{ gap: 2 }}>
              <Sub size={12}>Security deposit limit</Sub>
              <T size={18} bold color={c.text}>
                {money(MOCK_RIDER_WALLET.depositTotalMinor)}
              </T>
            </View>
            <ChevronRight size={18} color={c.textSecondary} />
          </Row>
          <ProgressBar ratio={depositRatio} />
          <Sub size={12}>
            {money(MOCK_RIDER_WALLET.depositInUseMinor)} in use ·{' '}
            {money(MOCK_RIDER_WALLET.depositFreeMinor)} free
          </Sub>
        </Panel>
      </Pressable>

      {/* Active batch OR Waiting for batch empty state with illustration */}
      {me.online && hasActiveBatch ? (
        <Panel variant="white">
          <Row nowrap>
            <View style={{ gap: 2 }}>
              <T size={16} semibold>
                {MOCK_RIDER_BATCH.id}
              </T>
              <Sub size={12}>
                {MOCK_RIDER_BATCH.company} • {batchStops.length} orders •{' '}
                {MOCK_RIDER_BATCH.distanceKm} km
              </Sub>
            </View>
            <StatusPill value="Active" />
          </Row>
          <ProgressBar
            ratio={deliveredStops / batchStops.length}
            dots={batchStops.length}
            completedDots={deliveredStops}
          />
          <Sub size={12}>
            {deliveredStops} of {batchStops.length} stops delivered
          </Sub>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <B title="Open batch route" on={() => go('Batch route')} />
            </View>
            <View style={{ flex: 1 }}>
              <B
                kind="outline"
                title="View offer"
                on={() => go('Batch offer')}
              />
            </View>
          </View>
        </Panel>
      ) : (
        <EmptyState
          illustration={illustrations.emptyWaiting}
          title="Waiting for batch"
          description="Go online to receive 5–10 order batches inside your Lahore zone."
          actionTitle="View sample batch offer"
          onAction={() => go('Batch offer')}
        />
      )}
    </View>
  );
}

export function Deliveries() {
  const { query: q, filter: status, data, error } = useApp();
  const c = useTheme();
  if (!data) return <LoadingState rows={4} />;
  const seller = data.me.role === 'Seller';
  const filters = ['All', 'Active', 'Delivered', 'Returned'];

  if (error) {
    return (
      <ErrorState message={error} onRetry={() => void run(() => refresh())} />
    );
  }

  const results = data.jobs.filter(
    (j) =>
      matches(j, status) &&
      [j.id, j.fields['Customer name'], j.fields['Delivery address']]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );

  return (
    <View style={{ gap: 16 }}>
      <Input
        label="Search orders"
        value={q}
        on={(query) => patch({ query })}
      />

      {/* Filter pills row (selected = orange) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ gap: 8 }}
      >
        {filters.map((item) => {
          const selected = status === item;
          return (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => patch({ filter: item })}
              style={({ pressed }) => ({
                paddingHorizontal: 16,
                minHeight: 38,
                justifyContent: 'center',
                borderRadius: 999,
                borderWidth: 1,
                borderColor: selected ? c.primary : c.border,
                backgroundColor: selected
                  ? c.primary
                  : pressed
                    ? c.primarySoft
                    : c.card,
              })}
            >
              <T
                size={13}
                semibold
                color={selected ? c.onPrimary : c.textSecondary}
              >
                {item}
              </T>
            </Pressable>
          );
        })}
      </ScrollView>

      <Row nowrap>
        <Sub size={13}>
          {results.length} {results.length === 1 ? 'order' : 'orders'}
        </Sub>
        {(q || status !== 'All') && (
          <B
            kind="link"
            title="Clear filters"
            on={() => patch({ query: '', filter: 'All' })}
          />
        )}
      </Row>

      {!results.length ? (
        <EmptyState
          illustration={illustrations.emptyOrders}
          icon={Package}
          title="No orders yet"
          description={
            q || status !== 'All'
              ? 'No orders match this filter. Clear filters to see all orders.'
              : 'Create your first Lahore delivery order and print a parcel label.'
          }
          actionTitle={seller ? 'Create order' : 'Open batch route'}
          onAction={() => (seller ? startBooking() : go('Batch route'))}
        />
      ) : (
        <View style={{ gap: 12 }}>
          {results.slice(0, 12).map((j) => (
            <Card key={j.id} j={j} on={() => openJob(j.id)} />
          ))}
        </View>
      )}
    </View>
  );
}

export function Finance() {
  const { data } = useApp();
  const c = useTheme();
  const [invoicePaid, setInvoicePaid] = useState(
    MOCK_SELLER_WEEKLY_INVOICE.status === 'Paid',
  );
  const [cashTransferred, setCashTransferred] = useState(false);
  const [paySheet, setPaySheet] = useState<'jazzcash' | 'topup' | null>(null);

  if (!data) return <LoadingState rows={4} />;
  const rider = data.me.role === 'Rider';
  const done = data.jobs.filter((j) => j.status === 'Delivered');
  const { pending } = balances(done);

  // RIDER WALLET
  if (rider) {
    const depositRatio =
      MOCK_RIDER_WALLET.depositInUseMinor /
      MOCK_RIDER_WALLET.depositTotalMinor;

    return (
      <View style={{ gap: 16 }}>
        <Sub size={13}>S2C • Rider wallet • Lahore, Pakistan</Sub>

        {/* Card 1: Security deposit */}
        <Panel variant="tint">
          <Sub size={13}>Security deposit</Sub>
          <T size={30} bold color={c.text}>
            {money(MOCK_RIDER_WALLET.depositTotalMinor)}
          </T>
          <ProgressBar ratio={depositRatio} />
          <T size={13} color={c.text}>
            {money(MOCK_RIDER_WALLET.depositInUseMinor)} in use ·{' '}
            {money(MOCK_RIDER_WALLET.depositFreeMinor)} free
          </T>
          <B
            kind="outline"
            title="Top up deposit"
            icon={<Plus size={16} color={c.primaryPressed} />}
            on={() => setPaySheet('topup')}
          />
        </Panel>

        {/* Card 2: Today's earnings breakdown */}
        <Panel variant="warm">
          <Row nowrap>
            <T size={15} semibold color={c.text}>
              Today you earned {money(MOCK_RIDER_WALLET.todayEarnedMinor)}
            </T>
            <StatusPill
              value={MOCK_RIDER_WALLET.payoutTimingLabel}
              toneOverride="info"
            />
          </Row>

          <View style={{ gap: 0 }}>
            {MOCK_RIDER_WALLET.breakdown.map((row, idx) => {
              const Icon =
                row.icon === 'distance'
                  ? RouteIcon
                  : row.icon === 'bonus'
                    ? Star
                    : CornerUpRight;
              return (
                <View
                  key={row.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingVertical: 12,
                    borderTopWidth: idx === 0 ? 0 : 1,
                    borderColor: c.border,
                  }}
                >
                  <View
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 10,
                      backgroundColor: c.primarySoft,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Icon size={18} color={c.primaryPressed} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T size={14} color={c.text}>
                      {row.label}
                    </T>
                  </View>
                  <T size={16} semibold color={c.text}>
                    {money(row.amountMinor)}
                  </T>
                </View>
              );
            })}
          </View>
        </Panel>

        {/* Card 3: Black Cash to transfer card */}
        <Panel variant="black" pattern padding={20}>
          <View style={{ alignItems: 'center', gap: 6 }}>
            <T size={13} color={c.blackCardMuted}>
              Cash to transfer
            </T>
            <T size={30} bold color={c.white}>
              {cashTransferred
                ? 'PKR 0'
                : money(MOCK_RIDER_WALLET.cashToTransferMinor)}
            </T>
          </View>
          <B
            title={
              cashTransferred
                ? 'Transferred via JazzCash'
                : 'Pay now via JazzCash'
            }
            disabled={cashTransferred}
            on={() => setPaySheet('jazzcash')}
          />
        </Panel>

        {/* Transaction history list */}
        <View style={{ gap: 10 }}>
          <H>Transaction history</H>
          <Panel variant="white" padding={0}>
            {MOCK_RIDER_WALLET.transactions.map((tx, idx) => (
              <View
                key={tx.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  padding: 16,
                  borderTopWidth: idx === 0 ? 0 : 1,
                  borderColor: c.border,
                }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <T size={15} semibold>
                    {tx.title}
                  </T>
                  <Sub size={12}>{tx.subtitle}</Sub>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <T size={16} semibold>
                    {money(tx.amountMinor)}
                  </T>
                  <StatusPill value={tx.status} />
                </View>
              </View>
            ))}
          </Panel>
        </View>

        <Sheet open={!!paySheet} close={() => setPaySheet(null)}>
          <H>
            {paySheet === 'topup'
              ? 'Top up security deposit'
              : 'Transfer COD via JazzCash'}
          </H>
          <Sub size={14}>
            {paySheet === 'topup'
              ? 'Increase your deposit to carry higher-value batches in Lahore.'
              : `Transfer the full collected ${money(MOCK_RIDER_WALLET.cashToTransferMinor)} to S2C. Your daily earning (${money(MOCK_RIDER_WALLET.todayEarnedMinor)}) is paid tonight.`}
          </Sub>
          <B
            title={
              paySheet === 'topup'
                ? 'Confirm PKR 5,000 top-up'
                : 'Confirm JazzCash transfer'
            }
            on={() => {
              if (paySheet === 'jazzcash') setCashTransferred(true);
              patch({
                message:
                  paySheet === 'topup'
                    ? 'Deposit top-up request submitted.'
                    : 'JazzCash transfer recorded.',
              });
              setPaySheet(null);
            }}
          />
        </Sheet>
      </View>
    );
  }

  // SELLER WALLET
  const codBalanceMinor =
    !data.me.id.startsWith('preview-') && pending > 0
      ? pending
      : MOCK_SELLER_DASHBOARD.codToReceiveMinor;

  return (
    <View style={{ gap: 20 }}>
      {/* Orange COD balance hero card */}
      <Panel variant="primary" pattern padding={20}>
        <T size={13} color={c.primarySoft}>
          COD balance to receive
        </T>
        <T size={30} bold color={c.onPrimary}>
          {money(codBalanceMinor)}
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Clock3 size={15} color={c.onPrimary} />
          <T size={13} color={c.onPrimary}>
            Settled within 2–3 days of delivery
          </T>
        </View>
      </Panel>

      {/* Weekly invoice card (combined delivery & system fees only) */}
      <Panel variant="warm">
        <Row nowrap>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                backgroundColor: c.primarySoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FileText size={18} color={c.primaryPressed} />
            </View>
            <T size={16} semibold>
              Weekly invoice
            </T>
          </View>
          <StatusPill
            value={invoicePaid ? 'Paid' : 'Due'}
            toneOverride={invoicePaid ? 'success' : 'danger'}
          />
        </Row>
        <Sub size={13}>
          {MOCK_SELLER_WEEKLY_INVOICE.weekRange} •{' '}
          {MOCK_SELLER_WEEKLY_INVOICE.ordersCount} orders (
          {MOCK_SELLER_WEEKLY_INVOICE.deliveredCount} delivered,{' '}
          {MOCK_SELLER_WEEKLY_INVOICE.returnedCount} returned)
        </Sub>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: 10,
            borderTopWidth: 1,
            borderColor: c.border,
          }}
        >
          <View>
            <Sub size={12}>Delivery & system fees</Sub>
            <T size={18} bold>
              {money(MOCK_SELLER_WEEKLY_INVOICE.combinedChargesMinor)}
            </T>
          </View>
          {invoicePaid ? (
            <StatusPill value="Paid" toneOverride="success" />
          ) : (
            <B
              title="Pay via JazzCash"
              on={() => {
                setInvoicePaid(true);
                patch({ message: 'Weekly invoice paid and marked clear.' });
              }}
            />
          )}
        </View>
      </Panel>

      {/* Manage payout bank account row */}
      <Panel variant="white" padding={12}>
        <ActionLine
          icon={Landmark}
          title="Manage payout bank account"
          detail={
            data.me.profile.Bank
              ? `Connected • ${data.me.profile.Bank}`
              : 'Add JazzCash, Easypaisa or bank IBAN'
          }
          on={() => {
            patch({ f: {} });
            go('Bank details');
          }}
        />
      </Panel>

      {/* Payout history */}
      <View style={{ gap: 10 }}>
        <H>Payout history</H>
        {!data.jobs.length ? (
          <EmptyState
            illustration={illustrations.emptyOrders}
            title="No payouts yet"
            description="Completed COD orders appear here once scheduled for settlement."
          />
        ) : (
          <Panel variant="white" padding={0}>
            {data.jobs.slice(0, 6).map((j, idx) => (
              <Pressable
                key={j.id}
                accessibilityRole="button"
                onPress={() => openJob(j.id)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  padding: 16,
                  backgroundColor: pressed ? c.primaryTintBg : c.card,
                  borderTopWidth: idx === 0 ? 0 : 1,
                  borderColor: c.border,
                })}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <T size={15} semibold>
                    {j.id} • {j.fields['Customer name']}
                  </T>
                  <Sub size={12}>{date(j.created)}</Sub>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <T size={16} semibold>
                    {j.cod ? money(j.cod) : 'Prepaid'}
                  </T>
                  <StatusPill value={j.cash} />
                </View>
              </Pressable>
            ))}
          </Panel>
        )}
      </View>
    </View>
  );
}

export function Confirm({ title, on }: { title: string; on: () => void }) {
  const [open, set] = useState(false);
  return (
    <>
      <B
        title={title}
        kind={title === 'Record deposit' ? 'secondary' : 'dangerOutline'}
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
  const { data, id, busy } = useApp();
  const j = data?.jobs.find((job) => job.id === id);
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
      style={{
        padding: 16,
        width: '100%',
        maxWidth: 480,
        alignSelf: 'center',
      }}
    >
      <B title={stages[i + 1]} busy={busy} on={() => advanceDelivery('Next')} />
    </View>
  );
}

function Verification({ j, i }: { j: Job; i: number }) {
  const [open, set] = useState(false);
  const { f, busy, id, error } = useApp();
  const c = useTheme();
  const title = i === 6 ? 'Verify pickup' : 'Verify handover';

  return (
    <View
      style={{
        padding: 16,
        width: '100%',
        maxWidth: 480,
        alignSelf: 'center',
      }}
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
            ? 'Enter the seller pickup code and attach sealed parcel photo.'
            : 'Enter the customer delivery code after handover.'}
        </Sub>
        {i === 9 && (
          <T size={18} bold>
            {j.cod ? 'Collect ' + money(j.cod) : 'Prepaid • No cash due'}
          </T>
        )}
        {error ? (
          <View accessibilityRole="alert">
            <T size={13} color={c.danger}>
              {error}
            </T>
          </View>
        ) : null}
        <Form f={f} set={field} labels={['Code']} />
        {i === 6 ? (
          <B
            title={f.Evidence ? 'Photo attached' : 'Attach parcel photo'}
            kind="outline"
            on={() =>
              void run(async () => {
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
        <B
          title={i === 9 ? 'Complete delivery' : stages[i + 1]}
          busy={busy}
          on={() => {
            Keyboard.dismiss();
            void advanceDelivery('Next');
          }}
        />
      </Sheet>
    </View>
  );
}

export function Delivery() {
  const { data, id, f } = useApp();
  const c = useTheme();
  const [copied, setCopied] = useState(false);

  if (!data) return <LoadingState rows={4} />;
  const j = data.jobs.find((x) => x.id === id) || data.jobs[0];
  const rider = data.me.role === 'Rider';

  if (!j) {
    return (
      <EmptyState
        illustration={illustrations.emptyOrders}
        title="Order not found"
        description="Return to Orders to select a delivery."
        actionTitle="Back to orders"
        onAction={() => go('Deliveries', true)}
      />
    );
  }

  const i = stages.indexOf(j.status);
  const d = j.fields;
  const assignedRider = data.users.find((x) => x.id === j.rider);
  const trackingUrl =
    (process.env.EXPO_PUBLIC_TRACKING_URL || 'http://localhost:5174') +
    '/track/' +
    j.token;

  return (
    <View style={{ gap: 16 }}>
      <Row nowrap>
        <View style={{ gap: 2 }}>
          <T size={22} bold>
            {j.id}
          </T>
          <Sub size={12}>{date(j.created)}</Sub>
        </View>
        <StatusPill value={j.status} />
      </Row>

      {i === 2 && (
        <Panel variant="tint">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <ActivityIndicator color={c.primary} />
            <T size={15} semibold>
              Matching a Lahore zone rider…
            </T>
          </View>
          <Sub size={12}>Pickup: {d['Pickup address']}</Sub>
        </Panel>
      )}
      {i === 3 && (
        <B
          title="Retry rider search"
          on={() => void run(() => api.call('assignment/retry', { id: j.id }))}
        />
      )}

      {active(j) && <RouteMap j={j} />}

      {/* Order status timeline */}
      <Timeline j={j} />

      {/* Customer info card */}
      <Panel variant="white">
        <H>Customer info</H>
        <Stops
          pickup={d['Pickup address']}
          drop={d['Delivery address']}
          origin={`Pickup • ${d['Contact person']}`}
          destination={`Customer • ${d['Customer name']}`}
        />
        {rider && (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <B
                title="Navigate"
                icon={<Navigation size={16} color={c.onPrimary} />}
                on={() =>
                  void Linking.openURL(
                    'https://www.google.com/maps/dir/?api=1&destination=' +
                      encodeURIComponent(d['Delivery address'] + ', Lahore'),
                  )
                }
              />
            </View>
            <View style={{ flex: 1 }}>
              <B
                kind="outline"
                title="Call customer"
                icon={<Phone size={16} color={c.primaryPressed} />}
                on={() =>
                  patch({
                    message: `Calling ${d['Customer name']} (${d['Customer phone']})`,
                  })
                }
              />
            </View>
          </View>
        )}
      </Panel>

      {/* Amount card tinted (never shows rider pay split to seller) */}
      <Panel variant="tint">
        <H>Amount</H>
        <Row nowrap>
          <Sub size={14}>Customer payment</Sub>
          <T size={16} semibold color={c.text}>
            {j.cod ? `COD ${money(j.cod)}` : 'Prepaid'}
          </T>
        </Row>
        <Row nowrap>
          <Sub size={14}>Delivery & system fee</Sub>
          <T size={14} semibold color={c.text}>
            {money(j.quote.fee)}
          </T>
        </Row>
        {assignedRider && !rider && (
          <Row nowrap>
            <Sub size={14}>Assigned rider</Sub>
            <T size={14} semibold>
              {assignedRider.name}
            </T>
          </Row>
        )}
      </Panel>

      {/* Parcel label preview */}
      <View style={{ gap: 8 }}>
        <H>Parcel label</H>
        <ParcelLabelPreview
          orderNo={j.id}
          customerName={d['Customer name']}
          address={d['Delivery address']}
          paymentMethod={j.cod > 0 ? 'COD' : 'Prepaid'}
          amountPkr={String(Math.round(j.cod / 100))}
        />
      </View>

      {/* Tracking link row with Copy icon */}
      {!rider && (
        <Panel variant="white">
          <H>Customer tracking link</H>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Copy tracking link"
            onPress={() => {
              setCopied(true);
              if (
                typeof navigator !== 'undefined' &&
                navigator.clipboard?.writeText
              ) {
                void navigator.clipboard.writeText(trackingUrl).catch(() => {});
              }
              patch({ message: `Tracking link copied: ${trackingUrl}` });
              setTimeout(() => setCopied(false), 2500);
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              padding: 12,
              borderRadius: 12,
              backgroundColor: c.inputFill,
              borderWidth: 1,
              borderColor: c.inputBorder,
            }}
          >
            <View style={{ flex: 1 }}>
              <T size={13} color={c.text}>
                {trackingUrl}
              </T>
            </View>
            {copied ? (
              <Check size={18} color={c.success} />
            ) : (
              <Copy size={18} color={c.primaryPressed} />
            )}
          </Pressable>
        </Panel>
      )}

      {rider && i >= 7 && i <= 9 && (
        <Panel variant="white">
          <H>Report delivery issue</H>
          <Select
            label="Reason"
            values={['Customer unavailable', 'Refused', 'Damaged']}
            value={f.Reason}
            on={(v) => field('Reason', v)}
          />
          {!!f.Reason && (
            <Confirm
              title="Report failed delivery"
              on={() => advanceDelivery('Fail')}
            />
          )}
        </Panel>
      )}

      <View style={{ gap: 10 }}>
        <B
          title="Report an issue"
          kind="outline"
          icon={<ShieldCheck size={16} color={c.primaryPressed} />}
          on={() => go('Support')}
        />
        {!rider && i < 5 && (
          <Confirm
            title="Cancel order"
            on={() => advanceDelivery('Cancel')}
          />
        )}
      </View>
    </View>
  );
}
