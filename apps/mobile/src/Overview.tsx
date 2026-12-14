import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import {
  Clock3,
  ClipboardList,
  CalendarCheck2,
  CornerUpLeft,
  Package,
  ArrowRight,
} from 'lucide-react-native';
import { Job, active, stages, money, date } from '@s2c/shared';
import { useApp, go, patch, openJob, startBooking } from './store';
import { balances } from './balances';
import { ActiveBatchCard } from './ActiveTrips';
import { MOCK_SELLER_DASHBOARD } from './mockUi';
import { illustrations } from './illustrations';
import { T, H, Sub, Panel, StatusPill, Row, useTheme } from './ui';

export const groups = {
  Active: active,
  Delivered: (j: Job) => j.status === 'Delivered',
  Returned: (j: Job) =>
    j.status === 'Returned' ||
    j.status === 'Returning to seller' ||
    j.status === 'Failed delivery',
  Pending: (j: Job) => stages.indexOf(j.status) < 4,
};

export function matches(j: Job, filter: string) {
  return (
    filter === 'All' ||
    (Object.hasOwn(groups, filter)
      ? groups[filter as keyof typeof groups](j)
      : j.status === filter)
  );
}

export function showJobs(filter = 'All') {
  patch({ filter, query: '' });
  go('Deliveries', true);
}

export function SellerSummary() {
  const { me, jobs } = useApp().data!;
  const c = useTheme();
  const { pending } = balances(jobs);

  const isPreview = me.id.startsWith('preview-');
  const codMinor =
    !isPreview && pending > 0
      ? pending
      : MOCK_SELLER_DASHBOARD.codToReceiveMinor;
  const totalOrders =
    !isPreview && jobs.length > 0
      ? jobs.length
      : MOCK_SELLER_DASHBOARD.ordersCount;
  const deliveredCount =
    !isPreview && jobs.length > 0
      ? jobs.filter((j) => j.status === 'Delivered').length
      : MOCK_SELLER_DASHBOARD.deliveredCount;
  const returnsCount =
    !isPreview && jobs.length > 0
      ? jobs.filter(groups.Returned).length
      : MOCK_SELLER_DASHBOARD.returnsCount;

  const recentJobs = jobs.slice(0, 3);
  const storeName = me.business || me.name || 'Zainab Store';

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

      {/* Solid orange COD hero card with flat dot pattern (tap -> Wallet) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`COD to receive ${money(codMinor)}, ${MOCK_SELLER_DASHBOARD.payoutTiming}. Open wallet`}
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
              {MOCK_SELLER_DASHBOARD.payoutTiming}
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
        onPress={() => startBooking()}
        style={({ pressed }) => ({ opacity: pressed ? 0.88 : 1 })}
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
                <T size={13} semibold color={c.primaryPressed}>
                  Create order
                </T>
                <ArrowRight size={14} color={c.primaryPressed} />
              </View>
            </View>
          </View>
        </Panel>
      </Pressable>

      {/* Active batch card */}
      <ActiveBatchCard
        riderName={MOCK_SELLER_DASHBOARD.activeBatch.riderName}
        deliveredCount={MOCK_SELLER_DASHBOARD.activeBatch.deliveredCount}
        totalCount={MOCK_SELLER_DASHBOARD.activeBatch.totalCount}
        onPress={() => {
          const activeJob = jobs.find(active);
          if (activeJob) openJob(activeJob.id);
          else showJobs('Active');
        }}
      />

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

        <View
          style={{
            backgroundColor: c.card,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: c.border,
            overflow: 'hidden',
          }}
        >
          {recentJobs.length > 0
            ? recentJobs.map((j, idx) => {
                const area =
                  j.fields['Delivery address'].split(',')[0] || 'Lahore';
                return (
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
                        {j.id}
                      </T>
                      <Sub size={12}>
                        {area} • {j.quote.km}km • {date(j.created)}
                      </Sub>
                    </View>
                    <StatusPill
                      value={
                        j.status === 'Delivered' ? 'Completed' : j.status
                      }
                    />
                  </Pressable>
                );
              })
            : MOCK_SELLER_DASHBOARD.recentOrders.map((o, idx) => (
                <Pressable
                  key={o.id}
                  accessibilityRole="button"
                  onPress={() => showJobs('All')}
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
                      {o.id}
                    </T>
                    <Sub size={12}>
                      {o.address.split(',')[0]} • {o.distanceLabel} •{' '}
                      {o.timeLabel}
                    </Sub>
                  </View>
                  <StatusPill value={o.status} />
                </Pressable>
              ))}
        </View>
      </View>
    </View>
  );
}
