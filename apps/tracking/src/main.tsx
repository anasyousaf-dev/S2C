import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  BrowserRouter,
  Route,
  Routes,
  useParams,
  Link,
} from 'react-router-dom';
import {
  CheckCircle2,
  Bike,
  Store,
  Wallet,
  ChevronDown,
  MessageCircle,
  ShieldCheck,
  Clock3,
  Package,
} from 'lucide-react';
import { money, services, PublicTrack, errorText } from '@s2c/shared';
import { Brand, Boundary, Appearance, DemoMap } from '@s2c/design-tokens/web';
import '@s2c/design-tokens/web.css';
import './style.css';
const env = import.meta.env;
const api = services({
  url: env.VITE_API_URL,
  mock: env.DEV && env.VITE_USE_MOCK_API !== 'false',
});
function Track() {
  const { trackingToken: token = '' } = useParams(),
    [record, set] = useState<PublicTrack>(),
    [error, fail] = useState(''),
    [attempt, retry] = useState(0),
    [sending, send] = useState(false),
    [message, report] = useState('');
  useEffect(() => {
    set(undefined);
    fail('');
    report('');
    const ctrl = new AbortController();
    let pending = false;
    async function sync() {
      if (!token || pending || document.hidden) return;
      pending = true;
      try {
        const result = await api.call('tracking/view', { token }, ctrl.signal);
        if (!ctrl.signal.aborted) {
          set(result);
          fail('');
        }
      } catch (e) {
        if (!ctrl.signal.aborted) {
          fail(errorText(e));
          set(undefined);
        }
      } finally {
        pending = false;
      }
    }
    void sync();
    const t = setInterval(sync, api.mock ? 5000 : 30000);
    document.addEventListener('visibilitychange', sync);
    return () => {
      ctrl.abort();
      clearInterval(t);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [token, attempt]);
  if (!token || error)
    return (
      <section className="panel stack">
        <Package />
        <h1>{token ? 'Tracking unavailable' : 'Track a delivery'}</h1>
        <p role="alert">{error || 'Open the private link from your seller.'}</p>
        {token && (
          <button className="primary" onClick={() => retry(attempt + 1)}>
            Retry
          </button>
        )}
        {api.mock && <Link to="/track/lahore-demo">Open sample delivery</Link>}
      </section>
    );
  if (!record)
    return (
      <section className="panel" role="status">
        Retrieving your delivery…
      </section>
    );
  const zone = 'Asia/Karachi';
  const day = (time: number) =>
    new Date(time).toLocaleDateString('en-GB', {
      timeZone: zone,
      day: 'numeric',
      month: 'short',
    });
  const clock = (time: number) =>
    new Date(time).toLocaleTimeString('en-US', {
      timeZone: zone,
      hour: 'numeric',
      minute: '2-digit',
    });
  const stale = !record.updated || Date.now() - record.updated > 90000;
  return (
    <>
      <div className="tracker">
        <section className="panel stack trip">
          <div className="row source">
            <span>
              <Store size={18} />
              <b>{record.business}</b>
            </span>
            <small>Parcel tracking</small>
          </div>
          <div className="arrival">
            <h1>{record.status}</h1>
            {record.eta && !stale && (
              <p>
                <Clock3 size={18} />
                Estimated arrival{' '}
                <strong>
                  {day(record.eta) === day(Date.now())
                    ? 'Today'
                    : day(record.eta)}
                  , {clock(record.eta)}
                </strong>
              </p>
            )}
          </div>
          {api.mock && record.location ? (
            <DemoMap
              progress={Math.max(
                0,
                Math.min(1, (31.501 - record.location.latitude) * 140),
              )}
            />
          ) : (
            <p>Route map unavailable. Check the latest update below.</p>
          )}
          <div className="row rider">
            <span>
              <Bike size={22} />
              {record.rider ? 'Rider · ' + record.rider : 'Awaiting rider'}
            </span>
            <small>
              {stale
                ? 'Location unavailable or stale'
                : 'Updated ' + clock(record.updated!)}
            </small>
          </div>
        </section>
        <section className="panel stack progress">
          <h2>Delivery progress</h2>
          {[...record.history].reverse().map((h, i) => (
            <div
              className="event"
              key={i}
              aria-current={i === 0 ? 'step' : undefined}
            >
              <CheckCircle2 />
              <div>
                <b>{h.status}</b>
                <p>
                  {day(h.at)} · {clock(h.at)}
                </p>
              </div>
            </div>
          ))}
        </section>
        <div className="stack payment">
          <section className="panel stack">
            <Wallet />
            <p>
              {record.status === 'Delivered'
                ? 'Delivery complete'
                : record.cod
                  ? 'Cash on delivery'
                  : 'Payment'}
            </p>
            <h2>{record.cod ? money(record.cod) : 'Prepaid'}</h2>
            {record.status === 'Arrived at destination' ||
            record.status === 'Out for delivery' ? (
              <div className="advice">
                <ShieldCheck size={21} />
                <span>
                  Check your parcel first. Share the delivery code only at
                  handover.
                </span>
              </div>
            ) : null}
          </section>
          <details className="panel">
            <summary>
              <MessageCircle size={19} />
              Report an issue
              <ChevronDown size={18} />
            </summary>
            <form
              className="stack"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                send(true);
                try {
                  await api.call('support/report', {
                    token,
                    Details: String(new FormData(form).get('details')),
                    Type: 'Customer',
                  });
                  report('Report received.');
                  form.reset();
                } catch (e) {
                  report(errorText(e));
                } finally {
                  send(false);
                }
              }}
            >
              <label>
                What went wrong?
                <textarea
                  required
                  minLength={5}
                  maxLength={600}
                  name="details"
                />
              </label>
              <button className="primary" disabled={sending}>
                Send report
              </button>
              <p role="status">{message}</p>
            </form>
          </details>
        </div>
      </div>
    </>
  );
}
function App() {
  return (
    <main className="stack">
      <header className="row">
        <Brand />
        <div className="row">
          {api.mock && <small className="demo">Simulated GPS & COD</small>}
          <Appearance />
        </div>
      </header>

      <Routes>
        <Route path="/track/:trackingToken" element={<Track />} />
        <Route path="*" element={<Track />} />
      </Routes>
      <footer>Seller to Customer · Lahore · Pakistan time</footer>
    </main>
  );
}
createRoot(document.getElementById('root')!).render(
  <Boundary>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </Boundary>,
);
