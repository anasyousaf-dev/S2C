import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import {
  Clock3,
  ClipboardList,
  CalendarCheck2,
  CornerUpLeft,
  Package,
  ArrowRight,
  AlertCircle,
} from 'lucide-react-native';
import { money } from '@s2c/shared';
import { apiFetch, type ApiSellerOrder } from './apiClient';
import { useApp, go, patch, openJob, startBooking, run } from './store';
import { ActiveBatchCard } from './ActiveTrips';
import { illustrations } from './illustrations';
import {
  B,
  T,
  H,
  Sub,
  Panel,
  StatusPill,
  Row,
  EmptyState,
  useTheme,
} from './ui';

export function formatOrderStatus(status: string): string {
  const map: Record<string, string> = {
    CREATED: 'Created',
    IN_BATCH: 'In batch',
    OUT_FOR_DELIVERY: 'Out for delivery',
    DELIVERED: 'Completed',
    FAILED_ATTEMPT: 'Failed',
    RETURNED: 'Returned',
    CANCELLED: 'Cancelled',
  };
  return map[status] || status;
}

export function matchesOrderFilter(order: ApiSellerOrder, filter: string) {
  if (filter === 'All') return true;
  if (filter === 'Active') {
    return ['CREATED', 'IN_BATCH', 'OUT_FOR_DELIVERY'].includes(order.status);
  }
  if (filter === 'Delivered') return order.status === 'DELIVERED';
  if (filter === 'Returned') {
    return ['FAILED_ATTEMPT', 'RETURNED'].includes(order.status);
  }
  return order.status === filter;
}

export function showJobs(filter = 'All') {
  patch({ filter, query: '' });
  go('Deliveries', true);
}

export function SellerSummary() {
  const {
    user,
    sellerOrders,
    sellerSummary,
    sellerActiveBatch,
    sellerWallet,
    busy,
  } = useApp();
  const c = useTheme();

  const storeName =
    user?.sellerProfile?.businessName || user?.name || 'Seller Store';
  const approved = Boolean(user?.sellerProfile?.approved);
  const rejectionReason = user?.sellerProfile?.rejectionReason;
  const zoneName = user?.sellerProfile?.zone?.name || 'Lahore';
  const codMinor =
    sellerSummary?.codToReceivePaisa ?? sellerWallet?.codToReceivePaisa ?? 0;
  const totalOrders = sellerSummary?.totalOrders ?? sellerOrders.length;
  const deliveredCount = sellerSummary?.deliveredOrders ?? 0;
  const returnsCount = sellerSummary?.returnedOrders ?? 0;
  const createdCount = sellerSummary?.createdOrders ?? 0;
  const minBatchOrders = sellerSummary?.minBatchOrders ?? 5;
  const payoutLabel = sellerWallet?.payoutScheduleLabel || 'Payout in 2 days';

  const recentOrders = sellerOrders.slice(0, 4);

  const stats = [
    {
      label: 'Orders',
      value: totalOrders,
      Icon: ClipboardList,
      filter: 'All',
    },
    {
      label: 'Delivered',
      value: deliveredCount,
      Icon: CalendarCheck2,
      filter: 'Delivered',
    },
    {
      label: 'Returns',
      value: returnsCount,
      Icon: CornerUpLeft,
      filter: 'Returned',
    },
  ];

  return (
    <View style={{ gap: 20 }}>
      {/* Greeting */}
      <T size={18} semibold color={c.text}>
        Assalam-o-Alaikum, {storeName}
      </T>

      {!approved && (
        <Panel variant="warm">
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
            <AlertCircle
              size={20}
              color={rejectionReason ? c.danger : c.warning}
            />
            <View style={{ flex: 1, gap: 4 }}>
              <T
                size={15}
                semibold
                color={rejectionReason ? c.danger : c.text}
              >
                {rejectionReason
                  ? 'Company approval rejected'
                  : 'Waiting for admin approval'}
              </T>
              <Sub size={13}>
                {rejectionReason
                  ? `Rejected: ${rejectionReason}. Update your business profile or contact S2C operations.`
                  : 'Your company is waiting for approval. You can create orders after admin approval.'}
              </Sub>
            </View>
          </View>
        </Panel>
      )}

      {/* Solid orange COD hero card with flat dot pattern (tap -> Wallet) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`COD to receive ${money(codMinor)}, ${payoutLabel}. Open wallet`}
        onPress={() => go('Payments', true)}
        style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}
      >
        <Panel variant="primary" pattern padding={20}>
          <T size={13} color={c.primarySoft}>
            COD to receive
          </T>
          <T size={30} bold color={c.onPrimary}>
            {money(codMinor)}
          </T>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              alignSelf: 'flex-start',
              backgroundColor: c.onPrimary,
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 999,
            }}
          >
            <Clock3 size={14} color={c.primaryPressed} />
            <T size={12} semibold color={c.primaryPressed}>
              {payoutLabel}
            </T>
          </View>
        </Panel>
      </Pressable>

      {/* 3 stat boxes with orange icon chips */}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {stats.map(({ label, value, Icon, filter }) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityLabel={`${label}, ${value}`}
            onPress={() => showJobs(filter)}
            style={({ pressed }) => ({
              flex: 1,
              backgroundColor: pressed ? c.primaryTintBg : c.card,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: c.border,
              paddingVertical: 14,
              paddingHorizontal: 8,
              alignItems: 'center',
              gap: 6,
            })}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                backgroundColor: c.primarySoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon size={18} color={c.primaryPressed} />
            </View>
            <T size={12} color={c.textSecondary}>
              {label}
            </T>
            <T size={20} bold color={c.text}>
              {value}
            </T>
          </Pressable>
        ))}
      </View>

      {/* Seller Home Info / Promo Banner Card */}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !approved }}
        onPress={() => {
          if (!approved) {
            patch({
              error:
                'Your company is waiting for approval. You can create orders after admin approval.',
            });
            return;
          }
          startBooking();
        }}
        style={({ pressed }) => ({
          opacity: !approved ? 0.65 : pressed ? 0.88 : 1,
        })}
      >
        <Panel variant="warm" padding={12}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View
              style={{
                width: 96,
                height: 74,
                borderRadius: 12,
                overflow: 'hidden',
                borderWidth: 1,
                borderColor: c.border,
                backgroundColor: c.primaryTintBg,
              }}
            >
              <Image
                source={illustrations.sellerHomeBanner}
                contentFit="cover"
                accessibilityLabel="Stacked parcels and motorbike rider ready for pickup"
                style={{ width: '100%', height: '100%' }}
              />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <T size={15} semibold color={c.text}>
                Print labels, we handle the ride
              </T>
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
              >
                <T
                  size={13}
                  semibold
                  color={approved ? c.primaryPressed : c.textSecondary}
                >
                  {approved
                    ? 'Create order'
                    : 'Create order (awaiting approval)'}
                </T>
                {approved && <ArrowRight size={14} color={c.primaryPressed} />}
              </View>
            </View>
          </View>
        </Panel>
      </Pressable>

      {/* Active batch card OR Batch Queue Progress OR Request rider CTA */}
      {sellerActiveBatch ? (
        <ActiveBatchCard
          riderName={
            sellerActiveBatch.riderName
              ? `Rider ${sellerActiveBatch.riderName}`
              : `${sellerActiveBatch.publicCode} • ${sellerActiveBatch.status === 'OFFERED' ? 'Offered to rider' : 'Matching rider'}`
          }
          deliveredCount={sellerActiveBatch.deliveredStops}
          totalCount={sellerActiveBatch.totalStops}
          onPress={() => showJobs('Active')}
        />
      ) : createdCount >= minBatchOrders ? (
        <Panel variant="tint">
          <T size={15} semibold>
            {createdCount} orders ready for dispatch ({zoneName})
          </T>
          <Sub size={12}>
            {approved
              ? 'Group your created parcels into a zone batch and offer to an online verified rider.'
              : 'Batch request unlocks after admin approves your company.'}
          </Sub>
          <B
            title={
              approved
                ? 'Request rider batch'
                : 'Request rider batch (awaiting approval)'
            }
            disabled={!approved}
            busy={busy}
            on={() =>
              void run(async () => {
                await apiFetch('/seller/batches/request', {
                  method: 'POST',
                  body: {},
                });
              }, 'Batch formed and offered to an eligible zone rider.')
            }
          />
        </Panel>
      ) : createdCount > 0 && approved ? (
        <Panel variant="tint">
          <T size={15} semibold>
            {createdCount} of {minBatchOrders} orders queued in {zoneName}
          </T>
          <Sub size={12}>
            Create {minBatchOrders - createdCount} more{' '}
            {minBatchOrders - createdCount === 1 ? 'order' : 'orders'} in{' '}
            {zoneName} to automatically form and offer a rider batch.
          </Sub>
        </Panel>
      ) : null}

      {/* Recent orders */}
      <View style={{ gap: 12 }}>
        <Row nowrap>
          <H>Recent orders</H>
          <Pressable
            accessibilityRole="button"
            onPress={() => showJobs('All')}
            style={{ paddingVertical: 4, paddingHorizontal: 4 }}
          >
            <T size={13} semibold color={c.primaryPressed}>
              View all
            </T>
          </Pressable>
        </Row>

        {recentOrders.length > 0 ? (
          <View
            style={{
              backgroundColor: c.card,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: c.border,
              overflow: 'hidden',
            }}
          >
            {recentOrders.map((order, idx) => {
              const area = order.zoneName || order.address.split(',')[0] || 'Lahore';
              return (
                <Pressable
                  key={order.id}
                  accessibilityRole="button"
                  onPress={() => openJob(order.id)}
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
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      backgroundColor: c.primarySoft,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Package size={18} color={c.primaryPressed} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T size={15} semibold color={c.text}>
                      {order.publicCode}
                    </T>
                    <Sub size={12}>
                      {area} • {order.customerName} •{' '}
                      {order.paymentType === 'COD'
                        ? money(order.amountPaisa)
                        : 'Prepaid'}
                    </Sub>
                  </View>
                  <StatusPill value={formatOrderStatus(order.status)} />
                </Pressable>
              );
            })}
          </View>
        ) : (
          <EmptyState
            illustration={illustrations.emptyOrders}
            icon={Package}
            title="No orders yet"
            description={`Create at least ${minBatchOrders} orders in a zone to dispatch a verified Lahore rider batch.`}
            actionTitle="Create order"
            onAction={() => startBooking()}
          />
        )}
      </View>
    </View>
  );
}
