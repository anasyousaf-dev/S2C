import { create } from 'zustand';
import { io, type Socket } from 'socket.io-client';

export const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:4000'
).replace(/\/+$/, '');

const ACCESS_KEY = 's2c.admin.accessToken';
const REFRESH_KEY = 's2c.admin.refreshToken';

export function formatPkr(paisa: number): string {
  const rupees = Math.round((paisa || 0) / 100);
  return `PKR ${rupees.toLocaleString('en-US')}`;
}

export interface AdminUser {
  id: string;
  role: string;
  name: string;
  phone: string;
}

export interface OverviewResponse {
  stats: {
    activeBatches: number;
    deliveriesToday: number;
    codCollectedTodayPaisa: number;
    returnsPercent: number;
    pendingApprovals: number;
  };
  zones: Array<{
    id: string;
    name: string;
    slug: string;
    centerLat: number;
    centerLng: number;
    activeBatches: number;
    onlineRiders: number;
  }>;
  liveBatches: Array<{
    id: string;
    publicCode: string;
    status: string;
    zoneId: string;
    zoneName: string;
    companyName: string;
    riderName: string | null;
    stopsCount: number;
    deliveredStops: number;
    totalValuePaisa: number;
    totalDistanceKm: number;
    riderEarningPaisa: number;
    createdAt: string;
  }>;
}

export interface ApiBatchStop {
  id: string;
  sequence: number;
  status: string;
  failedReason: string | null;
  proofVerified: boolean;
  order: {
    id: string;
    publicCode: string;
    customerName: string;
    customerPhone: string;
    address: string;
    amountPaisa: number;
    paymentType: string;
    status: string;
  };
}

export interface ApiBatch {
  id: string;
  publicCode: string;
  status: string;
  zoneId: string;
  totalValuePaisa: number;
  totalDistanceKm: number;
  riderEarningPaisa: number;
  createdAt: string;
  zone: { id: string; name: string };
  seller: {
    id: string;
    name: string;
    sellerProfile?: { businessName: string } | null;
  };
  rider?: { id: string; name: string; phone: string } | null;
  offeredRider?: { id: string; name: string; phone: string } | null;
  stops: ApiBatchStop[];
}

export interface ApiRider {
  id: string;
  name: string;
  phone: string;
  status: string;
  createdAt: string;
  profile: {
    vehicleType: string;
    vehicleNumber: string | null;
    cnic: string | null;
    licenceNumber?: string | null;
    licenceInfo?: string | null;
    payoutMethod?: string | null;
    payoutAccountNumber?: string | null;
    online: boolean;
    approved: boolean;
    rejectionReason?: string | null;
    cnicStatus: string;
    licenceStatus: string;
    vehicleStatus: string;
    cnicRejectionReason?: string | null;
    licenceRejectionReason?: string | null;
    vehicleRejectionReason?: string | null;
    zoneId?: string | null;
    zone?: { id: string; name: string } | null;
  } | null;
  documents?: {
    cnicFrontUrl: string | null;
    cnicBackUrl: string | null;
    licencePhotoUrl: string | null;
    vehiclePhotoUrl: string | null;
  };
  deposit: {
    balancePaisa: number;
    limitPaisa: number;
    inUsePaisa: number;
    freePaisa: number;
    cashToTransferPaisa: number;
  };
}

export interface ApiCompany {
  id: string;
  name: string;
  phone: string;
  status: string;
  profile: {
    businessName: string;
    pickupAddress: string;
    approved: boolean;
    rejectionReason?: string | null;
    zone?: { id: string; name: string } | null;
  } | null;
  stats: {
    totalOrders: number;
    deliveredOrders: number;
    returnedOrders: number;
    returnsPercent: number;
    pendingCodPaisa: number;
  };
  latestInvoice: {
    id: string;
    invoiceNumber: string;
    totalFeesPaisa: number;
    status: string;
  } | null;
}

export interface ApiPaymentsPayload {
  riderPayouts: Array<{
    id: string;
    amountPaisa: number;
    status: string;
    scheduledFor: string;
    paidAt: string | null;
    user: { id: string; name: string; phone: string };
  }>;
  sellerPayouts: Array<{
    id: string;
    amountPaisa: number;
    status: string;
    scheduledFor: string;
    paidAt: string | null;
    user: {
      id: string;
      name: string;
      phone: string;
      sellerProfile?: { businessName: string } | null;
    };
  }>;
  weeklyInvoices: Array<{
    id: string;
    invoiceNumber: string;
    weekStart: string;
    weekEnd: string;
    ordersCount: number;
    deliveredCount: number;
    returnedCount: number;
    totalFeesPaisa: number;
    status: string;
    paidAt: string | null;
    seller: {
      id: string;
      name: string;
      sellerProfile?: { businessName: string } | null;
    };
  }>;
}

export interface ApiDispute {
  id: string;
  batchCode: string;
  orderCode: string;
  customerName: string;
  address: string;
  zoneName: string;
  companyName: string;
  riderName: string | null;
  failedReason: string | null;
  callLog: Array<{ at?: string; channel?: string; note?: string }> | null;
  proofPhotoUrl: string | null;
  proofVerified: boolean;
  disputeStatus: string;
  disputeNote: string | null;
}

export interface AdminStore {
  user: AdminUser | null;
  overview: OverviewResponse | null;
  batches: ApiBatch[];
  riders: ApiRider[];
  companies: ApiCompany[];
  payments: ApiPaymentsPayload | null;
  disputes: ApiDispute[];
  settings: Record<string, string>;
  loading: boolean;
  busy: boolean;
  error: string;
  offline: boolean;
  socketConnected: boolean;
}

export const state = create<AdminStore>(() => ({
  user: null,
  overview: null,
  batches: [],
  riders: [],
  companies: [],
  payments: null,
  disputes: [],
  settings: {},
  loading: Boolean(localStorage.getItem(ACCESS_KEY)),
  busy: false,
  error: '',
  offline: false,
  socketConnected: false,
}));

export const patch = state.setState;

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_KEY);
}

export function setTokens(accessToken: string, refreshToken: string) {
  localStorage.setItem(ACCESS_KEY, accessToken);
  localStorage.setItem(REFRESH_KEY, refreshToken);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

export async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; skipAuth?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getAccessToken();
  if (!options.skipAuth && token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    patch({ offline: true });
    throw new Error(`Cannot reach S2C API at ${API_URL}. Ensure the API server is running.`);
  }

  patch({ offline: false });

  if (res.status === 401 && !options.skipAuth) {
    const refreshToken = localStorage.getItem(REFRESH_KEY);
    if (refreshToken) {
      const refRes = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      }).catch(() => null);
      if (refRes?.ok) {
        const refData = (await refRes.json()) as {
          accessToken: string;
          refreshToken: string;
        };
        setTokens(refData.accessToken, refData.refreshToken);
        return apiRequest<T>(path, options);
      }
    }
    clearTokens();
    patch({ user: null });
    throw new Error('Session expired. Sign in again.');
  }

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

let adminSocket: Socket | null = null;
let fallbackInterval: ReturnType<typeof setInterval> | null = null;

export function disconnectAdminSocket() {
  if (adminSocket) {
    adminSocket.removeAllListeners();
    adminSocket.disconnect();
    adminSocket = null;
  }
  if (fallbackInterval) {
    clearInterval(fallbackInterval);
    fallbackInterval = null;
  }
  patch({ socketConnected: false });
}

export function connectAdminSocket() {
  disconnectAdminSocket();
  const token = getAccessToken();
  if (!token) return;

  const startFallback = () => {
    if (!fallbackInterval) {
      fallbackInterval = setInterval(() => {
        if (!state.getState().busy) {
          void loadAllAdminData(true);
        }
      }, 5000);
    }
  };
  const stopFallback = () => {
    if (fallbackInterval) {
      clearInterval(fallbackInterval);
      fallbackInterval = null;
    }
  };

  startFallback();
  const socket = io(API_URL, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
    auth: (cb) => cb({ token: getAccessToken() }),
  });

  socket.on('connect', () => {
    patch({ socketConnected: true, offline: false });
    stopFallback();
    void loadAllAdminData(true);
  });
  socket.on('disconnect', () => {
    patch({ socketConnected: false });
    startFallback();
  });
  socket.on('connect_error', () => {
    patch({ socketConnected: false });
    startFallback();
  });

  for (const evt of [
    'batch:updated',
    'stop:updated',
    'order:updated',
    'wallet:updated',
    'account:updated',
  ]) {
    socket.on(evt, () => {
      void loadAllAdminData(true);
    });
  }
  adminSocket = socket;
}

export async function fetchAuthorizedImageBlobUrl(url: string): Promise<string> {
  const token = getAccessToken();
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error(`Could not load secure document (${res.status})`);
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export async function loginAdmin(phone: string, password: string) {
  patch({ busy: true, error: '' });
  try {
    const res = await apiRequest<{
      user: AdminUser;
      accessToken: string;
      refreshToken: string;
    }>('/auth/login', {
      method: 'POST',
      skipAuth: true,
      body: { phone, password, role: 'ADMIN' },
    });
    setTokens(res.accessToken, res.refreshToken);
    patch({ user: res.user, error: '' });
    await loadAllAdminData();
    connectAdminSocket();
  } catch (err) {
    patch({
      error: err instanceof Error ? err.message : 'Sign in failed.',
    });
  } finally {
    patch({ busy: false });
  }
}

export async function logoutAdmin() {
  disconnectAdminSocket();
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  if (refreshToken) {
    await apiRequest('/auth/logout', {
      method: 'POST',
      skipAuth: true,
      body: { refreshToken },
    }).catch(() => undefined);
  }
  clearTokens();
  patch({
    user: null,
    overview: null,
    batches: [],
    riders: [],
    companies: [],
    payments: null,
    disputes: [],
    settings: {},
    error: '',
  });
}

export async function bootstrapAdmin() {
  const token = getAccessToken();
  if (!token) {
    patch({ loading: false });
    return;
  }
  patch({ loading: true, error: '' });
  try {
    const me = await apiRequest<{ user: AdminUser }>('/auth/me');
    if (me.user.role !== 'ADMIN') {
      clearTokens();
      patch({ user: null, loading: false });
      return;
    }
    patch({ user: me.user });
    await loadAllAdminData();
    connectAdminSocket();
  } catch (err) {
    patch({
      error: err instanceof Error ? err.message : 'Could not restore admin session.',
    });
  } finally {
    patch({ loading: false });
  }
}

export async function loadAllAdminData(silent = false) {
  if (!silent) patch({ loading: true, error: '' });
  try {
    const [overview, batchesRes, ridersRes, companiesRes, paymentsRes, disputesRes, settingsRes] =
      await Promise.all([
        apiRequest<OverviewResponse>('/admin/overview'),
        apiRequest<{ batches: ApiBatch[] }>('/admin/batches'),
        apiRequest<{ riders: ApiRider[] }>('/admin/riders'),
        apiRequest<{ companies: ApiCompany[] }>('/admin/companies'),
        apiRequest<ApiPaymentsPayload>('/admin/payments'),
        apiRequest<{ disputes: ApiDispute[] }>('/admin/disputes'),
        apiRequest<{ map: Record<string, string> }>('/admin/settings'),
      ]);
    patch({
      overview,
      batches: batchesRes.batches,
      riders: ridersRes.riders,
      companies: companiesRes.companies,
      payments: paymentsRes,
      disputes: disputesRes.disputes,
      settings: settingsRes.map,
      error: '',
    });
  } catch (err) {
    if (!silent) {
      patch({
        error: err instanceof Error ? err.message : 'Could not load admin data.',
      });
    }
  } finally {
    if (!silent) patch({ loading: false });
  }
}

export async function runAdminAction(fn: () => Promise<void>) {
  patch({ busy: true, error: '' });
  try {
    await fn();
    await loadAllAdminData();
  } catch (err) {
    patch({
      error: err instanceof Error ? err.message : 'Action failed.',
    });
  } finally {
    patch({ busy: false });
  }
}
