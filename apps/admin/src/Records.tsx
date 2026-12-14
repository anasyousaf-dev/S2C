import { useState } from 'react';
import { X, Camera, MapPin, Phone, Check, Ban } from 'lucide-react';
import { Status, EmptyState, Appearance } from '@s2c/design-tokens/web';
import { Snapshot } from '@s2c/shared';
import {
  ADMIN_BATCHES,
  ADMIN_RIDERS,
  ADMIN_COMPANIES,
  ADMIN_RIDER_PAYOUTS,
  ADMIN_COMPANY_PAYOUTS,
  ADMIN_WEEKLY_INVOICES,
  ADMIN_DISPUTES,
  formatPkr,
  type AdminBatch,
  type AdminDispute,
} from './mockAdmin';

export function Content({
  page,
  data,
  batches,
}: {
  page: string;
  data?: Snapshot;
  batches: AdminBatch[];
}) {
  const [zoneFilter, setZoneFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedBatch, setSelectedBatch] = useState<AdminBatch | null>(null);
  const [invoices, setInvoices] = useState(ADMIN_WEEKLY_INVOICES);
  const [disputes, setDisputes] = useState<AdminDispute[]>(ADMIN_DISPUTES);
  const [savedMsg, setSavedMsg] = useState('');

  if (page === 'Batches') {
    const filtered = batches.filter(
      (b) =>
        (zoneFilter === 'All' || b.zone === zoneFilter) &&
        (statusFilter === 'All' || b.status === statusFilter) &&
        `${b.id} ${b.company} ${b.rider} ${b.zone}`
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
    );

    return (
      <div className="stack">
        <div className="filters-row">
          <input
            aria-label="Search batches"
            placeholder="Search batch, company or rider"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            aria-label="Filter by zone"
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
          >
            {['All', 'Gulberg', 'DHA', 'Johar Town', 'Model Town'].map((z) => (
              <option key={z} value={z}>
                {z === 'All' ? 'All zones' : z}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {['All', 'Active', 'Completed', 'Delayed'].map((s) => (
              <option key={s} value={s}>
                {s === 'All' ? 'All statuses' : s}
              </option>
            ))}
          </select>
        </div>

        <section className="panel" style={{ padding: 0, overflow: 'hidden' }}>
          {filtered.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Batch</th>
                    <th>Company</th>
                    <th>Zone</th>
                    <th>Rider</th>
                    <th>Stops</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((b) => (
                    <tr key={b.id} onClick={() => setSelectedBatch(b)}>
                      <td>
                        <strong>{b.id}</strong>
                      </td>
                      <td>{b.company}</td>
                      <td>{b.zone}</td>
                      <td>{b.rider}</td>
                      <td>{b.stopsCount}</td>
                      <td>
                        <Status value={b.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              imageSrc="/empty-orders.jpg"
              title="No matching batches"
              description="Try clearing your zone or status filters."
            />
          )}
        </section>

        {selectedBatch && (
          <dialog open onCancel={() => setSelectedBatch(null)}>
            <div className="stack">
              <div className="row">
                <div>
                  <h2>
                    {selectedBatch.id} • {selectedBatch.company}
                  </h2>
                  <small>
                    {selectedBatch.rider} • {selectedBatch.zone}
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

  if (page === 'Riders') {
    return (
      <section className="panel" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Rider</th>
                <th>Zone</th>
                <th>Security deposit</th>
                <th>Limit in use</th>
                <th>Deliveries</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {ADMIN_RIDERS.map((r) => {
                const pct = Math.min(
                  100,
                  Math.round((r.inUseMinor / r.depositMinor) * 100),
                );
                return (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.name}</strong>
                      <div>
                        <small>{r.id}</small>
                      </div>
                    </td>
                    <td>{r.zone}</td>
                    <td>{formatPkr(r.depositMinor)}</td>
                    <td style={{ minWidth: 180 }}>
                      <div className="stack" style={{ gap: 6 }}>
                        <small>
                          {formatPkr(r.inUseMinor)} ({pct}%)
                        </small>
                        <div className="progress-track">
                          <div
                            className="progress-fill"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td>{r.deliveriesToday}</td>
                    <td>
                      <Status value={r.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  if (page === 'Companies') {
    return (
      <section className="panel" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Company</th>
                <th>Zone</th>
                <th>Orders</th>
                <th>Returns</th>
                <th>Pending COD payout</th>
                <th>Weekly invoice</th>
              </tr>
            </thead>
            <tbody>
              {ADMIN_COMPANIES.map((co) => (
                <tr key={co.id}>
                  <td>
                    <strong>{co.name}</strong>
                  </td>
                  <td>{co.zone}</td>
                  <td>{co.orders}</td>
                  <td>{co.returnsPct}</td>
                  <td>{formatPkr(co.pendingPayoutMinor)}</td>
                  <td>
                    <Status value={co.invoiceStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  if (page === 'Payments') {
    return (
      <div className="section-stack">
        <div className="two-col">
          <section className="panel stack">
            <div>
              <h2>Rider payouts (daily)</h2>
              <p>Paid end of day after COD settlement</p>
            </div>
            <div className="table-wrap">
              <table style={{ minWidth: 360 }}>
                <thead>
                  <tr>
                    <th>Rider</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {ADMIN_RIDER_PAYOUTS.map((rp) => (
                    <tr key={rp.id}>
                      <td>
                        <strong>{rp.rider}</strong>
                        <div>
                          <small>{rp.summary}</small>
                        </div>
                      </td>
                      <td>{formatPkr(rp.amountMinor)}</td>
                      <td>
                        <Status value={rp.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel stack">
            <div>
              <h2>Company COD payouts (2–3 days)</h2>
              <p>Remitted to seller accounts after verification</p>
            </div>
            <div className="table-wrap">
              <table style={{ minWidth: 360 }}>
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {ADMIN_COMPANY_PAYOUTS.map((cp) => (
                    <tr key={cp.id}>
                      <td>
                        <strong>{cp.company}</strong>
                        <div>
                          <small>{cp.window}</small>
                        </div>
                      </td>
                      <td>{formatPkr(cp.amountMinor)}</td>
                      <td>
                        <Status value={cp.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <section className="panel stack">
          <div>
            <h2>Weekly invoices (Mon–Sun)</h2>
            <p>Combined delivery and system fees billed Sunday 12:00 AM</p>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Company</th>
                  <th>Cycle</th>
                  <th>Combined charges</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td>
                      <strong>{inv.id}</strong>
                    </td>
                    <td>{inv.company}</td>
                    <td>{inv.range}</td>
                    <td>{formatPkr(inv.combinedChargeMinor)}</td>
                    <td>
                      <Status value={inv.status} />
                    </td>
                    <td>
                      {inv.status === 'Due' ? (
                        <button
                          type="button"
                          className="primary"
                          onClick={() =>
                            setInvoices((prev) =>
                              prev.map((x) =>
                                x.id === inv.id ? { ...x, status: 'Paid' } : x,
                              ),
                            )
                          }
                        >
                          Mark paid
                        </button>
                      ) : (
                        <small>Cleared</small>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  if (page === 'Disputes') {
    return (
      <div className="stack">
        {disputes.map((d) => (
          <section key={d.id} className="panel stack">
            <div className="row">
              <div>
                <h3>
                  {d.id} • Order {d.orderNo}
                </h3>
                <small>
                  {d.company} vs {d.rider} • Value {formatPkr(d.amountMinor)}
                </small>
              </div>
              <Status value={d.status} />
            </div>
            <p>{d.reason}</p>
            <div className="proof-grid">
              {d.proofs.map((proof) => (
                <span key={proof} className="proof-thumb">
                  {proof.toLowerCase().includes('gps') ? (
                    <MapPin size={14} />
                  ) : proof.toLowerCase().includes('call') ? (
                    <Phone size={14} />
                  ) : (
                    <Camera size={14} />
                  )}
                  {proof}
                </span>
              ))}
            </div>
            {d.status === 'Open' && (
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="primary"
                  onClick={() =>
                    setDisputes((prev) =>
                      prev.map((x) =>
                        x.id === d.id ? { ...x, status: 'Approved' } : x,
                      ),
                    )
                  }
                >
                  <Check size={16} />
                  Approve
                </button>
                <button
                  type="button"
                  className="danger-btn"
                  onClick={() =>
                    setDisputes((prev) =>
                      prev.map((x) =>
                        x.id === d.id ? { ...x, status: 'Rejected' } : x,
                      ),
                    )
                  }
                >
                  <Ban size={16} />
                  Reject
                </button>
              </div>
            )}
          </section>
        ))}
      </div>
    );
  }

  // Settings (restyled forms + appearance setting)
  return (
    <div className="two-col">
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          setSavedMsg('Operations rules saved locally.');
        }}
      >
        <h2>Lahore Dispatch Rules</h2>
        <label>
          Minimum batch size (orders)
          <input type="number" defaultValue={5} min={5} max={10} />
        </label>
        <label>
          Max zone route radius (km)
          <input type="number" defaultValue={10} min={5} max={15} />
        </label>
        <label>
          Default rider security deposit (PKR)
          <input type="number" defaultValue={10000} min={5000} step={1000} />
        </label>
        {savedMsg && (
          <small style={{ color: 'var(--success)', fontWeight: 600 }}>
            {savedMsg}
          </small>
        )}
        <button type="submit" className="primary">
          Save dispatch rules
        </button>
      </form>

      <section className="panel stack">
        <h2>Console Preferences</h2>
        <div className="row">
          <div>
            <strong>Appearance</strong>
            <p>Switch between Light and Dark theme</p>
          </div>
          <Appearance />
        </div>
        <div
          style={{
            borderTop: '1px solid var(--border)',
            paddingTop: 12,
            display: 'grid',
            gap: 6,
          }}
        >
          <p>City: Lahore • Currency: PKR • Timezone: Asia/Karachi</p>
          <p>Company COD settlement: 2–3 days • Rider payout: Daily end of day</p>
          <p>Weekly invoice schedule: Sunday 12:00 AM (combined fees only)</p>
          <p>
            Active records:{' '}
            {data ? `${data.jobs.length} orders` : `${ADMIN_BATCHES.length} batches`}
          </p>
        </div>
      </section>
    </div>
  );
}
