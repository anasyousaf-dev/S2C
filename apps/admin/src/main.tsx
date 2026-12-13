import { useState, useEffect, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  MapPin,
  Package,
  Store,
  Bike,
  ShieldCheck,
  Wallet,
  Banknote,
  Landmark,
  Tags,
  SlidersHorizontal,
  MessagesSquare,
  ChartColumn,
  Bell,
  Settings,
  History,
  LogOut,
  Menu,
  X,
  RefreshCw,
  Radio,
  ArrowRight,
  Eye,
  EyeOff,
} from 'lucide-react';
import { Appearance, Brand, Boundary } from '@s2c/design-tokens/web';
import { demo } from '@s2c/shared';
import { api, state, patch, load, act } from './service';
import { Content } from './Records';
import '@s2c/design-tokens/web.css';
import './style.css';
const Dashboard = lazy(() =>
  import('./Dashboard').then((m) => ({ default: m.Dashboard })),
);
const pages = {
  Dashboard: LayoutDashboard,
  'Live Operations': MapPin,
  Deliveries: Package,
  Sellers: Store,
  Riders: Bike,
  'Rider Verification': ShieldCheck,
  Payments: Wallet,
  'COD Management': Banknote,
  Settlements: Landmark,
  Pricing: Tags,
  'Assignment Settings': SlidersHorizontal,
  Complaints: MessagesSquare,
  Reports: ChartColumn,
  Notifications: Bell,
  Settings,
  'Audit Logs': History,
};
const path = (p: string) =>
  p === 'Dashboard' ? '/' : '/' + p.toLowerCase().replaceAll(' ', '-');
function App() {
  const { data, error, busy, offline } = state(),
    [open, set] = useState(false),
    [reveal, show] = useState(false),
    location = useLocation(),
    page =
      Object.keys(pages).find((p) => path(p) === location.pathname) ||
      'Dashboard';
  const signed = !!data;
  useEffect(() => {
    if (signed) {
      const sync = () => {
        if (!state.getState().busy)
          void load().catch(() => patch({ offline: true }));
      };
      const off = api.subscribe(sync, (online) => patch({ offline: !online }));
      window.addEventListener('online', sync);
      return () => {
        off();
        window.removeEventListener('online', sync);
      };
    }
  }, [signed]);
  useEffect(() => {
    set(false);
    patch({ error: '' });
    window.scrollTo(0, 0);
  }, [page]);
  useEffect(() => {
    if (!open) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') set(false);
    };
    window.addEventListener('keydown', escape);
    const desktop = matchMedia('(min-width: 961px)');
    const resize = () => {
      if (desktop.matches) set(false);
    };
    desktop.addEventListener('change', resize);
    const trigger = document.querySelector<HTMLButtonElement>(
      'header button[aria-label="Navigation"]',
    );
    document
      .querySelector<HTMLButtonElement>(
        'aside button[aria-label="Close navigation"]',
      )
      ?.focus();
    return () => {
      window.removeEventListener('keydown', escape);
      desktop.removeEventListener('change', resize);
      trigger?.focus();
    };
  }, [open]);
  if (!data)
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
              <Brand />
              <Appearance />
            </div>
            <div className="stack login-title">
              <h1>Operations sign in</h1>
              <p>Manage deliveries, riders and settlements in Lahore.</p>
            </div>

            <label>
              Phone
              <input
                name="Phone"
                type="tel"
                required
                autoComplete="username"
                defaultValue={api.mock ? demo.Admin : ''}
              />
            </label>
            <label>
              Password
              <span className="secret">
                <input
                  name="Password"
                  type={reveal ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  defaultValue={api.mock ? demo.password : ''}
                />
                <button
                  className="icon"
                  type="button"
                  aria-label={reveal ? 'Hide password' : 'Show password'}
                  onClick={() => show(!reveal)}
                >
                  {reveal ? <EyeOff /> : <Eye />}
                </button>
              </span>
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy} className="primary">
              {busy ? 'Signing in…' : 'Sign in'}
              <ArrowRight />
            </button>
            {api.mock && (
              <small className="demo-note">
                Demo account · All activity and payments are simulated.
              </small>
            )}
          </form>
        </div>
      </main>
    );
  return (
    <div className="shell">
      {open && (
        <button
          aria-label="Dismiss menu"
          className="scrim"
          onClick={() => set(false)}
        />
      )}
      <aside className={open ? 'open' : ''}>
        <div className="row">
          <Brand />
          <button
            className="mobile"
            aria-label="Close navigation"
            onClick={() => set(false)}
          >
            <X />
          </button>
        </div>
        <nav>
          {Object.entries(pages).map(([name, Icon], i) => (
            <div key={name}>
              {[0, 3, 6, 11].includes(i) && (
                <small>
                  {
                    (
                      {
                        0: 'Operations',
                        3: 'Network',
                        6: 'Finance & rules',
                        11: 'Workspace',
                      } as Record<number, string>
                    )[i]
                  }
                </small>
              )}
              <Link
                aria-current={page === name ? 'page' : undefined}
                onClick={() => set(false)}
                to={path(name)}
              >
                <Icon />
                {name}
              </Link>
            </div>
          ))}
        </nav>
        <button
          onClick={() =>
            act(async () => {
              await api.call('auth/logout', undefined);
              patch({ data: undefined });
            })
          }
        >
          <LogOut />
          Log out
        </button>
      </aside>
      <main inert={open}>
        <header className="row">
          <div className="flex items-center gap-2">
            <button
              className="mobile"
              aria-expanded={open}
              aria-label="Navigation"
              onClick={() => set(!open)}
            >
              <Menu />
            </button>
            <MapPin size={18} />
            Lahore
            {api.mock && <small className="demo-label">Demo</small>}
          </div>
          <div className="flex items-center gap-1">
            <button
              aria-label="Refresh"
              disabled={busy}
              className="icon"
              onClick={() => act(load)}
            >
              <RefreshCw />
            </button>
            <Appearance />
            <Link
              className="icon"
              aria-label="Notifications"
              to="/notifications"
            >
              <Bell />
            </Link>
            <Link className="tile" to="/settings" aria-label="Account">
              {data.me.name
                .split(' ')
                .map((x) => x[0])
                .join('')}
            </Link>
          </div>
        </header>
        <div className="workspace stack">
          <div className="row">
            <div>
              <h1>{page === 'Dashboard' ? 'Operations overview' : page}</h1>
              {api.mock && <small>Simulated operations and payments</small>}
            </div>
            {page === 'Dashboard' && (
              <Link className="primary" to="/live-operations">
                <Radio />
                Live operations
              </Link>
            )}
          </div>
          {(error || offline) && (
            <p role="alert">
              {error || 'Connection interrupted. Refresh to check status.'}
            </p>
          )}
          {['Dashboard', 'Reports'].includes(page) && (
            <Suspense fallback={<p>Loading metrics…</p>}>
              <Dashboard data={data} />
            </Suspense>
          )}
          <Content
            key={location.pathname + location.search}
            page={page}
            data={data}
          />
        </div>
      </main>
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
