import React, { useState, useEffect } from 'react';
import { Pressable, Linking, View } from 'react-native';
import {
  ChevronRight,
  Route as RouteIcon,
  Star,
  CornerUpRight,
  Clock3,
  Package,
  RadioTower,
  Copy,
  Check,
  FileText,
  Plus,
  Landmark,
  AlertCircle,
  Download,
} from 'lucide-react-native';
import { money } from '@s2c/shared';
import { setRiderOnline } from './native';
import {
  SellerSummary,
  formatOrderStatus,
  matchesOrderFilter,
} from './Overview';
import { Stops, ActionLine } from './TripTools';
import { MapPanel } from './City';
import { illustrations } from './illustrations';
import { apiFetch, projectStopsToMap } from './apiClient';
import {
  refresh,
  useApp,
  go,
  patch,
  run,
  openJob,
  startBooking,
} from './store';
import {
  H,
  T,
  B,
  Panel,
  HeroBanner,
  Row,
  Toggle,
  StatusPill,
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

function formatShortDate(iso: string) {
  try {
    return new Date(iso).toLocaleString('en-PK', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function BatchOfferScreen() {
  const c = useTheme();
  const { riderCurrent, busy } = useApp();
  const offer = riderCurrent?.offeredBatch || null;

  const computeRemaining = (expiresIso?: string | null) => {
    if (!expiresIso) return 0;
    return Math.max(
      0,
      Math.floor((new Date(expiresIso).getTime() - Date.now()) / 1000),
    );
  };

  const [seconds, setSeconds] = useState(
    computeRemaining(offer?.offerExpiresAt),
  );

  useEffect(() => {
    setSeconds(computeRemaining(offer?.offerExpiresAt));
    if (!offer?.offerExpiresAt) return;
    const id = setInterval(() => {
      setSeconds(computeRemaining(offer.offerExpiresAt));
    }, 1000);
    return () => clearInterval(id);
  }, [offer?.id, offer?.offerExpiresAt]);

  if (!offer) {
    return (
      <EmptyState
        illustration={illustrations.emptyWaiting}
        title="No active batch offer"
        description="Stay online in your Lahore zone and new 5–10 order batches will appear here."
        actionTitle="Back to home"
        onAction={() => go('Home', true)}
      />
    );
  }

  const company = offer.seller.sellerProfile?.businessName || offer.seller.name;
  const offerStops = projectStopsToMap(offer);

  function respond(action: 'accept' | 'decline') {
    if (!offer) return;
    void run(
      async () => {
        await apiFetch(`/rider/batches/${offer.id}/${action}`, {
          method: 'POST',
          body: {},
        });
        await refresh();
        if (action === 'accept') {
          go('Batch route', true);
        } else {
          go('Home', true);
        }
      },
      action === 'accept'
        ? `Accepted ${offer.publicCode}. Head to pickup.`
        : 'Batch offer declined.',
    );
  }

  return (
    <View style={{ gap: 16 }}>
      <Row nowrap>
        <View style={{ gap: 2 }}>
          <T size={12} color={c.textSecondary}>
            New batch offer • {offer.zone.name}
          </T>
          <T size={22} bold color={c.text}>
            {company}
          </T>
        </View>
        <StatusPill
          value={seconds > 0 ? `${seconds}s left` : 'Expired'}
          toneOverride={seconds <= 10 ? 'danger' : 'warning'}
        />
      </Row>

      <MapPanel scene="batch" stops={offerStops} compact />

      <Panel variant="tint" pattern>
        <Sub size={13}>Your earning for this batch</Sub>
        <T size={30} bold color={c.primaryPressed}>
          {money(offer.riderEarningPaisa)}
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
            {offer.zone.name}
          </T>
        </Row>
        <View style={{ height: 1, backgroundColor: c.border }} />
        <Row nowrap>
          <Sub size={14}>Orders in batch</Sub>
          <T size={15} semibold>
            {offer.stops.length} orders
          </T>
        </Row>
        <View style={{ height: 1, backgroundColor: c.border }} />
        <Row nowrap>
          <Sub size={14}>Total parcel / COD value</Sub>
          <T size={15} semibold>
            {money(offer.totalValuePaisa)}
          </T>
        </Row>
        <View style={{ height: 1, backgroundColor: c.border }} />
        <Row nowrap>
          <Sub size={14}>Estimated distance</Sub>
          <T size={15} semibold>
            {offer.totalDistanceKm} km
          </T>
        </Row>
      </Panel>

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <B
            kind="outline"
            title="Decline"
            disabled={busy || seconds === 0}
            on={() => respond('decline')}
          />
        </View>
        <View style={{ flex: 1.5 }}>
          <B
            title="Accept"
            busy={busy}
            disabled={seconds === 0}
            on={() => respond('accept')}
          />
        </View>
      </View>
    </View>
  );
}

export function Home() {
  const {
    user,
    riderCurrent,
    batchStops,
    loadingData,
    socketConnected,
    apiTestMode,
  } = useApp();
  const c = useTheme();
  if (!user) return <LoadingState rows={4} />;
  if (user.role === 'SELLER') return <SellerSummary />;

  const profile = riderCurrent?.riderProfile || user.riderProfile;
  const activeBatch = riderCurrent?.activeBatch || null;
  const offeredBatch = riderCurrent?.offeredBatch || null;
  const limit = riderCurrent?.depositLimit;
  const earnings = riderCurrent?.earnings;

  if (loadingData && !riderCurrent) {
    return <LoadingState rows={4} />;
  }

  if (offeredBatch && !activeBatch) {
    return <BatchOfferScreen />;
  }

  const isOnline = Boolean(profile?.online);
  const approved = Boolean(profile?.approved);
  const docsVerified =
    profile?.cnicStatus === 'VERIFIED' && profile?.licenceStatus === 'VERIFIED';
  const anyDocRejected =
    profile?.cnicStatus === 'REJECTED' ||
    profile?.licenceStatus === 'REJECTED' ||
    profile?.vehicleStatus === 'REJECTED' ||
    Boolean(profile?.rejectionReason);
  const rejectionDetail =
    profile?.rejectionReason ||
    profile?.cnicRejectionReason ||
    profile?.licenceRejectionReason ||
    profile?.vehicleRejectionReason ||
    'Please re-upload clear document photos.';
  const canGoOnline = approved && (docsVerified || apiTestMode);

  const depositTotal = limit?.limitPaisa || 0;
  const depositInUse = limit?.inUsePaisa || 0;
  const depositFree = Math.max(0, limit?.availableLimitPaisa || 0);
  const depositRatio = depositTotal > 0 ? depositInUse / depositTotal : 0;
  const deliveredStops = batchStops.filter(
    (s) => s.status === 'delivered',
  ).length;

  return (
    <View style={{ gap: 18 }}>
      {/* Greeting + Live/Reconnecting + Online pill */}
      <Row nowrap>
        <View style={{ gap: 2, flex: 1 }}>
          <T size={18} semibold color={c.text}>
            Assalam-o-Alaikum, {user.name.split(' ')[0]}
          </T>
          <Sub size={12}>Lahore • {profile?.zone?.name || 'No zone'} rider</Sub>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View
            accessibilityLabel={
              socketConnected ? 'Live connection active' : 'Reconnecting'
            }
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingHorizontal: 9,
              paddingVertical: 4,
              borderRadius: 999,
              backgroundColor: socketConnected ? c.successSoft : c.warningSoft,
            }}
          >
            <View
              style={{
                width: 7,
                height: 7,
                borderRadius: 999,
                backgroundColor: socketConnected ? c.success : c.warning,
              }}
            />
            <T
              size={11}
              semibold
              color={socketConnected ? c.success : c.warning}
            >
              {socketConnected ? 'Live' : 'Reconnecting'}
            </T>
          </View>
          <StatusPill value={isOnline ? 'Online' : 'Offline'} />
        </View>
      </Row>

      {anyDocRejected ? (
        <Panel variant="white">
          <View
            style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}
          >
            <AlertCircle size={20} color={c.danger} />
            <View style={{ flex: 1, gap: 4 }}>
              <T size={14} semibold color={c.danger}>
                Rejected: {rejectionDetail}
              </T>
              <Sub size={12}>
                Re-upload your rejected documents so S2C operations can approve
                your account.
              </Sub>
            </View>
          </View>
          <B
            kind="outline"
            title="Re-upload documents"
            on={() => go('Upload documents')}
          />
        </Panel>
      ) : !approved || (!docsVerified && !apiTestMode) ? (
        <Panel variant="warm">
          <View
            style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}
          >
            <AlertCircle size={18} color={c.warning} />
            <View style={{ flex: 1, gap: 4 }}>
              <T size={14} semibold color={c.text}>
                Documents pending review
              </T>
              <Sub size={12}>
                Admin is reviewing your CNIC, driving licence, and vehicle
                details. You can top up your deposit in Wallet meanwhile.
              </Sub>
            </View>
          </View>
          <B
            kind="outline"
            title="View / upload documents"
            on={() => go('Upload documents')}
          />
        </Panel>
      ) : null}

      {/* Rider Home Banner Strip */}
      <HeroBanner
        source={illustrations.riderHomeBanner}
        height={136}
        alt="Rider cruising along Lahore road with orange delivery route pins"
      />

      {/* Batch availability */}
      <Panel variant={isOnline ? 'tint' : 'white'}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              backgroundColor: isOnline ? c.primary : c.inputFill,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <RadioTower
              size={20}
              color={isOnline ? c.onPrimary : c.textSecondary}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Toggle
              title={isOnline ? 'Online for batches' : 'Offline'}
              value={isOnline}
              on={(v) => {
                if (v && !canGoOnline) {
                  patch({
                    error: anyDocRejected
                      ? `Cannot go online: ${rejectionDetail}`
                      : 'Your rider account and documents must be approved by admin before going online.',
                  });
                  return;
                }
                void run(
                  () => setRiderOnline(v),
                  v
                    ? 'You are online for Lahore zone batches.'
                    : 'You are now offline.',
                );
              }}
            />
          </View>
        </View>
        <Sub size={12}>
          {isOnline
            ? `Receiving 5–10 order batches in ${profile?.zone?.name || 'your zone'} within your deposit limit.`
            : canGoOnline
              ? `Go online to accept batches in ${profile?.zone?.name || 'your Lahore zone'}.`
              : 'Available after admin approves your account and verifies CNIC & licence.'}
        </Sub>
      </Panel>

      {/* Earnings summary */}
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
            <StatusPill value="Paid tonight" toneOverride="onPrimary" />
          </Row>
          <T size={30} bold color={c.onPrimary}>
            {money(earnings?.todayTotalPaisa || 0)}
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
                {money(depositTotal)}
              </T>
            </View>
            <ChevronRight size={18} color={c.textSecondary} />
          </Row>
          <ProgressBar ratio={depositRatio} />
          <Sub size={12}>
            {money(depositInUse)} in use · {money(depositFree)} free
          </Sub>
        </Panel>
      </Pressable>

      {/* Active batch OR Waiting for batch empty state */}
      {activeBatch ? (
        <Panel variant="white">
          <Row nowrap>
            <View style={{ gap: 2 }}>
              <T size={16} semibold>
                {activeBatch.publicCode}
              </T>
              <Sub size={12}>
                {activeBatch.seller.sellerProfile?.businessName ||
                  activeBatch.seller.name}{' '}
                • {activeBatch.stops.length} orders •{' '}
                {activeBatch.totalDistanceKm} km
              </Sub>
            </View>
            <StatusPill value={activeBatch.status} />
          </Row>
          <ProgressBar
            ratio={batchStops.length ? deliveredStops / batchStops.length : 0}
            dots={batchStops.length}
            completedDots={deliveredStops}
          />
          <Sub size={12}>
            {deliveredStops} of {batchStops.length} stops delivered
          </Sub>
          <B title="Open batch route" on={() => go('Batch route')} />
        </Panel>
      ) : (
        <EmptyState
          illustration={illustrations.emptyWaiting}
          title="Waiting for batch"
          description={
            isOnline
              ? 'You are online. New zone batches matching your deposit limit will pop up automatically.'
              : 'Go online to receive 5–10 order batches inside your Lahore zone.'
          }
          actionTitle="Refresh batches"
          onAction={() => void run(() => refresh())}
        />
      )}
    </View>
  );
}

export function Deliveries() {
  const {
    query: q,
    filter: status,
    user,
    sellerOrders,
    loadingData,
    error,
  } = useApp();
  const c = useTheme();
  if (!user) return <LoadingState rows={4} />;
  if (loadingData && !sellerOrders.length) return <LoadingState rows={4} />;

  const seller = user.role === 'SELLER';
  const filters = ['All', 'Active', 'Delivered', 'Returned'];

  if (error && !sellerOrders.length) {
    return (
      <ErrorState message={error} onRetry={() => void run(() => refresh())} />
    );
  }

  const results = sellerOrders.filter(
    (o) =>
      matchesOrderFilter(o, status) &&
      [o.publicCode, o.customerName, o.address, o.zoneName || '']
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );

  return (
    <View style={{ gap: 16 }}>
      <Input label="Search orders" value={q} on={(query) => patch({ query })} />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {filters.map((item) => {
          const selected = status === item;
          return (
            <Pressable
              key={item}
              accessibilityRole="button"
              aria-pressed={selected}
              accessibilityState={{ selected }}
              onPress={() => patch({ filter: item })}
              style={({ pressed }) => ({
                paddingHorizontal: 16,
                minHeight: 48,
                maxWidth: '100%',
                paddingVertical: 4,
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
      </View>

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
          {results.map((order) => (
            <Pressable
              key={order.id}
              accessibilityRole="button"
              onPress={() => openJob(order.id)}
              style={({ pressed }) => ({
                backgroundColor: pressed ? c.primaryTintBg : c.card,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: c.border,
                padding: 16,
                gap: 8,
              })}
            >
              <Row nowrap>
                <View style={{ gap: 2 }}>
                  <T size={15} semibold>
                    {order.publicCode}
                  </T>
                  <Sub size={12}>
                    {order.customerName} • {order.zoneName || 'Lahore'}
                  </Sub>
                </View>
                <StatusPill value={formatOrderStatus(order.status)} />
              </Row>
              <Sub size={13}>{order.address}</Sub>
              <Row nowrap>
                <Sub size={12}>{formatShortDate(order.createdAt)}</Sub>
                <T size={16} semibold color={c.text}>
                  {order.paymentType === 'COD'
                    ? `COD ${money(order.amountPaisa)}`
                    : 'Prepaid'}
                </T>
              </Row>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

export function Finance() {
  const { user, riderWallet, sellerWallet, busy } = useApp();
  const c = useTheme();
  const [paySheet, setPaySheet] = useState<
    'jazzcash' | 'topup' | 'deduct' | null
  >(null);
  const [topupRupees, setTopupRupees] = useState('10000');

  if (!user) return <LoadingState rows={4} />;

  // RIDER WALLET
  if (user.role === 'RIDER') {
    if (!riderWallet) return <LoadingState rows={4} />;
    const dep = riderWallet.deposit;
    const te = riderWallet.todayEarnings;
    const depositRatio =
      dep.limitPaisa > 0 ? Math.min(1, dep.inUsePaisa / dep.limitPaisa) : 0;

    const breakdown = [
      {
        id: 'distance',
        icon: 'distance' as const,
        label: `Distance ${te.distanceKm} km`,
        amountMinor: te.distancePaisa,
      },
      {
        id: 'bonus',
        icon: 'bonus' as const,
        label: `Delivery bonus (${te.deliveredStops})`,
        amountMinor: te.deliveryBonusPaisa,
      },
      {
        id: 'return',
        icon: 'return' as const,
        label: `Return trip (${te.verifiedReturns} verified)`,
        amountMinor: te.returnTripPaisa,
      },
    ];

    return (
      <View style={{ gap: 16 }}>
        <Sub size={13}>S2C • Rider wallet • Lahore, Pakistan</Sub>

        {/* Card 1: Security deposit */}
        <Panel variant="tint">
          <Sub size={13}>Security deposit</Sub>
          <T size={30} bold color={c.text}>
            {money(dep.balancePaisa)}
          </T>
          <ProgressBar ratio={depositRatio} />
          <T size={13} color={c.text}>
            {money(dep.inUsePaisa)} in use · {money(dep.freePaisa)} free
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
              Today you earned {money(te.totalPaisa)}
            </T>
            <StatusPill value={te.payoutTiming} toneOverride="info" />
          </Row>

          <View style={{ gap: 0 }}>
            {breakdown.map((row, idx) => {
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
              {money(riderWallet.cashToTransferPaisa)}
            </T>
          </View>
          <B
            title={
              riderWallet.cashToTransferPaisa > 0
                ? 'Pay now via JazzCash'
                : 'All COD settled'
            }
            disabled={riderWallet.cashToTransferPaisa <= 0 || busy}
            on={() => setPaySheet('jazzcash')}
          />
          {riderWallet.cashToTransferPaisa > 0 &&
            dep.balancePaisa >= riderWallet.cashToTransferPaisa && (
              <Pressable
                accessibilityRole="button"
                onPress={() => setPaySheet('deduct')}
                style={{ alignItems: 'center', paddingTop: 4 }}
              >
                <T size={13} color={c.primarySoft}>
                  Or deduct from security deposit
                </T>
              </Pressable>
            )}
        </Panel>

        {/* Transaction history list (from immutable ledger) */}
        <View style={{ gap: 10 }}>
          <H>Transaction history</H>
          {riderWallet.transactions.length ? (
            <Panel variant="white" padding={0}>
              {riderWallet.transactions.map((tx, idx) => (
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
                      {tx.type.replace(/_/g, ' ')}
                    </T>
                    <Sub size={12}>
                      {tx.note || formatShortDate(tx.createdAt)}
                    </Sub>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <T size={16} semibold>
                      {tx.amountPaisa < 0 ? '-' : '+'}
                      {money(Math.abs(tx.amountPaisa))}
                    </T>
                    <Sub size={11}>{formatShortDate(tx.createdAt)}</Sub>
                  </View>
                </View>
              ))}
            </Panel>
          ) : (
            <EmptyState
              illustration={illustrations.emptyOrders}
              title="No ledger entries yet"
              description="Top up your security deposit or complete deliveries to see wallet entries."
            />
          )}
        </View>

        <Sheet open={!!paySheet} close={() => setPaySheet(null)}>
          <H>
            {paySheet === 'topup'
              ? 'Top up security deposit'
              : paySheet === 'deduct'
                ? 'Deduct COD from deposit'
                : 'Transfer COD via JazzCash'}
          </H>
          <Sub size={14}>
            {paySheet === 'topup'
              ? 'Increase your deposit to carry higher-value batches in Lahore.'
              : paySheet === 'deduct'
                ? `Settle ${money(riderWallet.cashToTransferPaisa)} from your security deposit. Top up later to restore full limit.`
                : `Transfer the full collected ${money(riderWallet.cashToTransferPaisa)} to S2C. Your daily earning (${money(te.totalPaisa)}) is paid tonight.`}
          </Sub>
          {paySheet === 'topup' && (
            <Input
              label="Deposit amount (PKR)"
              value={topupRupees}
              on={setTopupRupees}
            />
          )}
          <B
            busy={busy}
            title={
              paySheet === 'topup'
                ? `Confirm PKR ${Number(topupRupees || 0).toLocaleString()} top-up`
                : paySheet === 'deduct'
                  ? 'Confirm deposit deduction'
                  : 'Confirm JazzCash transfer'
            }
            on={() => {
              const mode = paySheet;
              setPaySheet(null);
              void run(
                async () => {
                  if (mode === 'topup') {
                    const rupees = Math.max(500, Number(topupRupees || 0));
                    await apiFetch('/payments/deposit-topup', {
                      method: 'POST',
                      body: { amountPaisa: Math.round(rupees * 100) },
                    });
                  } else if (mode === 'deduct') {
                    await apiFetch('/rider/wallet/deduct-from-deposit', {
                      method: 'POST',
                      body: {},
                    });
                  } else {
                    await apiFetch('/payments/rider-cod-transfer', {
                      method: 'POST',
                      body: {},
                    });
                  }
                },
                mode === 'topup'
                  ? 'Security deposit topped up.'
                  : 'COD cash settled and limit updated.',
              );
            }}
          />
        </Sheet>
      </View>
    );
  }

  // SELLER WALLET (combined delivery & system fees ONLY — never shows rider pay split)
  if (!sellerWallet) return <LoadingState rows={4} />;
  const inv = sellerWallet.currentInvoice;

  return (
    <View style={{ gap: 20 }}>
      {/* Orange COD balance hero card */}
      <Panel variant="primary" pattern padding={20}>
        <T size={13} color={c.primarySoft}>
          COD balance to receive
        </T>
        <T size={30} bold color={c.onPrimary}>
          {money(sellerWallet.codToReceivePaisa)}
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Clock3 size={15} color={c.onPrimary} />
          <T size={13} color={c.onPrimary}>
            {sellerWallet.payoutScheduleLabel} • Settled within 2–3 days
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
          {inv ? (
            <StatusPill
              value={inv.status === 'PAID' ? 'Paid' : 'Due'}
              toneOverride={inv.status === 'PAID' ? 'success' : 'danger'}
            />
          ) : (
            <StatusPill value="No dues" toneOverride="success" />
          )}
        </Row>
        {inv ? (
          <>
            <Sub size={13}>
              {inv.invoiceNumber} • {inv.ordersCount} orders (
              {inv.deliveredCount} delivered, {inv.returnedCount} returned)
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
                <Sub size={12}>{inv.feeLabel}</Sub>
                <T size={18} bold>
                  {money(inv.combinedFeesPaisa)}
                </T>
              </View>
              {inv.status === 'PAID' ? (
                <StatusPill value="Paid" toneOverride="success" />
              ) : (
                <B
                  title="Pay via JazzCash"
                  busy={busy}
                  on={() =>
                    void run(async () => {
                      await apiFetch(`/payments/weekly-invoice/${inv.id}/pay`, {
                        method: 'POST',
                        body: {},
                      });
                    }, 'Weekly invoice paid and marked clear.')
                  }
                />
              )}
            </View>
          </>
        ) : (
          <Sub size={13}>
            Weekly invoices are generated every Sunday at 12:00 AM PKT covering
            Monday–Sunday combined delivery & system fees.
          </Sub>
        )}
      </Panel>

      {/* Manage payout bank account row */}
      <Panel variant="white" padding={12}>
        <ActionLine
          icon={Landmark}
          title="Manage payout bank account"
          detail={
            sellerWallet.payoutAccount?.accountNumber
              ? `Connected • ${sellerWallet.payoutAccount.accountNumber}`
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
        {!sellerWallet.payouts.length ? (
          <EmptyState
            illustration={illustrations.emptyOrders}
            title="No payouts yet"
            description="Completed COD orders appear here once scheduled for 2–3 day settlement."
          />
        ) : (
          <Panel variant="white" padding={0}>
            {sellerWallet.payouts.map((p, idx) => (
              <View
                key={p.id}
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
                    COD Payout
                  </T>
                  <Sub size={12}>
                    Scheduled {formatShortDate(p.scheduledFor)}
                  </Sub>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <T size={16} semibold>
                    {money(p.amountPaisa)}
                  </T>
                  <StatusPill value={p.status} />
                </View>
              </View>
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
      <B title={title} kind="dangerOutline" on={() => set(true)} />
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

export function Delivery() {
  const { user, sellerOrders, id, busy } = useApp();
  const c = useTheme();
  const [copied, setCopied] = useState(false);

  if (!user) return <LoadingState rows={4} />;
  const order = sellerOrders.find((x) => x.id === id) || sellerOrders[0];

  if (!order) {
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

  const timelineSteps = [
    { label: 'Created', done: true },
    {
      label: 'Rider assigned',
      done: [
        'IN_BATCH',
        'OUT_FOR_DELIVERY',
        'DELIVERED',
        'FAILED_ATTEMPT',
        'RETURNED',
      ].includes(order.status),
    },
    {
      label: 'Picked up',
      done: [
        'OUT_FOR_DELIVERY',
        'DELIVERED',
        'FAILED_ATTEMPT',
        'RETURNED',
      ].includes(order.status),
    },
    {
      label:
        order.status === 'RETURNED' || order.status === 'FAILED_ATTEMPT'
          ? 'Returned'
          : 'Delivered',
      done: ['DELIVERED', 'FAILED_ATTEMPT', 'RETURNED'].includes(order.status),
    },
  ];

  return (
    <View style={{ gap: 16 }}>
      <Row nowrap>
        <View style={{ gap: 2 }}>
          <T size={22} bold>
            {order.publicCode}
          </T>
          <Sub size={12}>{formatShortDate(order.createdAt)}</Sub>
        </View>
        <StatusPill value={formatOrderStatus(order.status)} />
      </Row>

      {/* Order status timeline */}
      <Panel variant="white">
        <H>Status timeline</H>
        <View style={{ gap: 12 }}>
          {timelineSteps.map((step, idx) => (
            <View
              key={step.label}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
            >
              <View
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 999,
                  backgroundColor: step.done ? c.primary : c.border,
                }}
              />
              <T
                size={14}
                semibold={step.done}
                color={step.done ? c.text : c.textSecondary}
              >
                {idx + 1}. {step.label}
              </T>
            </View>
          ))}
        </View>
      </Panel>

      {/* Customer info card */}
      <Panel variant="white">
        <H>Customer info</H>
        <Stops
          pickup={user.sellerProfile?.pickupAddress || 'Seller pickup, Lahore'}
          drop={order.address}
          origin={`Pickup • ${user.sellerProfile?.businessName || user.name}`}
          destination={`Customer • ${order.customerName} (${order.customerPhone})`}
        />
      </Panel>

      {/* Amount card tinted (never shows rider pay split to seller) */}
      <Panel variant="tint">
        <H>Amount</H>
        <Row nowrap>
          <Sub size={14}>Customer payment</Sub>
          <T size={16} semibold color={c.text}>
            {order.paymentType === 'COD'
              ? `COD ${money(order.amountPaisa)}`
              : 'Prepaid'}
          </T>
        </Row>
        <Row nowrap>
          <Sub size={14}>{order.feeLabel}</Sub>
          <T size={14} semibold color={c.text}>
            {money(order.combinedFeePaisa)}
          </T>
        </Row>
        {order.batch?.riderName && (
          <Row nowrap>
            <Sub size={14}>Assigned rider</Sub>
            <T size={14} semibold>
              {order.batch.riderName}
            </T>
          </Row>
        )}
      </Panel>

      {/* Parcel label preview + Download PDF */}
      <View style={{ gap: 10 }}>
        <H>Parcel label</H>
        <ParcelLabelPreview
          orderNo={order.publicCode}
          customerName={order.customerName}
          address={order.address}
          paymentMethod={order.paymentType === 'PREPAID' ? 'Prepaid' : 'COD'}
          amountPkr={String(Math.round(order.amountPaisa / 100))}
        />
        <B
          kind="outline"
          title="Open printable PDF label"
          icon={<Download size={16} color={c.primaryPressed} />}
          on={() => void Linking.openURL(order.labelUrl)}
        />
      </View>

      {/* Tracking link row with Copy icon */}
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
              void navigator.clipboard
                .writeText(order.trackingUrl)
                .catch(() => {});
            }
            patch({ message: `Tracking link copied: ${order.trackingUrl}` });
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
              {order.trackingUrl}
            </T>
          </View>
          {copied ? (
            <Check size={18} color={c.success} />
          ) : (
            <Copy size={18} color={c.primaryPressed} />
          )}
        </Pressable>
      </Panel>

      {order.status === 'CREATED' && (
        <Confirm
          title="Cancel order"
          on={() =>
            void run(async () => {
              if (busy) return;
              await apiFetch(`/orders/${order.id}/cancel`, {
                method: 'POST',
                body: {},
              });
              go('Deliveries', true);
            }, `Order ${order.publicCode} cancelled.`)
          }
        />
      )}
    </View>
  );
}
