import { create } from 'zustand';
import { Fields } from '@s2c/shared';
import {
  apiFetch,
  connectSocket,
  disconnectSocket,
  getStoredToken,
  projectStopsToMap,
  saveSessionTokens,
  setUnauthorizedHandler,
  type ApiNotification,
  type ApiRiderCurrentResponse,
  type ApiRiderWallet,
  type ApiSellerOrder,
  type ApiSellerOrdersResponse,
  type ApiSellerWallet,
  type ApiUser,
  type ApiZone,
  type MapStop,
} from './apiClient';

export const mock = false;

export const token = () => getStoredToken('access');
export const saveToken = async (access?: string, refresh?: string) =>
  saveSessionTokens(access, refresh);

export function formatError(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  return 'Something went wrong. Please try again.';
}

const initial = {
  page: 'Welcome',
  filter: 'All',
  query: '',
  history: [] as string[],
  f: {} as Fields,
  user: null as ApiUser | null,
  zones: [] as ApiZone[],
  sellerOrders: [] as ApiSellerOrder[],
  sellerSummary: null as ApiSellerOrdersResponse['summary'] | null,
  sellerActiveBatch: null as ApiSellerOrdersResponse['activeBatch'],
  sellerWallet: null as ApiSellerWallet | null,
  riderCurrent: null as ApiRiderCurrentResponse | null,
  riderWallet: null as ApiRiderWallet | null,
  notifications: [] as ApiNotification[],
  batchStops: [] as MapStop[],
  devOtp: '',
  id: '',
  stopIndex: 0,
  error: '',
  message: '',
  busy: false,
  loadingData: false,
  offline: false,
  socketConnected: false,
  apiTestMode: false,
  step: 0,
  themeMode: 'Light' as 'Light' | 'Dark',
};

export const useApp = create(() => initial);
export const patch = useApp.setState;
export const get = useApp.getState;

let generation = 0;

export function reset(message = '') {
  generation++;
  disconnectSocket();
  patch({
    ...initial,
    zones: get().zones,
    apiTestMode: get().apiTestMode,
    themeMode: get().themeMode,
    message,
  });
}

setUnauthorizedHandler(() => {
  reset('Session expired. Sign in again.');
});

export function field(k: string, v: string) {
  patch({ f: { ...get().f, [k]: v }, error: '' });
}

export function go(page: string, replace = false) {
  patch({
    page,
    error: '',
    message: '',
    history: replace ? [] : [...get().history, get().page],
  });
}

export function back() {
  if (get().busy) return true;
  const { history, page, step, user } = get();
  if (step > 0 && ['Register', 'New Delivery'].includes(page)) {
    patch({ step: step - 1, error: '' });
    return true;
  }
  if (!history.length) {
    if (user && page !== 'Home') {
      go('Home', true);
      return true;
    }
    return false;
  }
  patch({
    page: history[history.length - 1],
    history: history.slice(0, -1),
    error: '',
    message: '',
  });
  return true;
}

export function openJob(id: string) {
  patch({ id, f: {}, step: 0 });
  go('Delivery');
}

export function openStop(stopIndex: number) {
  patch({ stopIndex, f: {}, error: '', message: '' });
  go('Stop detail');
}

export async function loadZones() {
  try {
    const [zRes, hRes] = await Promise.all([
      apiFetch<{ zones: ApiZone[] }>('/zones', { skipAuth: true }),
      apiFetch<{ testMode?: boolean }>('/health', { skipAuth: true }).catch(
        () => ({ testMode: false }),
      ),
    ]);
    patch({ zones: zRes.zones, apiTestMode: Boolean(hRes.testMode) });
  } catch {
    // Keep any previously loaded zones
  }
}

export async function refresh(signal?: AbortSignal) {
  const current = ++generation;
  patch({ loadingData: true });
  try {
    const meRes = await apiFetch<{ user: ApiUser; testMode?: boolean }>(
      '/auth/me',
      { signal },
    );
    const user = meRes.user;
    if (meRes.testMode !== undefined) {
      patch({ apiTestMode: Boolean(meRes.testMode) });
    }
    if (!['SELLER', 'RIDER'].includes(user.role)) {
      await saveSessionTokens();
      reset('Use the S2C Admin Console for admin accounts.');
      return;
    }

    const notifRes = await apiFetch<{ notifications: ApiNotification[] }>(
      '/notifications',
      { signal },
    );

    if (user.role === 'SELLER') {
      const [ordersRes, walletRes] = await Promise.all([
        apiFetch<ApiSellerOrdersResponse>('/orders?limit=50', { signal }),
        apiFetch<ApiSellerWallet>('/seller/wallet', { signal }),
      ]);
      if (current === generation && !signal?.aborted) {
        patch({
          user,
          sellerOrders: ordersRes.orders,
          sellerSummary: ordersRes.summary,
          sellerActiveBatch: ordersRes.activeBatch,
          sellerWallet: walletRes,
          notifications: notifRes.notifications,
          offline: false,
        });
      }
    } else {
      const [riderRes, walletRes] = await Promise.all([
        apiFetch<ApiRiderCurrentResponse>('/rider/batches/current', { signal }),
        apiFetch<ApiRiderWallet>('/rider/wallet', { signal }),
      ]);
      if (current === generation && !signal?.aborted) {
        const stops = projectStopsToMap(riderRes.activeBatch);
        patch({
          user,
          riderCurrent: riderRes,
          riderWallet: walletRes,
          batchStops: stops,
          notifications: notifRes.notifications,
          offline: false,
        });
      }
    }
  } finally {
    if (current === generation) {
      patch({ loadingData: false });
    }
  }
}

export async function run(fn: () => Promise<void>, message = '') {
  if (get().busy) return;
  patch({ busy: true, error: '', message: '' });
  try {
    await fn();
    if (get().user) {
      await refresh();
    }
    if (message) patch({ message });
  } catch (e) {
    patch({ error: formatError(e) });
  } finally {
    patch({ busy: false });
  }
}

export function required(f: Fields, labels: string[]) {
  const k = labels.find((label) => !f[label]?.trim());
  if (k) throw Error('Enter ' + k.toLowerCase() + '.');
}

export function startBooking() {
  const sp = get().user?.sellerProfile;
  patch({
    f: {
      'Pickup address': sp?.pickupAddress || '',
      'Pickup pin': sp ? `${sp.pickupLat},${sp.pickupLng}` : '31.5101,74.344',
      Payment: 'COD',
      'Destination pin': sp ? `${sp.pickupLat},${sp.pickupLng}` : '31.5101,74.344',
    },
    step: 0,
  });
  go('New Delivery');
}

export function setThemeMode(next: 'Light' | 'Dark') {
  patch({ themeMode: next });
}

export function toggleTheme() {
  setThemeMode(get().themeMode === 'Dark' ? 'Light' : 'Dark');
}

export function subscribeLive(
  onRefresh: (eventName?: string) => void,
  onConnection: (online: boolean) => void,
) {
  return connectSocket(
    (evt) => onRefresh(evt),
    (connected) => {
      patch({ socketConnected: connected });
      onConnection(connected);
    },
  );
}
