import { PlanTrip } from './TripTools';
import { ActiveTrips } from './ActiveTrips';
import { balances } from './balances';
import { Pressable, View, useWindowDimensions } from 'react-native';
import {
  PackageCheck,
  Clock3,
  Truck,
  CircleAlert,
  Wallet,
  ChevronRight,
} from 'lucide-react-native';

import { Job, active, stages, money } from '@s2c/shared';
import { useApp, go, patch } from './store';
import { T, H, Sub, Panel, Row, styles, useTheme } from './ui';

export const groups = {
  Active: active,
  Pending: (j: Job) => stages.indexOf(j.status) < 4,
  Completed: (j: Job) => j.status === 'Delivered',
  Failed: (j: Job) => j.status === 'Failed delivery',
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
  const { jobs } = useApp().data!,
    c = useTheme(),
    { width, fontScale } = useWindowDimensions();
  const { pending, paid } = balances(jobs);
  const icons = [Truck, Clock3, PackageCheck, CircleAlert],
    colors = [c.info, c.warning, c.success, c.error];
  return (
    <>
      <PlanTrip />
      <ActiveTrips jobs={jobs.filter(active)} />
      <Row>
        <H>Deliveries</H>
        <Pressable
          accessibilityRole="button"
          onPress={() => showJobs()}
          style={[styles.row, { gap: 4, minHeight: 48 }]}
        >
          <T size={15} bold color={c.accent}>
            View all
          </T>
          <ChevronRight size={16} color={c.accent} />
        </Pressable>
      </Row>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          overflow: 'hidden',
          borderRadius: 16,
          borderColor: c.border,
          borderWidth: 1,
          backgroundColor: c.surface,
          paddingVertical: 8,
        }}
      >
        {Object.entries(groups).map(([key, fn], i) => {
          const Icon = icons[i],
            count = jobs.filter(fn).length;
          return (
            <Pressable
              key={key}
              accessibilityLabel={key + ' deliveries, ' + count}
              accessibilityRole="button"
              onPress={() => showJobs(key)}
              style={({ pressed }) => ({
                gap: 4,
                paddingVertical: 4,
                alignItems: 'center',
                flexBasis: width / fontScale < 368 ? '50%' : '25%',
                backgroundColor: pressed ? c.tint : c.surface,
              })}
            >
              <Icon size={21} color={colors[i]} />
              <T size={21} bold>
                {count}
              </T>
              <T size={13} color={c.muted}>
                {key}
              </T>
            </Pressable>
          );
        })}
      </View>
      <Pressable
        accessibilityRole="button"
        style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
        onPress={() => go('Payments', true)}
      >
        <Panel>
          <Row>
            <View style={styles.row}>
              <Wallet size={21} color={c.accent} />
              <T bold>Cash on delivery</T>
            </View>
            <ChevronRight size={19} color={c.muted} />
          </Row>
          <Row>
            {[
              ['Pending settlement', money(pending)],
              ['Settled COD', money(paid)],
            ].map(([label, amount]) => (
              <View key={label} style={{ flexGrow: 1, gap: 4 }}>
                <Sub>{label}</Sub>
                <T bold size={20} color={c.accent}>
                  {amount}
                </T>
              </View>
            ))}
          </Row>
        </Panel>
      </Pressable>
    </>
  );
}
