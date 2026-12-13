import { useState } from 'react';
import { active, money, Snapshot } from '@s2c/shared';
import {
  Bike,
  PackageCheck,
  Package,
  Wallet,
  ArrowUpRight,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  ResponsiveContainer,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Link } from 'react-router-dom';
export function Dashboard({ data }: { data: Snapshot }) {
  const { jobs, users } = data,
    riders = users.filter((u) => u.role === 'Rider'),
    online = riders.filter((u) => u.online),
    done = jobs.filter((activeJob) => activeJob.status === 'Delivered');
  const inTransit = jobs.filter(active).length,
    failed = jobs.filter((j) => j.status === 'Failed delivery').length;
  const pending = done.filter((j) => j.cash !== 'Settled'),
    cod = pending.reduce((n, j) => n + j.cod, 0),
    fees = jobs.filter((j) => j.paid).reduce((n, j) => n + j.quote.fee, 0),
    pay = done.reduce((n, j) => n + j.quote.earnings, 0);
  const assigned = jobs.flatMap((j) => {
    const h = j.history.find((h) => h.status === 'Rider assigned');
    return h ? [(h.at - j.created) / 1000] : [];
  });
  const [hours, setHours] = useState(14);
  const count = hours === 14 ? 7 : hours === 6 ? 6 : 8;
  const duration = (hours * 3600000) / count;
  const buckets = Array.from({ length: count }, (_, i) => {
    const from = Date.now() - (count - i) * duration;
    return {
      time: new Date(from).toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Karachi',
      }),
      Bookings: jobs.filter(
        (j) => j.created >= from && j.created < from + duration,
      ).length,
      Completed: done.filter(
        (j) =>
          j.history.at(-1)!.at >= from &&
          j.history.at(-1)!.at < from + duration,
      ).length,
    };
  });
  const cards = [
    {
      label: 'Active deliveries',
      value: inTransit,
      meta: failed + ' failed',
      Icon: Package,
      url: 'deliveries?scope=active',
    },
    {
      label: 'Completed',
      value: done.length,
      meta: jobs.length + ' total bookings',
      Icon: PackageCheck,
      url: 'deliveries?status=Delivered',
    },
    {
      label: 'Online riders',
      value: online.length,
      meta:
        online.filter((u) => !jobs.some((j) => j.rider === u.id && active(j)))
          .length + ' available',
      Icon: Bike,
      url: 'riders?scope=online',
    },
    {
      label: 'Outstanding COD',
      value: money(cod),
      meta: pending.length + ' pending settlements',
      Icon: Wallet,
      url: 'settlements?scope=outstanding',
    },
  ];
  return (
    <>
      <section className="stats">
        {cards.map(({ label, value, meta, Icon, url }) => (
          <Link className="panel stack metric" to={'/' + url} key={label}>
            <div className="row">
              <span className="tile">
                <Icon />
              </span>
              <span>{label}</span>
              <ArrowUpRight />
            </div>
            <strong>{value}</strong>
            <small>{meta}</small>
          </Link>
        ))}
      </section>
      <div className="charts">
        <section className="panel stack">
          <div className="row">
            <h2>Delivery volume</h2>
            <select
              className="period"
              aria-label="Delivery volume period"
              value={hours}
              onChange={(e) => setHours(+e.target.value)}
            >
              {[6, 14, 24].map((h) => (
                <option key={h} value={h}>
                  Last {h} hours
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-4">
            <span className="key">Bookings</span>
            <span className="key second">Completed</span>
            <small>Pakistan time</small>
          </div>
          <div
            style={{ height: 215 }}
            aria-label={buckets
              .map(
                (b) =>
                  b.time +
                  ' ' +
                  b.Bookings +
                  ' booked ' +
                  b.Completed +
                  ' completed',
              )
              .join(', ')}
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={buckets}
                margin={{ left: -28, right: 18, top: 8 }}
              >
                <defs>
                  <linearGradient id="booking-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0"
                      stopColor="var(--accent)"
                      stopOpacity=".26"
                    />
                    <stop
                      offset="1"
                      stopColor="var(--accent)"
                      stopOpacity=".01"
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke="var(--border)"
                  strokeDasharray="4 4"
                />
                <XAxis
                  dataKey="time"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  stroke="var(--muted)"
                />
                <YAxis
                  allowDecimals={false}
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  stroke="var(--muted)"
                />
                <Tooltip
                  contentStyle={{
                    background: 'var(--surface)',
                    borderRadius: 12,
                  }}
                />
                {['Bookings', 'Completed'].map((key, i) => (
                  <Area
                    key={key}
                    type="monotone"
                    dataKey={key}
                    strokeWidth={2.5}
                    stroke={i ? 'var(--info)' : 'var(--accent)'}
                    fill={i ? 'transparent' : 'url(#booking-fill)'}
                    strokeDasharray={i ? '6 4' : undefined}
                    fillOpacity={1}
                    isAnimationActive={false}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="panel stack performance">
          <h2>Dispatch performance</h2>
          {Object.entries({
            'Assignment success': jobs.length
              ? Math.round((100 * assigned.length) / jobs.length) + '%'
              : '—',
            'Average match': assigned.length
              ? Math.round(
                  assigned.reduce((a, b) => a + b, 0) / assigned.length,
                ) + ' sec'
              : '—',
            'Registered sellers': users.filter((u) => u.role === 'Seller')
              .length,
            'Registered riders': riders.length,
            'Delivery fees': money(fees),
            'Rider compensation': money(pay),
            'Gross margin': money(fees - pay),
          }).map(([k, v]) => (
            <div className="row" key={k}>
              <p>{k}</p>
              <b>{v}</b>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
