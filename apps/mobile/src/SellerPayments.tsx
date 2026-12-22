import { Pressable, View, useWindowDimensions } from 'react-native';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  Landmark,
  Receipt,
} from 'lucide-react-native';
import { date, type Job } from '@s2c/shared';
import { Label, Surface, s, size, space, useInk } from './design';
import { Action } from './sellerDesign';
import { Select } from './ui';
import { openJob } from './store';

type PaymentsProps = {
  pending: string;
  settled: string;
  breakdown: [string, string][];
  failed: boolean;
  expanded: boolean;
  toggleBreakdown: () => void;
  hidden: boolean;
  toggleAmounts: () => void;
  bankDetails: () => void;
  filter: string;
  statuses: string[];
  choose: (status: string) => void;
  transactions: Job[];
  status: (job: Job) => string;
  amount: (value: number) => string;
  showMore?: () => void;
};

function Transaction({
  job,
  status,
  amount,
  first,
}: {
  job: Job;
  status: string;
  amount: PaymentsProps['amount'];
  first: boolean;
}) {
  const c = useInk();
  const tone =
    status === 'Settlement failed'
      ? 'error'
      : status === 'Settled'
        ? 'success'
        : status === 'Pending'
          ? 'warning'
          : 'body';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="View receipt"
      onPress={() => openJob(job.id)}
      style={({ pressed }) => [
        s.stack,
        {
          paddingVertical: space.lg,
          backgroundColor: pressed ? c.soft : c.surface,
        },
        !first && [s.divider, { borderColor: c.line }],
      ]}
    >
      <View style={s.between}>
        <Label strong kind="caption" tone="body">
          {job.id}
        </Label>
        <View
          style={[
            s.chip,
            {
              backgroundColor: tone === 'body' ? c.soft : c[tone] + '16',
              alignSelf: 'center',
            },
          ]}
        >
          <Label strong kind="caption" tone={tone}>
            {status}
          </Label>
        </View>
      </View>
      <View style={s.row}>
        <View style={[s.grow, s.tight]}>
          <Label kind="heading">COD {amount(job.cod)}</Label>
          <Label tone="body" kind="caption">
            Delivery fee {amount(job.quote.fee)} ·{' '}
            {job.paid ? 'Paid' : 'Pending'}
          </Label>
          <Label tone="muted" kind="caption">
            {job.fields.Service} · {date(job.created)}
          </Label>
        </View>
        <ChevronRight color={c.muted} size={size.icon} />
      </View>
    </Pressable>
  );
}

export function SellerPayments({
  pending,
  settled,
  breakdown,
  failed,
  expanded,
  toggleBreakdown,
  hidden,
  toggleAmounts,
  bankDetails,
  filter,
  statuses,
  choose,
  transactions,
  status,
  amount,
  showMore,
}: PaymentsProps) {
  const c = useInk(),
    { width, fontScale } = useWindowDimensions();
  const wide = width / fontScale >= size.breakpoint;
  const Visibility = hidden ? Eye : EyeOff;
  const Indicator = expanded ? ChevronUp : ChevronDown;
  return (
    <View style={wide ? s.cols : s.stack}>
      <View style={[s.stack, wide && s.column]}>
        <Surface>
          <View style={s.tight}>
            <View style={s.row}>
              <View style={s.grow}>
                <Label strong>Pending COD settlement</Label>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={hidden ? 'Show amounts' : 'Hide amounts'}
                onPress={toggleAmounts}
                style={({ pressed }) => [
                  s.target,
                  {
                    backgroundColor: pressed ? c.line : c.soft,
                    borderRadius: size.radius,
                  },
                ]}
              >
                <Visibility size={size.icon} color={c.navy} />
              </Pressable>
            </View>
            <Label kind="money">{pending}</Label>
            <Label kind="caption" tone="muted">
              Awaiting settlement · Excludes failed transfers.
            </Label>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            onPress={toggleBreakdown}
            style={({ pressed }) => [
              s.between,
              s.divider,
              {
                paddingTop: space.md,
                borderColor: c.line,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <View style={s.tight}>
              <Label kind="caption" tone="body">
                Settled COD
              </Label>
              <Label kind="money">{settled}</Label>
            </View>
            <View style={[s.row, { minHeight: size.target }]}>
              <Label tone="accent" strong kind="caption">
                {expanded ? 'Hide details' : 'Breakdown'}
              </Label>
              <Indicator color={c.accent} size={size.icon} />
            </View>
          </Pressable>
          {expanded && (
            <View
              style={[
                s.stack,
                s.divider,
                { borderColor: c.line, paddingTop: space.lg },
              ]}
            >
              {breakdown.map(([label, value]) => {
                const warning = failed && label === 'Failed settlements';
                return (
                  <View key={label} style={s.between}>
                    <Label kind="caption" tone={warning ? 'error' : 'body'}>
                      {label}
                    </Label>
                    <Label strong tone={warning ? 'error' : 'navy'}>
                      {value}
                    </Label>
                  </View>
                );
              })}
            </View>
          )}
        </Surface>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Bank details"
          onPress={bankDetails}
          style={({ pressed }) => [
            s.card,
            s.row,
            {
              minHeight: size.button,
              backgroundColor: pressed ? c.line : c.surface,
            },
          ]}
        >
          <Landmark size={size.icon} color={c.muted} />
          <View style={s.grow}>
            <Label strong>Bank details</Label>
          </View>
          <ChevronRight size={size.icon} color={c.muted} />
        </Pressable>
      </View>
      <View style={[s.tight, wide && s.column]}>
        <View style={s.between}>
          <Label kind="heading">Transactions</Label>
          <Select
            compact
            label="Status"
            value={filter}
            values={statuses}
            on={choose}
          />
        </View>
        {!transactions.length ? (
          <Surface>
            <Receipt size={size.navIcon} color={c.muted} />
            <Label strong>No transactions yet.</Label>
            <Label tone="muted" kind="caption">
              {filter === 'All'
                ? 'Your delivery fees and COD activity will appear here.'
                : 'Choose another status to see more transactions.'}
            </Label>
          </Surface>
        ) : (
          <View
            style={[
              s.inset,
              { backgroundColor: c.surface, borderRadius: size.radius },
            ]}
          >
            {transactions.map((job, i) => (
              <Transaction
                key={job.id}
                job={job}
                first={i === 0}
                status={status(job)}
                amount={amount}
              />
            ))}
          </View>
        )}
        {showMore && <Action title="Show more" kind="text" on={showMore} />}
      </View>
    </View>
  );
}
