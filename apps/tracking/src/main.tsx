import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  BrowserRouter,
  Route,
  Routes,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  Bike,
  Store,
  ShieldCheck,
  Clock3,
  KeyRound,
  Search,
} from 'lucide-react';
import { money } from '@s2c/shared';
import {
  Appearance,
  Brand,
  Boundary,
  DemoMap,
  Status,
  ErrorState,
  LoadingSkeleton,
  EmptyState,
} from '@s2c/design-tokens/web';
import '@s2c/design-tokens/web.css';
import './style.css';

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:4000'
).replace(/\/+$/, '');

interface TrackingTimelineItem {
  key: string;
  label: string;
  completed: boolean;
  at: string | null;
}

interface TrackingResponse {
  publicCode: string;
  status: string;
  zoneName: string;
  sellerName: string;
  customerFirstName: string;
  destinationArea: string;
  paymentType: 'COD' | 'PREPAID';
  codAmountPaisa: number;
  riderFirstName: string | null;
  deliveryCodeHint: string | null;
  timeline: TrackingTimelineItem[];
  updatedAt: string;
  devDeliveryCode?: string;
}

function formatStatusLabel(status: string): string {
  const map: Record<string, string> = {
    CREATED: 'Created',
    IN_BATCH: 'Rider assigned',
    OUT_FOR_DELIVERY: 'Out for delivery',
    DELIVERED: 'Delivered',
    FAILED_ATTEMPT: 'Attempt failed',
    RETURNED: 'Returned',
    CANCELLED: 'Cancelled',
  };
  return map[status] || status;
}

function formatTime(iso: string | null): string {
  if (!iso) return 'Pending';
  try {
    return new Date(iso).toLocaleString('en-PK', {
      hour: 'numeric',
      minute: '2-digit',
      day: 'numeric',
      month: 'short',
    });
  } catch {
    return iso;
  }
}

function Track() {
  const { trackingToken: paramToken = '' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = (paramToken || searchParams.get('token') || '').trim();

  const [inputCode, setInputCode] = useState(token);
  const [record, setRecord] = useState<TrackingResponse | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(Boolean(token));
  const [attempt, retry] = useState(0);

  useEffect(() => {
    setInputCode(token);
    if (!token) {
      setRecord(null);
      setError('');
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    setError('');
    fetch(`${API_URL}/track/${encodeURIComponent(token)}`, {
      signal: ctrl.signal,
    })
      .then(async (res) => {
        const body = (await res.json().catch(() => ({}))) as {
          error?: string;
        } & Partial<TrackingResponse>;
        if (!res.ok) {
          throw new Error(
            body.error || 'Could not find parcel tracking record.',
          );
        }
        setRecord(body as TrackingResponse);
      })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        setRecord(null);
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to reach S2C tracking service.',
        );
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [token, attempt]);

  if (!token) {
    return (
      <div className="stack" style={{ gap: 16 }}>
        <div className="tracking-hero">
          <img
            src="/tracking-hero.jpg"
            alt="Parcel resting safely on a Lahore doorstep"
          />
        </div>
        <section className="panel stack">
          <h1>Track your Lahore parcel</h1>
          <p>
            Enter the tracking token or order code (e.g. S2C-12345) sent via
            WhatsApp or SMS.
          </p>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (!inputCode.trim()) return;
              navigate(`/track/${encodeURIComponent(inputCode.trim())}`);
            }}
          >
            <input
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value)}
              placeholder="Enter tracking token or S2C-XXXXX"
              aria-label="Tracking token or order code"
              required
            />
            <button type="submit" className="primary">
              <Search size={16} />
              Track parcel
            </button>
          </form>
        </section>
      </div>
    );
  }

  if (loading) {
    return <LoadingSkeleton rows={5} />;
  }

  if (error || !record) {
    return (
      <section className="panel">
        <ErrorState
          message={error || 'Tracking record not found.'}
          onRetry={() => retry((n) => n + 1)}
        />
      </section>
    );
  }

  const statusLabel = formatStatusLabel(record.status);
  const unpaidCod =
    record.paymentType === 'COD' &&
    record.codAmountPaisa > 0 &&
    record.status !== 'DELIVERED';
  const progress =
    record.status === 'DELIVERED'
      ? 1
      : record.status === 'OUT_FOR_DELIVERY'
        ? 0.72
        : record.status === 'IN_BATCH'
          ? 0.38
          : 0.14;

  return (
    <div className="stack" style={{ gap: 16 }}>
      {/* Top Doorstep Parcel Hero Illustration */}
      <div className="tracking-hero">
        <img
          src={
            record.status === 'DELIVERED'
              ? '/success-delivered.jpg'
              : '/tracking-hero.jpg'
          }
          alt="Parcel resting safely on a Lahore doorstep"
        />
      </div>

      {/* Order summary card */}
      <section className="panel stack">
        <div className="row">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Store size={16} color="var(--primaryPressed)" />
            <strong>{record.sellerName}</strong>
          </div>
          <Status value={statusLabel} />
        </div>

        <div>
          <small>Order number</small>
          <h1>{record.publicCode}</h1>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Clock3 size={15} color="var(--primaryPressed)" />
          <p>
            Lahore Zone: <strong>{record.zoneName}</strong> • Updated{' '}
            {formatTime(record.updatedAt)}
          </p>
        </div>

        <DemoMap progress={progress} />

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
            {record.riderFirstName
              ? `Rider • ${record.riderFirstName}`
              : 'Assigning zone rider'}
          </span>
          <small>{record.customerFirstName}</small>
        </div>
      </section>

      {/* Delivery code hint card */}
      {record.deliveryCodeHint && (
        <section className="code-card">
          <div className="row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <KeyRound size={18} color="var(--primaryPressed)" />
              <h2>Delivery code</h2>
            </div>
            <Status value="OTP Proof" />
          </div>
          <p>{record.deliveryCodeHint}</p>
          {record.devDeliveryCode ? (
            <div
              className="code-digits"
              aria-label={`Test delivery code ${record.devDeliveryCode}`}
            >
              {record.devDeliveryCode.split('').map((digit, i) => (
                <div key={i} className="code-box">
                  {digit}
                </div>
              ))}
            </div>
          ) : (
            <small>
              Your 4-digit delivery code was sent directly to your WhatsApp/SMS.
            </small>
          )}
        </section>
      )}

      {/* COD amount card if unpaid */}
      {unpaidCod && (
        <section className="cod-card">
          <small>Cash on delivery (unpaid)</small>
          <strong>{money(record.codAmountPaisa)}</strong>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              marginTop: 4,
            }}
          >
            <ShieldCheck size={16} />
            <p>
              Pay cash at the doorstep upon handover with your delivery code.
            </p>
          </div>
        </section>
      )}

      {/* Vertical status timeline with orange completed steps */}
      <section className="panel stack">
        <h2>Delivery status</h2>
        {record.timeline.length ? (
          <div className="timeline">
            {record.timeline.map((step, idx) => {
              const isCurrent =
                step.completed &&
                (idx === record.timeline.length - 1 ||
                  !record.timeline[idx + 1]?.completed);
              return (
                <div
                  key={step.key}
                  className={'step-row' + (step.completed ? ' completed' : '')}
                  aria-current={isCurrent ? 'step' : undefined}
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
                    <small>{formatTime(step.at)}</small>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title="No timeline events yet"
            description="Refresh shortly to see live delivery updates."
          />
        )}
      </section>
    </div>
  );
}

function App() {
  return (
    <main>
      <header className="row">
        <Brand subtitle="Lahore, Pakistan" />
        <div className="row">
          <Status value="Live tracking" />
          <Appearance />
        </div>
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
