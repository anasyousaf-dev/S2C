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
  RefreshCw,
} from 'lucide-react';
import {
  Appearance,
  Brand,
  Boundary,
  LoadingSkeleton,
} from '@s2c/design-tokens/web';
import {
  state,
  bootstrapAdmin,
  loginAdmin,
  logoutAdmin,
  loadAllAdminData,
  runAdminAction,
  apiRequest,
} from './service';
import { Dashboard } from './Dashboard';
import { Content } from './Records';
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
  const {
    user,
    error,
    busy,
    loading,
    offline,
    socketConnected,
    companies,
    overview,
  } = state();
  const [reveal, show] = useState(false);
  const [newBatchOpen, setNewBatchOpen] = useState(false);
  const location = useLocation();

  const currentItem =
    SIDEBAR_ITEMS.find((item) => item.path === location.pathname) ||
    SIDEBAR_ITEMS[0];
  const page = currentItem.name;

  useEffect(() => {
    void bootstrapAdmin();
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  if (!user) {
    if (loading) {
      return (
        <main className="login">
          <div style={{ width: 'min(480px, 100%)' }}>
            <LoadingSkeleton rows={4} />
          </div>
        </main>
      );
    }

    return (
      <main className="login">
        <div className="access">
          <div className="cover">
            <div className="row">
              <Brand subtitle="Admin Console" />
              <Appearance />
            </div>
            <img
              src="/admin-hero.jpg"
              alt="Lahore skyline with Badshahi Mosque, Minar-e-Pakistan, and S2C delivery routes"
            />
            <div className="cover-copy">
              <h2>Same-city dispatch for Lahore</h2>
              <p>
                Monitor zone batches, rider deposit limits, verified delivery
                proofs, and seller settlements from one clear console.
              </p>
              <div className="zone-pills">
                {['Gulberg', 'DHA', 'Johar Town', 'Model Town'].map((z) => (
                  <span key={z} className="zone-chip">
                    {z}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <form
            className="panel stack"
            onSubmit={(e) => {
              e.preventDefault();
              const fields = Object.fromEntries(new FormData(e.currentTarget));
              void loginAdmin(String(fields.Phone), String(fields.Password));
            }}
          >
            <div className="stack" style={{ gap: 4 }}>
              <h1>Operations sign in</h1>
              <p>
                Enter your admin phone and password to manage Lahore operations.
              </p>
            </div>

            <label>
              Phone
              <input
                className="auth-input"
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
                  className="auth-input"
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
          </form>
        </div>
      </main>
    );
  }

  const todayLabel = new Date().toLocaleDateString('en-PK', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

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
            <div className="avatar-chip">
              {user.name
                .split(/\s+/)
                .slice(0, 2)
                .map((p) => p[0])
                .join('')
                .toUpperCase()}
            </div>
            <div className="admin-copy">
              <strong style={{ display: 'block', fontSize: 14 }}>
                {user.name}
              </strong>
              <small>Lahore, Pakistan</small>
            </div>
          </div>
          <button
            type="button"
            className="btn-outline"
            style={{ width: '100%', justifyContent: 'flex-start' }}
            onClick={() => void logoutAdmin()}
          >
            <LogOut size={16} />
            <span className="nav-label">Sign out</span>
          </button>
        </div>
      </aside>

      <main className="workspace">
        <header className="top-bar">
          <h1>{page}</h1>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <span
              className="date-pill"
              style={{
                background: socketConnected
                  ? 'var(--successSoft)'
                  : 'var(--warningSoft)',
                color: socketConnected ? 'var(--success)' : 'var(--warning)',
                fontWeight: 600,
              }}
            >
              ● {socketConnected ? 'Live' : 'Reconnecting'}
            </span>
            <span className="date-pill">{todayLabel} • Lahore, Pakistan</span>
            <Appearance />
            <button
              type="button"
              className="btn-outline"
              disabled={loading || busy}
              onClick={() => void loadAllAdminData()}
            >
              <RefreshCw size={15} />
              Refresh
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => setNewBatchOpen(true)}
            >
              <Plus size={16} />
              Form batch
            </button>
          </div>
        </header>

        {(error || offline) && (
          <p role="alert">
            {error || 'Connection interrupted. Refresh to check status.'}
          </p>
        )}

        {loading && !overview ? (
          <LoadingSkeleton rows={6} />
        ) : page === 'Overview' ? (
          <Dashboard />
        ) : (
          <Content page={page} />
        )}
      </main>

      {newBatchOpen && (
        <dialog open onCancel={() => setNewBatchOpen(false)}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const sellerId = String(fd.get('sellerId') || '');
              const zoneId = String(fd.get('zoneId') || '') || undefined;
              if (!sellerId) return;
              await runAdminAction(async () => {
                await apiRequest('/admin/batches/form', {
                  method: 'POST',
                  body: { sellerId, zoneId, force: true },
                });
                setNewBatchOpen(false);
              });
            }}
          >
            <div className="row">
              <h2>Form batch from created orders</h2>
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
              Seller company
              <select name="sellerId" required defaultValue="">
                <option value="" disabled>
                  Select a seller
                </option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.profile?.businessName || c.name} ({c.phone})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Zone (optional — auto-selects largest queue)
              <select name="zoneId" defaultValue="">
                <option value="">Auto-detect zone</option>
                {(overview?.zones || []).map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" disabled={busy} className="primary">
              {busy ? 'Forming…' : 'Force-form batch'}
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
