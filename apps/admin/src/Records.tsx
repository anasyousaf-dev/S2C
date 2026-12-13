import React, { useRef, useState, useEffect } from 'react';
import { date, money, Snapshot, Fields, active } from '@s2c/shared';
import { Status, DemoMap } from '@s2c/design-tokens/web';
import { Download, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { update, state, patch, act, api, load } from './service';
type RecordRow = {
  id: string;
  name: string;
  detail: string;
  status: string;
  actions: string[];
  details: Fields;
};
function records(page: string, data: Snapshot): RecordRow[] {
  const { users, jobs } = data;
  if (['Riders', 'Sellers', 'Rider Verification'].includes(page))
    return users
      .filter((u) => u.role === (page === 'Sellers' ? 'Seller' : 'Rider'))
      .sort(
        (a, b) =>
          Number(b.status === 'Under review') -
          Number(a.status === 'Under review'),
      )
      .map((u) => {
        const history = jobs.filter(
          (j) => j.owner === u.id || j.rider === u.id,
        );
        return {
          id: u.id,
          name: u.business || u.name,
          detail:
            u.role === 'Seller' ? u.name : u.online ? 'Online' : 'Offline',
          status: u.status,
          actions:
            u.status === 'Approved' ? ['Suspended'] : ['Approved', 'Rejected'],
          details: {
            Phone: u.phone,
            ...u.profile,
            Deliveries: String(history.length),
            History: history.map((j) => j.id + ' · ' + j.status).join(', '),
            COD: money(
              history
                .filter((j) => j.status === 'Delivered')
                .reduce((n, j) => n + j.cod, 0),
            ),
            Earnings: money(
              history
                .filter((j) => j.status === 'Delivered')
                .reduce((n, j) => n + j.quote.earnings, 0),
            ),
          },
        };
      });
  if (page === 'Complaints')
    return data.issues.map((x) => ({
      id: x.id,
      name: x.fields.Type,
      detail: x.fields.Details,
      status: x.status,
      actions: ['Investigating', 'Resolved'],
      details: x.fields,
    }));
  const financial = ['Payments', 'COD Management', 'Settlements'].includes(
    page,
  );
  return jobs
    .filter((j) =>
      page === 'Live Operations'
        ? active(j) ||
          ['No rider available', 'Searching for rider'].includes(j.status)
        : page === 'Payments' ||
          !financial ||
          (j.status === 'Delivered' && j.cod > 0),
    )
    .map((j) => ({
      id: j.id,
      name: financial ? j.business : j.fields['Customer name'],
      detail: financial
        ? money(page === 'Payments' ? j.quote.fee : j.cod)
        : j.fields['Delivery address'],
      status:
        page === 'Payments'
          ? j.paid
            ? 'Paid'
            : 'Pending'
          : financial
            ? j.cash
            : j.status,
      actions:
        page === 'COD Management' && j.deposit === 'Pending'
          ? ['Verify deposit']
          : page === 'Settlements' && ['Reconciled', 'Failed'].includes(j.cash)
            ? ['Settle']
            : page === 'Payments' && j.payout === 'Pending'
              ? ['Pay rider']
              : page === 'Live Operations' &&
                  [
                    'Rider assigned',
                    'Travelling to pickup',
                    'No rider available',
                    'Searching for rider',
                  ].includes(j.status)
                ? ['Reassign']
                : [],
      details: {
        Seller: j.business,
        Rider: users.find((u) => u.id === j.rider)?.name || 'Unassigned',
        Booked: date(j.created),
        Service: j.fields.Service,
        Pickup: j.fields['Pickup address'],
        Destination: j.fields['Delivery address'],
        COD: money(j.cod),
        Fee: money(j.quote.fee),
        Cash: j.cash,
        Compensation: money(j.quote.earnings),
        Payout: j.payout || 'Pending completion',
        Timeline: j.history
          .map((h) => h.status + ' · ' + date(h.at))
          .join(' / '),
      },
    }));
}
function exportRows(rows: RecordRow[]) {
  const csv = [
    ['Record', 'Name', 'Detail', 'Status'],
    ...rows.map((r) => [r.id, r.name, r.detail, r.status]),
  ]
    .map((row) =>
      row
        .map(
          (v) => '"' + v.replace(/^[=+@-]/, "'$&").replaceAll('"', '""') + '"',
        )
        .join(','),
    )
    .join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = 'S2C-records.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}
function Dialog({
  close,
  children,
}: {
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const { error } = state();
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="stack">
        <div className="row">
          <h2>Review details</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
        {error && <p role="alert">{error}</p>}
      </div>
    </dialog>
  );
}
export function Configuration({
  page,
  data,
}: {
  page: string;
  data: Snapshot;
}) {
  const [draft, set] = useState<Fields>(),
    values = page === 'Pricing' ? data.pricing : data.settings;
  return (
    <form
      className="panel stack"
      onSubmit={(e) => {
        e.preventDefault();
        set(Object.fromEntries(new FormData(e.currentTarget)) as Fields);
      }}
    >
      <h2>{page} · Proposed values</h2>
      <p>
        Verified, available riders with a recent position, suitable vehicle and
        sufficient COD capacity only. Manual reassignment uses 1 for enabled and
        0 for disabled.
      </p>
      <div className="grid gap-5 sm:grid-cols-2">
        {Object.entries(values).map(([k, v]) => (
          <label key={k}>
            {k}
            <input
              type="number"
              name={k}
              min={0}
              step={page === 'Pricing' ? 0.01 : 1}
              required
              defaultValue={v}
            />
          </label>
        ))}
      </div>
      <button className="primary">Review changes</button>
      {draft && (
        <Dialog close={() => set(undefined)}>
          {Object.entries(draft).map(([k, v]) => (
            <p key={k}>
              {k} · {v}
            </p>
          ))}
          <button
            type="button"
            className="primary"
            onClick={async () => {
              if (await update({ ...draft, group: page })) set(undefined);
            }}
          >
            Confirm changes
          </button>
        </Dialog>
      )}
    </form>
  );
}
export function Records({ page, data }: { page: string; data: Snapshot }) {
  const [params, changeParams] = useSearchParams();
  const scope = params.get('scope');
  const [q, search] = useState(''),
    [filter, set] = useState(params.get('status') || 'All'),
    [index, step] = useState(0),
    [selected, select] = useState<RecordRow>(),
    [action, confirm] = useState('');
  const recent = page === 'Dashboard',
    rows = records(page, data).filter((r) => {
      if (scope === 'online')
        return data.users.some((u) => u.id === r.id && u.online);
      if (scope === 'active')
        return data.jobs.some((j) => j.id === r.id && active(j));
      if (scope === 'outstanding')
        return !['Settled', 'Prepaid'].includes(r.status);
      return true;
    }),
    matching = rows.filter(
      (r) =>
        (filter === 'All' || r.status === filter) &&
        [r.id, r.name, r.detail]
          .join(' ')
          .toLowerCase()
          .includes(q.toLowerCase()),
    ),
    visible = matching.slice(index, index + (recent ? 5 : 10));
  function close() {
    patch({ error: '' });
    select(undefined);
    confirm('');
  }
  return (
    <>
      {page === 'Live Operations' && (
        <section className="panel stack">
          {api.mock ? (
            <DemoMap operations />
          ) : (
            <p>Map provider unavailable. See the dispatch list below.</p>
          )}
          <div className="row">
            {data.users
              .filter((u) => u.online)
              .map((u) => (
                <span key={u.id}>
                  {u.name} ·{' '}
                  {data.jobs.some((j) => j.rider === u.id && active(j))
                    ? 'Busy'
                    : 'Available'}
                </span>
              ))}
          </div>
        </section>
      )}
      <section className="panel stack">
        <div className="row">
          <h2>{recent ? 'Recent deliveries' : matching.length + ' records'}</h2>
          {recent ? (
            <Link to="/deliveries">View all →</Link>
          ) : (
            <button onClick={() => exportRows(matching)}>
              <Download />
              Export CSV
            </button>
          )}
        </div>
        {params.size > 0 && (
          <div className="row">
            <Status
              value={
                scope === 'active'
                  ? 'Active deliveries'
                  : scope === 'online'
                    ? 'Online riders'
                    : scope === 'outstanding'
                      ? 'Outstanding COD'
                      : filter
              }
            />
            <button onClick={() => changeParams({})}>
              Clear filters <X />
            </button>
          </div>
        )}
        {!recent && (
          <div className="filters">
            <input
              aria-label="Search records"
              placeholder="Search records"
              value={q}
              onChange={(e) => {
                search(e.target.value);
                step(0);
              }}
            />
            <select
              aria-label="Filter by status"
              value={filter}
              onChange={(e) => {
                if (params.has('status')) {
                  changeParams(
                    e.target.value === 'All' ? {} : { status: e.target.value },
                  );
                }
                set(e.target.value);
                step(0);
              }}
            >
              {['All', ...new Set(rows.map((r) => r.status))].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </div>
        )}
        {visible.length ? (
          <table>
            <thead>
              <tr>
                {(recent || page === 'Deliveries'
                  ? ['Delivery ID', 'Customer', 'Destination', 'Status']
                  : ['Reference', 'Name', 'Details', 'Status']
                ).map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.id}>
                  <td>
                    <button onClick={() => select(r)}>{r.id}</button>
                  </td>
                  <td>{r.name}</td>
                  <td>{r.detail}</td>
                  <td>
                    <Status value={r.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>No matching records.</p>
        )}
        {!recent && matching.length > 10 && (
          <div className="row">
            <button disabled={!index} onClick={() => step(index - 10)}>
              Previous
            </button>
            <span>Page {index / 10 + 1}</span>
            <button
              disabled={index + 10 >= matching.length}
              onClick={() => step(index + 10)}
            >
              Next
            </button>
          </div>
        )}
      </section>
      {selected && (
        <Dialog close={close}>
          <h2>
            {selected.id} · {selected.name}
          </h2>
          <Status value={selected.status} />
          {!action ? (
            <>
              {Object.entries(selected.details).map(([k, v]) => (
                <div key={k}>
                  <small>{k}</small>
                  <div>{v}</div>
                </div>
              ))}
              {selected.actions.map((a) => (
                <button key={a} className="primary" onClick={() => confirm(a)}>
                  {a}
                </button>
              ))}
            </>
          ) : (
            <form
              className="stack"
              onSubmit={async (e) => {
                e.preventDefault();
                const fields = Object.fromEntries(
                  new FormData(e.currentTarget),
                ) as Fields;
                if (await update({ ...fields, id: selected.id, action }))
                  close();
              }}
            >
              {action === 'Reassign' && (
                <label>
                  Rider
                  <select required name="rider">
                    {data.users
                      .filter(
                        (u) =>
                          u.online &&
                          !data.jobs.some((j) => j.rider === u.id && active(j)),
                      )
                      .map((u) => (
                        <option value={u.id} key={u.id}>
                          {u.name}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              {page === 'Complaints' && (
                <>
                  <label>
                    Evidence reference
                    <input name="Evidence" />
                  </label>
                  <label>
                    Compensation decision
                    <select name="Compensation">
                      <option>Undecided</option>
                      <option>Recommend review</option>
                      <option>No compensation</option>
                    </select>
                  </label>
                </>
              )}
              <label>
                Decision notes
                <textarea required name="Notes" />
              </label>
              <button className="primary">Confirm · {action}</button>
            </form>
          )}
        </Dialog>
      )}
    </>
  );
}
export function Content({ page, data }: { page: string; data: Snapshot }) {
  if (page === 'Audit Logs')
    return (
      <section className="panel stack">
        {data.audit.map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </section>
    );
  if (page === 'Notifications')
    return (
      <section className="panel stack">
        <button
          onClick={() =>
            act(async () => {
              await api.call('notification/read', {});
              await load();
            })
          }
        >
          Mark all read
        </button>
        {data.notices.map((n) => (
          <p key={n.id}>
            {n.read ? 'Read' : 'Unread'} · {n.message}
          </p>
        ))}
        {!data.notices.length && <p>No alerts.</p>}
      </section>
    );
  if (page === 'Settings')
    return (
      <section className="panel stack">
        <h2>{data.me.name}</h2>
        <p>Lahore · PKR · Asia/Karachi</p>
        <Link to="/assignment-settings">Manage dispatch</Link>
        <Link to="/pricing">Manage pricing</Link>
        {api.mock && (
          <button
            onClick={() => {
              if (window.confirm('Reset demo data and log out?'))
                void act(async () => {
                  await api.call('demo/reset', undefined);
                  patch({ data: undefined });
                });
            }}
          >
            Reset demo data
          </button>
        )}
      </section>
    );
  if (page === 'Pricing' || page === 'Assignment Settings')
    return <Configuration page={page} data={data} />;
  return <Records page={page} data={data} />;
}
