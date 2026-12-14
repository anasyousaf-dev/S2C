import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Layers, MapPin, Banknote, TrendingDown, X } from 'lucide-react';
import {
  Status,
  LahoreZonesMap,
  EmptyState,
  ErrorState,
} from '@s2c/design-tokens/web';
import {
  state,
  formatPkr,
  loadAllAdminData,
  type ApiBatch,
} from './service';

export function Dashboard() {
  const { overview, batches, error } = state();
  const [selectedBatch, setSelectedBatch] = useState<ApiBatch | null>(null);

  if (!overview) {
    return (
      <section className="panel">
        <ErrorState
          message={error || 'Unable to load operations overview.'}
          onRetry={() => void loadAllAdminData()}
        />
      </section>
    );
  }

  const stats = [
    {
      id: 'batches',
      label: 'Active batches',
      value: String(overview.stats.activeBatches),
      trend: `${overview.zones.length} active Lahore zones`,
      to: '/batches',
      Icon: Layers,
    },
    {
      id: 'deliveries',
      label: 'Deliveries today',
      value: String(overview.stats.deliveriesToday),
      trend: `${overview.stats.pendingApprovals} pending approvals`,
      to: '/batches',
      Icon: MapPin,
    },
    {
      id: 'cod',
      label: 'COD collected today',
      value: formatPkr(overview.stats.codCollectedTodayPaisa),
      trend: 'Verified OTP + photo handovers',
      to: '/payments',
      Icon: Banknote,
    },
    {
      id: 'returns',
      label: 'Returns rate',
      value: `${overview.stats.returnsPercent}%`,
      trend: 'Proof-verified attempts only',
      to: '/disputes',
      Icon: TrendingDown,
    },
  ];

  const visibleBatches = batches.slice(0, 6);

  return (
    <div className="section-stack">
      {/* Lahore Skyline Admin Hero Strip */}
      <section className="hero-strip">
        <div className="stack" style={{ gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Status value="Live dispatch" />
            <small>{overview.zones.length} active Lahore zones</small>
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 700 }}>
            Lahore Zone Operations Hub
          </h2>
          <p>
            Track 5–10 order rider batches, verify OTP & photo proof bundles,
            and clear Sunday weekly invoices in one live console.
          </p>
          <div className="zone-pills">
            {overview.zones.slice(0, 6).map((z) => (
              <span key={z.id} className="zone-chip">
                {z.name} ({z.activeBatches})
              </span>
            ))}
          </div>
        </div>
        <img
          src="/admin-hero.jpg"
          alt="Lahore skyline with Badshahi Mosque, Minar-e-Pakistan, and active delivery routes"
        />
      </section>

      {/* 4 Stat Cards with orange icon chips */}
      <section className="stats" aria-label="Key metrics">
        {stats.map((stat) => {
          const Icon = stat.Icon;
          return (
            <Link key={stat.id} to={stat.to} className="metric">
              <div className="metric-head">
                <span className="icon-chip" style={{ width: 34, height: 34 }}>
                  <Icon size={17} />
                </span>
                <span>{stat.label}</span>
              </div>
              <strong>{stat.value}</strong>
              <small>{stat.trend}</small>
            </Link>
          );
        })}
      </section>

      {/* Bottom 2-column grid: Lahore Zone Map + Live Batches */}
      <div className="overview-grid">
        <section
          className="panel stack"
          style={{ background: 'var(--warmSection)' }}
        >
          <div>
            <h2>Lahore Zone Map</h2>
            <p>Active routes for today’s batches</p>
          </div>
          <LahoreZonesMap />
        </section>

        <section className="stack">
          <div className="row">
            <h2>Live batches</h2>
            <Link to="/batches">View all</Link>
          </div>
          <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
            {visibleBatches.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Batch</th>
                      <th>Company</th>
                      <th>Rider</th>
                      <th>Stops</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleBatches.map((batch) => (
                      <tr
                        key={batch.id}
                        onClick={() => setSelectedBatch(batch)}
                      >
                        <td>
                          <strong>{batch.publicCode}</strong>
                        </td>
                        <td>
                          {batch.seller.sellerProfile?.businessName ||
                            batch.seller.name}
                        </td>
                        <td>
                          {batch.rider?.name ||
                            batch.offeredRider?.name ||
                            'Unassigned'}
                        </td>
                        <td>{batch.stops.length}</td>
                        <td>
                          <Status value={batch.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                imageSrc="/empty-orders.jpg"
                title="No batches yet"
                description="Batches appear here automatically once a seller creates 5+ orders in a zone."
              />
            )}
          </div>
          <small style={{ textAlign: 'right' }}>
            Showing {visibleBatches.length} of {batches.length} total batches
          </small>
        </section>
      </div>

      {/* Batch detail drawer/modal */}
      {selectedBatch && (
        <dialog open onCancel={() => setSelectedBatch(null)}>
          <div className="stack">
            <div className="row">
              <div>
                <h2>
                  {selectedBatch.publicCode} •{' '}
                  {selectedBatch.seller.sellerProfile?.businessName ||
                    selectedBatch.seller.name}
                </h2>
                <small>
                  {selectedBatch.rider?.name || 'Unassigned'} •{' '}
                  {selectedBatch.zone.name} Zone •{' '}
                  {selectedBatch.totalDistanceKm} km
                </small>
              </div>
              <button
                type="button"
                className="icon"
                aria-label="Close"
                onClick={() => setSelectedBatch(null)}
              >
                <X size={18} />
              </button>
            </div>
            <Status value={selectedBatch.status} />
            <div className="stack">
              {selectedBatch.stops.map((stop) => (
                <div
                  key={stop.id}
                  className="panel"
                  style={{
                    padding: 12,
                    background:
                      stop.status === 'PENDING'
                        ? 'var(--primaryTintBg)'
                        : 'var(--card)',
                  }}
                >
                  <div className="row">
                    <strong>
                      Stop {stop.sequence} • {stop.order.customerName}
                    </strong>
                    <Status value={stop.status} />
                  </div>
                  <p>
                    {stop.order.publicCode} • {stop.order.address}
                  </p>
                  <small>
                    {stop.order.paymentType} {formatPkr(stop.order.amountPaisa)}
                  </small>
                </div>
              ))}
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
