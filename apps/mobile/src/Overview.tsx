import { Pressable, View } from 'react-native';
import {
  Clock3,
  ClipboardList,
  CalendarCheck2,
  CornerUpLeft,
  Package,
} from 'lucide-react-native';
import { Job, active, stages, money, date } from '@s2c/shared';
import { useApp, go, patch, openJob } from './store';
import { balances } from './balances';
import { ActiveBatchCard } from './ActiveTrips';
import { MOCK_SELLER_DASHBOARD } from './mockUi';
import { T, H, Sub, Panel, StatusPill, useTheme } from './ui';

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

      {/* Solid violet COD hero card (tap -> Wallet) */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`COD to receive ${money(codMinor)}, ${MOCK_SELLER_DASHBOARD.payoutTiming}. Open wallet`}
        onPress={() => go('Payments', true)}
        style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}
      >
        <Panel variant="primary" padding={20}>
          <T size={13} color={c.primarySoft}>
            COD to receive
          </T>
          <T size={28} bold color={c.onPrimary}>
            {money(codMinor)}
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Clock3 size={15} color={c.onPrimary} />
            <T size={13} color={c.onPrimary}>
              {MOCK_SELLER_DASHBOARD.payoutTiming}
            </T>
          </View>
        </Panel>
      </Pressable>

      {/* 3 lavender stat boxes */}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {stats.map(({ label, value, Icon, filter }) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityLabel={`${label}, ${value}`}
            onPress={() => showJobs(filter)}
            style={({ pressed }) => ({
              flex: 1,
              backgroundColor: pressed ? c.primarySoft : c.surface,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: c.border,
              paddingVertical: 16,
              paddingHorizontal: 10,
              alignItems: 'center',
              gap: 6,
            })}
          >
            <Icon size={22} color={c.primary} />
            <T size={13} color={c.textSecondary}>
              {label}
            </T>
            <T size={20} bold color={c.text}>
              {value}
            </T>
          </Pressable>
        ))}
      </View>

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
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <H>Recent orders</H>
          <Pressable
            accessibilityRole="button"
            onPress={() => showJobs('All')}
            style={{ paddingVertical: 4, paddingHorizontal: 4 }}
          >
            <T size={13} semibold color={c.primary}>
              View all
            </T>
          </Pressable>
        </View>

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
            ? recentJobs.map((j, idx) => (
                <Pressable
                  key={j.id}
                  accessibilityRole="button"
                  onPress={() => openJob(j.id)}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    padding: 16,
                    backgroundColor: pressed ? c.surface : c.card,
                    borderTopWidth: idx === 0 ? 0 : 1,
                    borderColor: c.border,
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
                    <Package size={18} color={c.primary} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T size={15} semibold color={c.text}>
                      {j.id}
                    </T>
                    <Sub size={12}>
                      • {j.quote.km}km • {date(j.created)}
                    </Sub>
                  </View>
                  <StatusPill
                    value={
                      j.status === 'Delivered' ? 'Completed' : j.status
                    }
                  />
                </Pressable>
              ))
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
                    backgroundColor: pressed ? c.surface : c.card,
                    borderTopWidth: idx === 0 ? 0 : 1,
                    borderColor: c.border,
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
                    <Package size={18} color={c.primary} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T size={15} semibold color={c.text}>
                      {o.id}
                    </T>
                    <Sub size={12}>
                      • {o.distanceLabel} • {o.timeLabel}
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
