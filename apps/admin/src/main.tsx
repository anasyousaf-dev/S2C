import { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, useLocation } from 'react-router-dom';
import {
  LayoutGrid,
  Package,
  Bike,
  Building2,
  CreditCard,
  AlertCircle,
  Settings,
  Plus,
  LogOut,
  Eye,
  EyeOff,
  ArrowRight,
  X,
} from 'lucide-react';
import { Appearance, Brand, Boundary } from '@s2c/design-tokens/web';
import { api, state, patch, load, act } from './service';
import { Dashboard } from './Dashboard';
import { Content } from './Records';
import { ADMIN_BATCHES, type AdminBatch } from './mockAdmin';
import '@s2c/design-tokens/web.css';
import './style.css';

const SIDEBAR_ITEMS = [
  { name: 'Overview', path: '/', Icon: LayoutGrid },
  { name: 'Batches', path: '/batches', Icon: Package },
  { name: 'Riders', path: '/riders', Icon: Bike },
  { name: 'Companies', path: '/companies', Icon: Building2 },
  { name: 'Payments', path: '/payments', Icon: CreditCard },
  { name: 'Disputes', path: '/disputes', Icon: AlertCircle },
  { name: 'Settings', path: '/settings', Icon: Settings },
] as const;

function App() {
  const { data, error, busy, offline } = state();
  const [previewMode, setPreviewMode] = useState(true);
  const [reveal, show] = useState(false);
  const [newBatchOpen, setNewBatchOpen] = useState(false);
  const [batches, setBatches] = useState<AdminBatch[]>(ADMIN_BATCHES);
  const location = useLocation();

  const currentItem =
    SIDEBAR_ITEMS.find((item) => item.path === location.pathname) ||
    SIDEBAR_ITEMS[0];
  const page = currentItem.name;

  const signedIn = !!data || previewMode;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  if (!signedIn) {
    return (
      <main className="login">
        <div className="access">
          <div className="cover">
            <img
              src="/lahore.jpg"
              alt="S2C rider delivering a parcel in Lahore"
            />
          </div>
          <form
            className="panel stack"
            onSubmit={(e) => {
              e.preventDefault();
              const fields = Object.fromEntries(new FormData(e.currentTarget));
              void act(async () => {
                await api.call('auth/login', {
                  Role: 'Admin',
                  Phone: String(fields.Phone),
                  Password: String(fields.Password),
                });
                await load();
              });
            }}
          >
            <div className="row">
              <Brand subtitle="Admin Console" />
              <Appearance />
            </div>
            <div className="stack" style={{ gap: 4 }}>
              <h1>Operations sign in</h1>
              <p>Manage Lahore batches, riders, companies and payouts.</p>
            </div>

            <label>
              Phone
              <input
                name="Phone"
                type="tel"
                required
                placeholder="0300 0000000"
                autoComplete="username"
              />
            </label>
            <label>
              Password
              <span className="secret">
                <input
                  name="Password"
                  type={reveal ? 'text' : 'password'}
                  required
                  placeholder="Enter password"
                  autoComplete="current-password"
                />
                <button
                  className="icon"
                  type="button"
                  aria-label={reveal ? 'Hide password' : 'Show password'}
                  onClick={() => show(!reveal)}
                >
                  {reveal ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy} className="primary">
              {busy ? 'Signing in…' : 'Sign in'}
              <ArrowRight size={16} />
            </button>
            <button
              type="button"
              className="btn-outline"
              onClick={() => setPreviewMode(true)}
            >
              Open UI preview
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <div className="shell">
      <aside>
        <Brand subtitle="Admin Console" />
        <nav aria-label="Admin navigation">
          {SIDEBAR_ITEMS.map(({ name, path, Icon }) => (
            <Link
              key={name}
              to={path}
              aria-current={page === name ? 'page' : undefined}
              title={name}
            >
              <Icon size={18} />
              <span className="nav-label">{name}</span>
            </Link>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="admin-profile">
            <div className="avatar-chip">AL</div>
            <div className="admin-copy">
              <strong style={{ display: 'block', fontSize: 14 }}>Admin</strong>
              <small>Lahore, Pakistan</small>
            </div>
          </div>
          <button
            type="button"
            className="btn-outline"
            style={{ width: '100%', justifyContent: 'flex-start' }}
            onClick={() => {
              setPreviewMode(false);
              patch({ data: undefined });
            }}
          >
            <LogOut size={16} />
            <span className="nav-label">Sign out</span>
          </button>
        </div>
      </aside>

      <main className="workspace">
        {/* Top bar matching Reference Image 5 */}
        <header className="top-bar">
          <h1>{page}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="date-pill">Tue, 3 Sep 2024 • Lahore, Pakistan</span>
            <Appearance />
            <button
              type="button"
              className="primary"
              onClick={() => setNewBatchOpen(true)}
            >
              <Plus size={16} />
              New batch
            </button>
          </div>
        </header>

        {(error || offline) && (
          <p role="alert">
            {error || 'Connection interrupted. Refresh to check status.'}
          </p>
        )}

        {page === 'Overview' ? (
          <Dashboard batches={batches} />
        ) : (
          <Content page={page} data={data} batches={batches} />
        )}
      </main>

      {/* New Batch Dialog */}
      {newBatchOpen && (
        <dialog open onCancel={() => setNewBatchOpen(false)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const company = String(fd.get('company') || 'Zainab Store');
              const zone = String(fd.get('zone') || 'Gulberg') as AdminBatch['zone'];
              const rider = 'Rider: ' + String(fd.get('rider') || 'Ahmed R.');
              const stopsCount = Number(fd.get('stops') || 5);
              const nextBatch: AdminBatch = {
                id: 'B-' + (10235 + batches.length),
                company,
                rider,
                zone,
                stopsCount,
                status: 'Active',
                stops: [
                  {
                    index: 1,
                    orderNo: 'S2C-88450',
                    customer: 'Ayesha Khan',
                    address: `${zone}, Lahore`,
                    codMinor: 200000,
                    status: 'Active',
                  },
                ],
              };
              setBatches((prev) => [nextBatch, ...prev]);
              setNewBatchOpen(false);
            }}
          >
            <div className="row">
              <h2>Create new batch</h2>
              <button
                type="button"
                className="icon"
                aria-label="Close"
                onClick={() => setNewBatchOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <label>
              Company
              <input name="company" required placeholder="Zainab Store" />
            </label>
            <label>
              Zone
              <select name="zone" defaultValue="Gulberg">
                <option value="Gulberg">Gulberg</option>
                <option value="DHA">DHA</option>
                <option value="Johar Town">Johar Town</option>
                <option value="Model Town">Model Town</option>
              </select>
            </label>
            <label>
              Rider
              <input name="rider" required placeholder="Ahmed R." />
            </label>
            <label>
              Stops (min 5)
              <input name="stops" type="number" min={5} max={10} defaultValue={5} />
            </label>
            <button type="submit" className="primary">
              Create batch
            </button>
          </form>
        </dialog>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <Boundary>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </Boundary>,
);
