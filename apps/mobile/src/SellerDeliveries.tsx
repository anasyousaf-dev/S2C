import { useWindowDimensions, View, Pressable } from 'react-native';
import {
  CheckCircle2,
  ChevronRight,
  MapPin,
  Store,
  PackageOpen,
} from 'lucide-react-native';
import { Job, date, money, active, stages } from '@s2c/shared';
import { useApp, patch, openJob } from './store';
import { Label, Surface, s, size, space, useInk } from './design';
import { Action } from './sellerDesign';
import { Input, Select } from './ui';
import { groups } from './Overview';

function Status({ job }: { job: Job }) {
  const c = useInk();
  const tone =
    job.status === 'Delivered'
      ? 'success'
      : job.status === 'Failed delivery'
        ? 'error'
        : active(job)
          ? 'accent'
          : 'body';
  return (
    <View
      style={[
        s.chip,
        {
          backgroundColor: tone === 'body' ? c.soft : c[tone] + '16',
          alignSelf: 'center',
        },
      ]}
    >
      <Label kind="caption" tone={tone} strong>
        {job.status}
      </Label>
    </View>
  );
}

function useListLayout() {
  const { width, height, fontScale } = useWindowDimensions();
  const wide = width / fontScale >= size.breakpoint;
  const sideBySide = wide && height / fontScale < size.compactHeight;
  return { wide, sideBySide };
}
export function SellerList({
  count,
  children,
}: {
  count: number;
  children: React.ReactNode;
}) {
  const { sideBySide } = useListLayout();
  return (
    <View style={sideBySide ? s.cols : s.stack}>
      <View style={sideBySide ? s.column : undefined}>
        <SellerFilters count={count} />
      </View>
      <View style={[s.stack, sideBySide && s.column]}>{children}</View>
    </View>
  );
}
function SellerFilters({ count }: { count: number }) {
  const { query, filter, deliveryOrder } = useApp(),
    c = useInk();
  const { width, fontScale } = useWindowDimensions();
  const { sideBySide } = useListLayout();
  const narrow = sideBySide || width / fontScale < 440;
  return (
    <View style={s.tight}>
      <Input
        label="Search deliveries"
        value={query}
        on={(query) => patch({ query })}
      />
      <View
        style={[
          s.split,
          { columnGap: space.xs, rowGap: space.xs, marginTop: space.sm },
        ]}
      >
        {['All', ...Object.keys(groups)].map((name) => {
          const selected = filter === name;
          return (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => patch({ filter: name })}
              style={({ pressed }) => [
                s.target,
                {
                  flexGrow: 1,
                  borderRadius: size.radius,
                  paddingHorizontal: narrow ? space.xs : space.md,
                  backgroundColor: selected
                    ? c.navy
                    : pressed
                      ? c.line
                      : c.surface,
                },
              ]}
            >
              <Label
                kind="caption"
                strong={selected}
                tone={selected ? 'surface' : 'body'}
              >
                {name}
              </Label>
            </Pressable>
          );
        })}
      </View>
      <View style={s.between}>
        <Select
          compact
          label="Sort"
          value={deliveryOrder}
          values={['Newest', 'Oldest', 'Active first']}
          on={(deliveryOrder) => patch({ deliveryOrder })}
        />
        <Select
          compact
          label="Status"
          value={filter}
          values={['All', ...Object.keys(groups), ...stages]}
          on={(filter) => patch({ filter })}
        />
      </View>
      <View style={s.between}>
        <Label strong>
          {count}
          {query || filter !== 'All' ? ' matching' : ''}
          {count === 1 ? ' delivery' : ' deliveries'}
        </Label>
        {!!(query || filter !== 'All') && (
          <Action
            title="Clear filters"
            kind="text"
            on={() => patch({ query: '', filter: 'All' })}
          />
        )}
      </View>
    </View>
  );
}

export function SellerResults({
  jobs,
  limit,
  more,
}: {
  jobs: Job[];
  limit: number;
  more: () => void;
}) {
  const c = useInk(),
    layout = useListLayout();
  const wide = layout.wide && !layout.sideBySide;
  if (!jobs.length)
    return (
      <Surface>
        <PackageOpen size={size.navIcon} color={c.muted} />
        <Label kind="heading">No deliveries here yet.</Label>
        <Label tone="muted">
          Try another search or clear your filters. New deliveries will appear
          here.
        </Label>
      </Surface>
    );
  return (
    <>
      <View
        style={wide ? [s.split, { justifyContent: 'space-between' }] : s.stack}
      >
        {jobs.slice(0, limit).map((j) => (
          <Pressable
            key={j.id}
            onPress={() => openJob(j.id)}
            accessibilityRole="button"
            style={({ pressed }) => [
              s.card,
              wide && s.column,
              { backgroundColor: pressed ? c.line : c.surface },
            ]}
          >
            <View style={s.between}>
              <Label kind="caption" tone="muted">
                {j.id}
              </Label>
              <Status job={j} />
            </View>
            <View style={s.row}>
              <View style={[s.grow, s.tight]}>
                <Label kind="heading">{j.fields['Customer name']}</Label>
                <Label tone="body">{j.fields['Delivery address']}</Label>
                <Label tone="muted" kind="caption">
                  {date(j.created)} · {j.fields.Service}
                </Label>
              </View>
              <ChevronRight color={c.muted} size={size.icon} />
            </View>
            <View
              style={[
                s.between,
                s.divider,
                { borderColor: c.line, paddingTop: space.md },
              ]}
            >
              <Label strong>{j.cod ? 'COD ' + money(j.cod) : 'Prepaid'}</Label>
              <Label kind="caption" tone="muted">
                Fee {money(j.quote.fee)}
              </Label>
            </View>
          </Pressable>
        ))}
      </View>
      {jobs.length > limit && (
        <Action title="Show more" kind="text" on={more} />
      )}
    </>
  );
}

export function SellerTitle({ job }: { job: Job }) {
  return (
    <View style={s.between}>
      <Label kind="title">{job.id}</Label>
      <Status job={job} />
    </View>
  );
}

export function SellerStops({ job }: { job: Job }) {
  const c = useInk(),
    d = job.fields;
  return (
    <>
      {(['Pickup', 'Delivery'] as const).map((label, i) => {
        const Icon = i ? MapPin : Store;
        return (
          <View key={label} style={[s.row, { alignItems: 'flex-start' }]}>
            <Icon size={size.icon} color={c.muted} />
            <View style={[s.grow, s.tight]}>
              <Label tone="muted" kind="caption">
                {i
                  ? 'Deliver to · ' + d['Customer name']
                  : 'Pickup · ' + d['Contact person']}
              </Label>
              <Label strong>{d[label + ' address']}</Label>
              {!!d[label + ' instructions'] && (
                <Label tone="body" kind="caption">
                  {label} · {d[label + ' instructions']}
                </Label>
              )}
            </View>
          </View>
        );
      })}
      <View
        style={[
          s.between,
          s.divider,
          { paddingTop: space.md, borderColor: c.line },
        ]}
      >
        <Label kind="caption" tone="muted">
          {d.Service}
        </Label>
        <Label strong>{job.cod ? 'COD ' + money(job.cod) : 'Prepaid'}</Label>
      </View>
    </>
  );
}

export function SellerReceipt({ job: j }: { job: Job }) {
  const d = j.fields,
    c = useInk();
  return (
    <Surface>
      <View style={s.between}>
        <Label kind="heading">Receipt</Label>
        <Label kind="caption" tone="muted">
          {d.Service}
        </Label>
      </View>
      <View style={s.tight}>
        <Label kind="caption" tone="muted">
          {date(j.created)} · {j.id}
        </Label>
        <Label>
          {d.Description} · {d.Weight} kg
        </Label>
        {!!d['Special handling'] && (
          <Label tone="body" kind="caption">
            {d['Special handling']}
          </Label>
        )}
      </View>
      <View
        style={[
          s.between,
          s.divider,
          { paddingTop: space.md, borderColor: c.line },
        ]}
      >
        <Label kind="caption" tone="body">
          Delivery fee · {j.paid ? 'Paid' : 'Pending'}
        </Label>
        <Label kind="heading">{money(j.quote.fee)}</Label>
      </View>
      <View style={s.between}>
        <Label kind="caption" tone="body">
          Customer collection
        </Label>
        <Label strong>{j.cod ? money(j.cod) : 'Prepaid'}</Label>
      </View>
      <Label tone="muted" kind="caption">
        {d['Payment method']} · COD {j.cash}
      </Label>
    </Surface>
  );
}

export function SellerHistory({
  job,
  inline = false,
}: {
  job: Job;
  inline?: boolean;
}) {
  const c = useInk();
  const content = (
    <>
      <Label kind="heading">Delivery timeline</Label>
      {job.history
        .slice()
        .reverse()
        .map((h, i) => (
          <View key={i} style={[s.row, { alignItems: 'flex-start' }]}>
            <CheckCircle2
              size={size.icon}
              color={i === 0 ? c.accent : c.muted}
            />
            <View style={[s.grow, s.between]}>
              <Label strong={i === 0} tone={i === 0 ? 'navy' : 'body'}>
                {h.status}
              </Label>
              <Label tone="muted" kind="caption">
                {date(h.at)}
              </Label>
            </View>
          </View>
        ))}
    </>
  );
  return inline ? (
    <View style={s.stack}>{content}</View>
  ) : (
    <Surface>{content}</Surface>
  );
}
