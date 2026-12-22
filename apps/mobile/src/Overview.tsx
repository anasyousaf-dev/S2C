import { PlanTrip } from './TripTools';
import { balances } from './balances';
import { Pressable, View, useWindowDimensions } from 'react-native';
import {
  Package,
  MapPin,
  ChevronRight,
  Truck,
  Wallet,
} from 'lucide-react-native';
import { Job, active, stages, money, date } from '@s2c/shared';
import { useApp, go, patch, openJob } from './store';
import { Label, Surface, Action, s, size, space, useInk } from './sellerDesign';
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
function Featured({ jobs }: { jobs: Job[] }) {
  const { width, fontScale } = useWindowDimensions();
  const c = useInk(),
    job = jobs[0];
  if (!job) return null;
  const stage = stages.indexOf(job.status),
    returning = stage === 12;
  const pickup = stage < 7 || returning;
  const current = returning ? 0 : stage >= 8 ? 2 : stage >= 7 ? 1 : 0;
  return (
    <View style={s.tight}>
      <View style={s.between}>
        <Label kind="heading">
          {jobs.length} active {jobs.length === 1 ? 'delivery' : 'deliveries'}
        </Label>
        <Action title="View all" kind="text" on={() => showJobs('Active')} />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Open tracking and delivery details"
        onPress={() => openJob(job.id)}
        style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
      >
        <Surface>
          <View style={s.row}>
            <Truck color={c.navy} size={size.icon} />
            <View style={s.grow}>
              <Label strong>{job.status}</Label>
              <Label kind="caption" tone="muted">
                {job.fields['Customer name']} · {job.id}
              </Label>
            </View>
            <ChevronRight size={size.icon} color={c.muted} />
          </View>
          <View
            style={
              width / fontScale < 320
                ? s.tight
                : [s.row, { alignItems: 'flex-start' }]
            }
          >
            {(returning
              ? ['Returning', 'Returned']
              : ['Assigned', 'Picked up', 'On the way', 'Delivered']
            ).map((label, i) => (
              <View
                key={label}
                style={width / fontScale < 320 ? s.row : [s.grow, s.tight]}
              >
                <View
                  style={[
                    s.track,
                    width / fontScale < 320 && { flex: 0, width: space.xl },
                    { backgroundColor: i <= current ? c.accent : c.line },
                  ]}
                />
                <Label
                  strong={i === current}
                  kind="caption"
                  tone={i === current ? 'navy' : 'muted'}
                >
                  {label}
                </Label>
              </View>
            ))}
          </View>
          <View style={s.row}>
            <MapPin color={c.muted} size={space.lg} />
            <Label tone="body" kind="caption">
              {job.fields[pickup ? 'Pickup address' : 'Delivery address']}
            </Label>
          </View>
        </Surface>
      </Pressable>
    </View>
  );
}
function Recent({ jobs }: { jobs: Job[] }) {
  const c = useInk();
  return (
    <View style={s.tight}>
      <View style={s.between}>
        <Label kind="heading">Recent activity</Label>
        <Action kind="text" title="View all" on={() => showJobs()} />
      </View>
      {jobs.length ? (
        <View
          style={[
            s.inset,
            { backgroundColor: c.surface, borderRadius: size.radius },
          ]}
        >
          {jobs.map((j, i) => (
            <Pressable
              key={j.id}
              accessibilityRole="button"
              onPress={() => openJob(j.id)}
              style={({ pressed }) => [
                s.item,
                i > 0 && s.divider,
                {
                  borderColor: c.line,
                  backgroundColor: pressed ? c.soft : c.surface,
                },
              ]}
            >
              <View style={[s.grow, s.tight]}>
                <View style={s.between}>
                  <Label strong>{j.fields['Customer name']}</Label>
                  <Label
                    kind="caption"
                    tone={
                      j.status === 'Delivered'
                        ? 'success'
                        : j.status === 'Failed delivery'
                          ? 'error'
                          : 'muted'
                    }
                  >
                    {j.status}
                  </Label>
                </View>
                <Label kind="caption" tone="body">
                  {j.fields['Delivery address']}
                </Label>
                <Label kind="caption" tone="muted">
                  {j.id} · {date(j.created)} · {j.fields.Service}
                </Label>
                <Label kind="caption" tone="muted">
                  {j.cod ? 'COD ' + money(j.cod) : 'Prepaid'} · Fee{' '}
                  {money(j.quote.fee)}
                </Label>
              </View>
              <ChevronRight size={size.icon} color={c.muted} />
            </Pressable>
          ))}
        </View>
      ) : (
        <Surface>
          <Package size={size.navIcon} color={c.muted} />
          <Label strong>No recent deliveries</Label>
          <Label tone="muted">
            Completed and unsuccessful deliveries will appear here.
          </Label>
        </Surface>
      )}
    </View>
  );
}
export function SellerSummary() {
  const { jobs } = useApp().data!,
    c = useInk(),
    { width, fontScale } = useWindowDimensions();
  const wide = width / Math.max(1, fontScale) >= size.breakpoint;
  const { pending, paid } = balances(jobs);
  const column = wide ? [s.group, s.column] : s.group;
  const available =
    (wide
      ? (Math.min(size.max, width) - space.xl * 2) * 0.48
      : width - space.lg * 2) / fontScale;
  const metrics = Object.entries(groups);
  const rows =
    available < 340 ? [metrics.slice(0, 2), metrics.slice(2)] : [metrics];
  return (
    <View style={wide ? s.cols : s.group}>
      <View style={column}>
        <View style={s.stack}>
          <PlanTrip />
        </View>
        <Featured jobs={jobs.filter(active)} />
      </View>
      <View style={column}>
        <View style={s.stack}>
          <Label kind="heading">Delivery overview</Label>
          {rows.map((row) => (
            <View key={row[0][0]} style={{ flexDirection: 'row' }}>
              {row.map(([key, fn]) => {
                const count = jobs.filter(fn).length;
                const failed = key === 'Failed' && count > 0;
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityLabel={key + ' deliveries, ' + count}
                    onPress={() => showJobs(key)}
                    style={({ pressed }) => [
                      s.stat,
                      {
                        flex: 1,
                        minWidth: 0,
                        backgroundColor: pressed ? c.line : c.bg,
                      },
                    ]}
                  >
                    <Label strong tone={failed ? 'error' : 'navy'}>
                      {count}
                    </Label>
                    <Label kind="caption" tone={failed ? 'error' : 'muted'}>
                      {key}
                    </Label>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => go('Payments', true)}
          style={({ pressed }) => [s.stack, { opacity: pressed ? 0.75 : 1 }]}
        >
          <View style={s.row}>
            <Wallet size={size.icon} color={c.muted} />
            <View style={s.grow}>
              <Label strong>Cash on delivery</Label>
            </View>
            <ChevronRight size={size.icon} color={c.muted} />
          </View>
          <View style={s.split}>
            {[
              ['Pending settlement', money(pending)],
              ['Settled COD', money(paid)],
            ].map(([label, value]) => (
              <View
                key={label}
                style={[
                  s.tight,
                  { flexBasis: available < 380 ? '100%' : '50%' },
                ]}
              >
                <Label kind="caption" tone="muted">
                  {label}
                </Label>
                <Label kind="money">{value}</Label>
              </View>
            ))}
          </View>
        </Pressable>
        <Recent jobs={jobs.filter((j) => !active(j)).slice(0, 3)} />
      </View>
    </View>
  );
}
