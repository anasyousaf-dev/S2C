import { useState } from 'react';
import {
  X,
  Camera,
  Phone,
  Check,
  Ban,
  FileText,
  CheckCircle2,
} from 'lucide-react';
import { Status, EmptyState, Appearance } from '@s2c/design-tokens/web';
import {
  state,
  formatPkr,
  apiRequest,
  runAdminAction,
  type ApiBatch,
} from './service';

export function Content({ page }: { page: string }) {
  const {
    batches,
    riders,
    companies,
    payments,
    disputes,
    settings,
    overview,
    busy,
  } = state();

  const [zoneFilter, setZoneFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedBatch, setSelectedBatch] = useState<ApiBatch | null>(null);
  const [savedMsg, setSavedMsg] = useState('');

  if (page === 'Batches') {
    const zoneNames = Array.from(
      new Set([
        'All',
        ...(overview?.zones.map((z) => z.name) || []),
        ...batches.map((b) => b.zone.name),
      ]),
    );
    const filtered = batches.filter((b) => {
      const company = b.seller.sellerProfile?.businessName || b.seller.name;
      const rider = b.rider?.name || b.offeredRider?.name || '';
      return (
        (zoneFilter === 'All' || b.zone.name === zoneFilter) &&
        (statusFilter === 'All' || b.status === statusFilter) &&
        `${b.publicCode} ${company} ${rider} ${b.zone.name}`
          .toLowerCase()
          .includes(search.trim().toLowerCase())
      );
    });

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
            {zoneNames.map((z) => (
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
            {[
              'All',
              'FORMING',
              'OFFERED',
              'ACCEPTED',
              'PICKED_UP',
              'IN_PROGRESS',
              'COMPLETED',
            ].map((s) => (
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
                    <th>Value</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((b) => (
                    <tr key={b.id} onClick={() => setSelectedBatch(b)}>
                      <td>
                        <strong>{b.publicCode}</strong>
                      </td>
                      <td>
                        {b.seller.sellerProfile?.businessName || b.seller.name}
                      </td>
                      <td>{b.zone.name}</td>
                      <td>
                        {b.rider?.name || b.offeredRider?.name || 'Unassigned'}
                      </td>
                      <td>{b.stops.length}</td>
                      <td>{formatPkr(b.totalValuePaisa)}</td>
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
                    {selectedBatch.publicCode} •{' '}
                    {selectedBatch.seller.sellerProfile?.businessName ||
                      selectedBatch.seller.name}
                  </h2>
                  <small>
                    {selectedBatch.rider?.name || 'Unassigned'} •{' '}
                    {selectedBatch.zone.name} • {selectedBatch.totalDistanceKm}{' '}
                    km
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
                      {stop.order.paymentType}{' '}
                      {formatPkr(stop.order.amountPaisa)}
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

  if (page === 'Riders') {
    return (
      <section className="panel" style={{ padding: 0, overflow: 'hidden' }}>
        {riders.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Rider</th>
                  <th>Zone</th>
                  <th>Security deposit</th>
                  <th>Limit in use</th>
                  <th>Approval</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {riders.map((r) => {
                  const pct =
                    r.deposit.limitPaisa > 0
                      ? Math.min(
                          100,
                          Math.round(
                            (r.deposit.inUsePaisa / r.deposit.limitPaisa) * 100,
                          ),
                        )
                      : 0;
                  return (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.name}</strong>
                        <div>
                          <small>
                            {r.phone} • {r.profile?.vehicleType || 'Bike'}
                          </small>
                        </div>
                      </td>
                      <td>{r.profile?.zone?.name || 'Lahore'}</td>
                      <td>{formatPkr(r.deposit.balancePaisa)}</td>
                      <td style={{ minWidth: 180 }}>
                        <div className="stack" style={{ gap: 6 }}>
                          <small>
                            {formatPkr(r.deposit.inUsePaisa)} ({pct}%)
                          </small>
                          <div className="progress-track">
                            <div
                              className="progress-fill"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td>
                        <Status
                          value={
                            r.profile?.approved
                              ? r.profile.online
                                ? 'Online'
                                : 'Approved'
                              : 'Pending'
                          }
                        />
                      </td>
                      <td>
                        {!r.profile?.approved ? (
                          <button
                            type="button"
                            className="primary"
                            disabled={busy}
                            onClick={() =>
                              void runAdminAction(async () => {
                                await apiRequest(
                                  `/admin/riders/${r.id}/approve`,
                                  {
                                    method: 'POST',
                                    body: {
                                      approved: true,
                                      verifyDocuments: true,
                                    },
                                  },
                                );
                              })
                            }
                          >
                            <CheckCircle2 size={15} />
                            Approve
                          </button>
                        ) : (
                          <small>Verified</small>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            imageSrc="/empty-orders.jpg"
            title="No registered riders yet"
            description="Riders appear here as soon as they register and verify their OTP."
          />
        )}
      </section>
    );
  }

  if (page === 'Companies') {
    return (
      <section className="panel" style={{ padding: 0, overflow: 'hidden' }}>
        {companies.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Zone</th>
                  <th>Orders</th>
                  <th>Returns</th>
                  <th>Pending COD payout</th>
                  <th>Invoice</th>
                  <th>Approval</th>
                </tr>
              </thead>
              <tbody>
                {companies.map((co) => (
                  <tr key={co.id}>
                    <td>
                      <strong>{co.profile?.businessName || co.name}</strong>
                      <div>
                        <small>{co.phone}</small>
                      </div>
                    </td>
                    <td>{co.profile?.zone?.name || 'Lahore'}</td>
                    <td>{co.stats.totalOrders}</td>
                    <td>{co.stats.returnsPercent}%</td>
                    <td>{formatPkr(co.stats.pendingCodPaisa)}</td>
                    <td>
                      <Status value={co.latestInvoice?.status || 'None'} />
                    </td>
                    <td>
                      {co.profile?.approved ? (
                        <Status value="Approved" />
                      ) : (
                        <button
                          type="button"
                          className="primary"
                          disabled={busy}
                          onClick={() =>
                            void runAdminAction(async () => {
                              await apiRequest(
                                `/admin/sellers/${co.id}/approve`,
                                {
                                  method: 'POST',
                                  body: { approved: true },
                                },
                              );
                            })
                          }
                        >
                          Approve
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            imageSrc="/empty-orders.jpg"
            title="No seller companies yet"
            description="Sellers appear here after registering and verifying their phone."
          />
        )}
      </section>
    );
  }

  if (page === 'Payments') {
    const riderPayouts = payments?.riderPayouts || [];
    const sellerPayouts = payments?.sellerPayouts || [];
    const invoices = payments?.weeklyInvoices || [];

    return (
      <div className="section-stack">
        <div className="two-col">
          <section className="panel stack">
            <div>
              <h2>Rider payouts (daily)</h2>
              <p>Paid end of day after COD settlement</p>
            </div>
            {riderPayouts.length ? (
              <div className="table-wrap">
                <table style={{ minWidth: 360 }}>
                  <thead>
                    <tr>
                      <th>Rider</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {riderPayouts.map((rp) => (
                      <tr key={rp.id}>
                        <td>
                          <strong>{rp.user.name}</strong>
                          <div>
                            <small>{rp.user.phone}</small>
                          </div>
                        </td>
                        <td>{formatPkr(rp.amountPaisa)}</td>
                        <td>
                          <Status value={rp.status} />
                        </td>
                        <td>
                          {rp.status !== 'PAID' ? (
                            <button
                              type="button"
                              className="primary"
                              disabled={busy}
                              onClick={() =>
                                void runAdminAction(async () => {
                                  await apiRequest(
                                    `/admin/payouts/${rp.id}/mark-paid`,
                                    { method: 'POST', body: {} },
                                  );
                                })
                              }
                            >
                              Mark paid
                            </button>
                          ) : (
                            <small>Paid</small>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title="No rider payouts yet"
                description="Daily rider payouts are scheduled when batches complete."
              />
            )}
          </section>

          <section className="panel stack">
            <div>
              <h2>Company COD payouts (2–3 days)</h2>
              <p>Remitted to seller accounts after verification</p>
            </div>
            {sellerPayouts.length ? (
              <div className="table-wrap">
                <table style={{ minWidth: 360 }}>
                  <thead>
                    <tr>
                      <th>Company</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sellerPayouts.map((cp) => (
                      <tr key={cp.id}>
                        <td>
                          <strong>
                            {cp.user.sellerProfile?.businessName || cp.user.name}
                          </strong>
                          <div>
                            <small>
                              Due{' '}
                              {new Date(cp.scheduledFor).toLocaleDateString()}
                            </small>
                          </div>
                        </td>
                        <td>{formatPkr(cp.amountPaisa)}</td>
                        <td>
                          <Status value={cp.status} />
                        </td>
                        <td>
                          {cp.status !== 'PAID' ? (
                            <button
                              type="button"
                              className="primary"
                              disabled={busy}
                              onClick={() =>
                                void runAdminAction(async () => {
                                  await apiRequest(
                                    `/admin/payouts/${cp.id}/mark-paid`,
                                    { method: 'POST', body: {} },
                                  );
                                })
                              }
                            >
                              Mark paid
                            </button>
                          ) : (
                            <small>Paid</small>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title="No seller COD payouts yet"
                description="Scheduled automatically upon verified COD deliveries."
              />
            )}
          </section>
        </div>

        <section className="panel stack">
          <div className="row">
            <div>
              <h2>Weekly invoices (Mon–Sun)</h2>
              <p>Combined delivery and system fees billed Sunday 12:00 AM PKT</p>
            </div>
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() =>
                void runAdminAction(async () => {
                  await apiRequest('/admin/invoices/generate', {
                    method: 'POST',
                    body: {},
                  });
                })
              }
            >
              <FileText size={16} />
              Generate weekly invoices
            </button>
          </div>
          {invoices.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Company</th>
                    <th>Orders</th>
                    <th>Combined charges</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td>
                        <strong>{inv.invoiceNumber}</strong>
                      </td>
                      <td>
                        {inv.seller.sellerProfile?.businessName ||
                          inv.seller.name}
                      </td>
                      <td>
                        {inv.ordersCount} ({inv.deliveredCount} del /{' '}
                        {inv.returnedCount} ret)
                      </td>
                      <td>{formatPkr(inv.totalFeesPaisa)}</td>
                      <td>
                        <Status value={inv.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No weekly invoices generated yet"
              description="Click Generate weekly invoices to bill sellers for the current Mon–Sun cycle."
            />
          )}
        </section>
      </div>
    );
  }

  if (page === 'Disputes') {
    return (
      <div className="stack">
        {disputes.length ? (
          disputes.map((d) => (
            <section key={d.id} className="panel stack">
              <div className="row">
                <div>
                  <h3>
                    {d.batchCode} • Order {d.orderCode}
                  </h3>
                  <small>
                    {d.companyName} • Rider {d.riderName || 'N/A'} •{' '}
                    {d.zoneName}
                  </small>
                </div>
                <Status value={d.disputeStatus} />
              </div>
              <p>
                Reason: <strong>{d.failedReason || 'Failed attempt'}</strong> •{' '}
                {d.address}
              </p>
              <div className="proof-grid">
                <span className="proof-thumb">
                  <Camera size={14} />
                  {d.proofPhotoUrl ? 'House photo uploaded' : 'No photo uploaded'}
                </span>
                <span className="proof-thumb">
                  <Phone size={14} />
                  {Array.isArray(d.callLog) ? d.callLog.length : 0} call attempt(s)
                </span>
                <Status
                  value={d.proofVerified ? 'Proof verified' : 'Proof incomplete'}
                />
              </div>
              {d.proofPhotoUrl && (
                <a
                  href={d.proofPhotoUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{ fontSize: 13 }}
                >
                  Open uploaded proof photo
                </a>
              )}
              {d.disputeStatus === 'OPEN' && (
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="primary"
                    disabled={busy}
                    onClick={() =>
                      void runAdminAction(async () => {
                        await apiRequest(`/admin/disputes/${d.id}/decision`, {
                          method: 'POST',
                          body: {
                            decision: 'APPROVE',
                            note: 'Verified proof bundle approved by admin.',
                          },
                        });
                      })
                    }
                  >
                    <Check size={16} />
                    Approve return earning
                  </button>
                  <button
                    type="button"
                    className="danger-btn"
                    disabled={busy}
                    onClick={() =>
                      void runAdminAction(async () => {
                        await apiRequest(`/admin/disputes/${d.id}/decision`, {
                          method: 'POST',
                          body: {
                            decision: 'REJECT',
                            note: 'Insufficient proof — return charge rejected.',
                          },
                        });
                      })
                    }
                  >
                    <Ban size={16} />
                    Reject
                  </button>
                </div>
              )}
            </section>
          ))
        ) : (
          <section className="panel">
            <EmptyState
              imageSrc="/empty-orders.jpg"
              title="No open return disputes"
              description="Failed delivery attempts and proof bundles appear here for review."
            />
          </section>
        )}
      </div>
    );
  }

  // Settings (live persisted DB settings)
  return (
    <div className="two-col">
      <form
        className="panel stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const payload: Record<string, string> = {
            minBatchOrders: String(fd.get('minBatchOrders') || '5'),
            maxBatchOrders: String(fd.get('maxBatchOrders') || '10'),
            perKmRatePaisa: String(Number(fd.get('perKmPkr') || 25) * 100),
            deliveryBonusPaisa: String(
              Number(fd.get('deliveryBonusPkr') || 30) * 100,
            ),
            returnChargePaisa: String(
              Number(fd.get('returnChargePkr') || 100) * 100,
            ),
            feePerOrderPaisa: String(
              Number(fd.get('feePerOrderPkr') || 220) * 100,
            ),
            defaultDepositPaisa: String(
              Number(fd.get('defaultDepositPkr') || 10000) * 100,
            ),
          };
          await runAdminAction(async () => {
            await apiRequest('/admin/settings', {
              method: 'PUT',
              body: payload,
            });
            setSavedMsg('System settings saved to PostgreSQL.');
          });
        }}
      >
        <h2>Lahore Dispatch & Pricing Rules</h2>
        <label>
          Minimum batch size (orders)
          <input
            name="minBatchOrders"
            type="number"
            defaultValue={Number(settings.minBatchOrders || 5)}
            min={1}
            max={10}
          />
        </label>
        <label>
          Maximum batch size (orders)
          <input
            name="maxBatchOrders"
            type="number"
            defaultValue={Number(settings.maxBatchOrders || 10)}
            min={5}
            max={20}
          />
        </label>
        <label>
          Rider per-km rate (PKR)
          <input
            name="perKmPkr"
            type="number"
            defaultValue={Math.round(Number(settings.perKmRatePaisa || 2500) / 100)}
            min={1}
          />
        </label>
        <label>
          Rider delivery bonus per stop (PKR)
          <input
            name="deliveryBonusPkr"
            type="number"
            defaultValue={Math.round(
              Number(settings.deliveryBonusPaisa || 3000) / 100,
            )}
            min={0}
          />
        </label>
        <label>
          Verified return trip pay (PKR)
          <input
            name="returnChargePkr"
            type="number"
            defaultValue={Math.round(
              Number(settings.returnChargePaisa || 10000) / 100,
            )}
            min={0}
          />
        </label>
        <label>
          Seller combined delivery & system fee per order (PKR)
          <input
            name="feePerOrderPkr"
            type="number"
            defaultValue={Math.round(
              Number(settings.feePerOrderPaisa || 22000) / 100,
            )}
            min={1}
          />
        </label>
        <label>
          Default rider security deposit (PKR)
          <input
            name="defaultDepositPkr"
            type="number"
            defaultValue={Math.round(
              Number(settings.defaultDepositPaisa || 1000000) / 100,
            )}
            min={1000}
            step={500}
          />
        </label>
        {savedMsg && (
          <small style={{ color: 'var(--success)', fontWeight: 600 }}>
            {savedMsg}
          </small>
        )}
        <button type="submit" disabled={busy} className="primary">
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
          <p>
            Company COD settlement: {settings.codPayoutDays || '2'} days • Rider
            payout: Daily end of day
          </p>
          <p>Weekly invoice schedule: Sunday 12:00 AM (combined fees only)</p>
          <p>
            Live database: {batches.length} batches • {riders.length} riders •{' '}
            {companies.length} companies
          </p>
        </div>
      </section>
    </div>
  );
}
