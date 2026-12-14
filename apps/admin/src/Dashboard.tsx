import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Layers, MapPin, Banknote, TrendingDown, X } from 'lucide-react';
import { Status, LahoreZonesMap } from '@s2c/design-tokens/web';
import {
  ADMIN_OVERVIEW_STATS,
  ADMIN_BATCHES,
  formatPkr,
  type AdminBatch,
} from './mockAdmin';

const STAT_ICONS = {
  batches: Layers,
  deliveries: MapPin,
  cod: Banknote,
  returns: TrendingDown,
};

export function Dashboard({ batches = ADMIN_BATCHES }: { batches?: AdminBatch[] }) {
  const [selectedBatch, setSelectedBatch] = useState<AdminBatch | null>(null);
  const visibleBatches = batches.slice(0, 4);

  return (
    <div className="section-stack">
      {/* Lahore Skyline Admin Hero Strip */}
      <section className="hero-strip">
        <div className="stack" style={{ gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Status value="Live dispatch" />
            <small>4 active Lahore zones</small>
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 700 }}>
            Lahore Zone Operations Hub
          </h2>
          <p>
            Track 5–10 order rider batches, verify OTP & photo proof bundles,
            and clear Sunday weekly invoices in one view.
          </p>
          <div className="zone-pills">
            {['Gulberg', 'DHA', 'Johar Town', 'Model Town'].map((z) => (
              <span key={z} className="zone-chip">
                {z}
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
        {ADMIN_OVERVIEW_STATS.map((stat) => {
          const Icon = STAT_ICONS[stat.id];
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
                        <strong>{batch.id}</strong>
                      </td>
                      <td>{batch.company}</td>
                      <td>{batch.rider}</td>
                      <td>{batch.stopsCount}</td>
                      <td>
                        <Status value={batch.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <small style={{ textAlign: 'right' }}>
            Showing {visibleBatches.length} of 37 live batches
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
                  {selectedBatch.id} • {selectedBatch.company}
                </h2>
                <small>
                  {selectedBatch.rider} • {selectedBatch.zone} Zone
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
                  key={stop.orderNo}
                  className="panel"
                  style={{
                    padding: 12,
                    background:
                      stop.status === 'Active'
                        ? 'var(--primaryTintBg)'
                        : 'var(--card)',
                  }}
                >
                  <div className="row">
                    <strong>
                      Stop {stop.index} • {stop.customer}
                    </strong>
                    <Status value={stop.status} />
                  </div>
                  <p>
                    {stop.orderNo} • {stop.address}
                  </p>
                  <small>COD {formatPkr(stop.codMinor)}</small>
                </div>
              ))}
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
