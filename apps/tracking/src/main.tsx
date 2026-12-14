import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useParams } from 'react-router-dom';
import {
  Bike,
  Store,
  ChevronDown,
  MessageCircle,
  ShieldCheck,
  Clock3,
  KeyRound,
} from 'lucide-react';
import { money, services, PublicTrack, errorText } from '@s2c/shared';
import {
  Brand,
  Boundary,
  DemoMap,
  Status,
  ErrorState,
  LoadingSkeleton,
} from '@s2c/design-tokens/web';
import { MOCK_TRACKING_ORDER } from './mockTracking';
import '@s2c/design-tokens/web.css';
import './style.css';

const env = import.meta.env;
const api = services({
  url: env.VITE_API_URL,
  mock: env.DEV && env.VITE_USE_MOCK_API !== 'false',
});

function Track() {
  const { trackingToken: token = '' } = useParams();
  const [record, set] = useState<PublicTrack>();
  const [error, fail] = useState('');
  const [loading, setLoading] = useState(Boolean(token));
  const [attempt, retry] = useState(0);
  const [sending, send] = useState(false);
  const [message, report] = useState('');

  useEffect(() => {
    if (!token) {
      set(undefined);
      fail('');
      setLoading(false);
      return;
    }
    setLoading(true);
    fail('');
    report('');
    const ctrl = new AbortController();
    async function sync() {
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
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }
    void sync();
    return () => ctrl.abort();
  }, [token, attempt]);

  if (token && error) {
    return (
      <section className="panel">
        <ErrorState
          message={error}
          onRetry={() => retry((n) => n + 1)}
        />
      </section>
    );
  }

  if (token && loading) {
    return <LoadingSkeleton rows={5} />;
  }

  const orderNo = MOCK_TRACKING_ORDER.orderNo;
  const business = record?.business || MOCK_TRACKING_ORDER.business;
  const status = record?.status || MOCK_TRACKING_ORDER.status;
  const riderFirstName =
    record?.rider?.split(' ')[0] || MOCK_TRACKING_ORDER.riderFirstName;
  const codMinor = record ? record.cod : MOCK_TRACKING_ORDER.codMinor;
  const unpaidCod = codMinor > 0 && status !== 'Delivered';

  const steps = record
    ? [
        { label: 'Order created', time: 'Recorded', completed: true },
        {
          label: 'Rider assigned',
          time: record.rider ? `Rider ${riderFirstName}` : 'Pending',
          completed: record.history.length >= 2,
        },
        {
          label: 'Picked up',
          time: 'Parcel sealed & verified',
          completed: record.history.length >= 3,
        },
        {
          label: 'Out for delivery',
          time: MOCK_TRACKING_ORDER.updatedText,
          completed: [
            'Out for delivery',
            'Arrived at destination',
            'Delivered',
          ].includes(record.status),
          current: record.status === 'Out for delivery',
        },
        {
          label: 'Delivered',
          time: record.status === 'Delivered' ? 'Handed over' : 'Pending',
          completed: record.status === 'Delivered',
        },
      ]
    : MOCK_TRACKING_ORDER.steps;

  return (
    <div className="stack" style={{ gap: 16 }}>
      {/* Top Doorstep Parcel Hero Illustration */}
      <div className="tracking-hero">
        <img
          src={status === 'Delivered' ? '/success-delivered.jpg' : '/tracking-hero.jpg'}
          alt="Parcel resting safely on a Lahore doorstep"
        />
      </div>

      {/* Order summary card */}
      <section className="panel stack">
        <div className="row">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Store size={16} color="var(--primaryPressed)" />
            <strong>{business}</strong>
          </div>
          <Status value={status} />
        </div>

        <div>
          <small>Order number</small>
          <h1>{orderNo}</h1>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Clock3 size={15} color="var(--primaryPressed)" />
          <p>
            Estimated arrival: <strong>{MOCK_TRACKING_ORDER.etaText}</strong>
          </p>
        </div>

        <DemoMap progress={0.62} />

        <div className="row" style={{ paddingTop: 4 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              fontWeight: 600,
              fontSize: 14,
            }}
          >
            <Bike size={18} color="var(--primaryPressed)" />
            Rider • {riderFirstName}
          </span>
          <small>{MOCK_TRACKING_ORDER.updatedText}</small>
        </div>
      </section>

      {/* Delivery code hint card */}
      {status !== 'Delivered' && (
        <section className="code-card">
          <div className="row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <KeyRound size={18} color="var(--primaryPressed)" />
              <h2>Delivery code</h2>
            </div>
            <Status value="OTP Proof" />
          </div>
          <p>Give this code to the rider only after inspecting your parcel.</p>
          <div
            className="code-digits"
            aria-label={`Delivery code ${MOCK_TRACKING_ORDER.deliveryCode}`}
          >
            {MOCK_TRACKING_ORDER.deliveryCode.split('').map((digit, i) => (
              <div key={i} className="code-box">
                {digit}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* COD amount card if unpaid */}
      {unpaidCod && (
        <section className="cod-card">
          <small>Cash on delivery (unpaid)</small>
          <strong>{money(codMinor)}</strong>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              marginTop: 4,
            }}
          >
            <ShieldCheck size={16} />
            <p>Pay cash or Raast at the doorstep upon handover.</p>
          </div>
        </section>
      )}

      {/* Vertical status timeline with orange completed steps */}
      <section className="panel stack">
        <h2>Delivery status</h2>
        <div className="timeline">
          {steps.map((step) => (
            <div
              key={step.label}
              className={'step-row' + (step.completed ? ' completed' : '')}
              aria-current={step.current ? 'step' : undefined}
            >
              <div className="step-track">
                <span className="step-dot" />
              </div>
              <div style={{ display: 'grid', gap: 2 }}>
                <strong
                  style={{
                    fontSize: 14,
                    color: step.completed
                      ? 'var(--text)'
                      : 'var(--textSecondary)',
                  }}
                >
                  {step.label}
                </strong>
                <small>{step.time}</small>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Report an issue */}
      <details className="panel">
        <summary>
          <MessageCircle size={18} color="var(--primaryPressed)" />
          Report an issue
          <ChevronDown size={16} color="var(--textSecondary)" />
        </summary>
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            send(true);
            try {
              if (token) {
                await api.call('support/report', {
                  token,
                  Details: String(new FormData(form).get('details')),
                  Type: 'Customer',
                });
              }
              report('Report received.');
              form.reset();
            } catch (err) {
              report(errorText(err));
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
              placeholder="Describe the parcel or delivery issue"
            />
          </label>
          <button className="primary" disabled={sending}>
            Send report
          </button>
          {message && <p role="status">{message}</p>}
        </form>
      </details>
    </div>
  );
}

function App() {
  return (
    <main>
      <header className="row">
        <Brand subtitle="Lahore, Pakistan" />
        <Status value="Live tracking" />
      </header>

      <Routes>
        <Route path="/track/:trackingToken" element={<Track />} />
        <Route path="*" element={<Track />} />
      </Routes>

      <footer>
        <span>Need help with your parcel? Contact S2C Lahore support.</span>
        <span>S2C • Seller to Customer • Lahore, Pakistan</span>
      </footer>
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
