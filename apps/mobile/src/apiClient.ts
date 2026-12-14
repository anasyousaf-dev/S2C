import { Platform } from 'react-native';
import * as Secure from 'expo-secure-store';
import { io, type Socket } from 'socket.io-client';

export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000'
).replace(/\/+$/, '');

export const TRACKING_URL = (
  process.env.EXPO_PUBLIC_TRACKING_URL || 'http://localhost:5174'
).replace(/\/+$/, '');

const ACCESS_KEY = 's2c.mobile.accessToken';
const REFRESH_KEY = 's2c.mobile.refreshToken';

const isNative = Platform.OS !== 'web';

export async function getStoredToken(which: 'access' | 'refresh' = 'access'): Promise<string | null> {
  const key = which === 'access' ? ACCESS_KEY : REFRESH_KEY;
  if (isNative) {
    return Secure.getItemAsync(key);
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage.getItem(key);
  }
  return null;
}

export async function saveSessionTokens(accessToken?: string, refreshToken?: string) {
  if (isNative) {
    if (accessToken) await Secure.setItemAsync(ACCESS_KEY, accessToken);
    else await Secure.deleteItemAsync(ACCESS_KEY);
    if (refreshToken) await Secure.setItemAsync(REFRESH_KEY, refreshToken);
    else await Secure.deleteItemAsync(REFRESH_KEY);
    return;
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    if (accessToken) window.localStorage.setItem(ACCESS_KEY, accessToken);
    else window.localStorage.removeItem(ACCESS_KEY);
    if (refreshToken) window.localStorage.setItem(REFRESH_KEY, refreshToken);
    else window.localStorage.removeItem(REFRESH_KEY);
  }
}

export interface ApiZone {
  id: string;
  name: string;
  slug: string;
  centerLat: number;
  centerLng: number;
  radiusKm: number;
}

export interface ApiUser {
  id: string;
  role: 'SELLER' | 'RIDER' | 'ADMIN';
  name: string;
  phone: string;
  status: 'PENDING_OTP' | 'ACTIVE' | 'SUSPENDED';
  createdAt: string;
  sellerProfile?: {
    businessName: string;
    pickupAddress: string;
    pickupLat: number;
    pickupLng: number;
    zoneId: string | null;
    payoutMethod: string | null;
    payoutAccountTitle: string | null;
    payoutAccountNumber: string | null;
    approved: boolean;
    rejectionReason?: string | null;
    zone?: ApiZone | null;
  } | null;
  riderProfile?: {
    vehicleType: string;
    vehicleNumber: string | null;
    cnic: string | null;
    licenceInfo: string | null;
    licenceNumber?: string | null;
    payoutMethod?: string | null;
    payoutAccountTitle?: string | null;
    payoutAccountNumber?: string | null;
    hasCnicFront?: boolean;
    hasCnicBack?: boolean;
    hasLicencePhoto?: boolean;
    hasVehiclePhoto?: boolean;
    zoneId: string | null;
    online: boolean;
    currentLat: number | null;
    currentLng: number | null;
    cnicStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
    licenceStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
    vehicleStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
    cnicRejectionReason?: string | null;
    licenceRejectionReason?: string | null;
    vehicleRejectionReason?: string | null;
    approved: boolean;
    rejectionReason?: string | null;
    zone?: ApiZone | null;
  } | null;
}

export interface ApiSellerOrder {
  id: string;
  publicCode: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  address: string;
  lat: number;
  lng: number;
  zoneId: string;
  zoneName: string | null;
  amountPaisa: number;
  paymentType: 'COD' | 'PREPAID';
  status: string;
  combinedFeePaisa: number;
  feeLabel: string;
  notes: string | null;
  trackingToken: string;
  trackingUrl: string;
  labelUrl: string;
  hasLabelPdf: boolean;
  createdAt: string;
  deliveredAt: string | null;
  batch: {
    id: string;
    publicCode: string;
    status: string;
    stopSequence: number;
    riderName: string | null;
    riderPhone: string | null;
  } | null;
}

export interface ApiSellerOrdersResponse {
  orders: ApiSellerOrder[];
  summary: {
    totalOrders: number;
    deliveredOrders: number;
    returnedOrders: number;
    createdOrders: number;
    minBatchOrders: number;
    codToReceivePaisa: number;
  };
  activeBatch: {
    id: string;
    publicCode: string;
    status: string;
    zoneName: string;
    riderName: string | null;
    riderPhone: string | null;
    totalStops: number;
    deliveredStops: number;
    stops: Array<{ id: string; sequence: number; status: string }>;
  } | null;
}

export interface ApiSellerWallet {
  codToReceivePaisa: number;
  payoutScheduleLabel: string;
  payoutAccount: {
    method: string | null;
    accountTitle: string | null;
    accountNumber: string | null;
  } | null;
  currentInvoice: {
    id: string;
    invoiceNumber: string;
    weekStart: string;
    weekEnd: string;
    ordersCount: number;
    deliveredCount: number;
    returnedCount: number;
    combinedFeesPaisa: number;
    feeLabel: string;
    status: 'DUE' | 'PAID' | 'OVERDUE';
    paidAt: string | null;
  } | null;
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    weekStart: string;
    weekEnd: string;
    ordersCount: number;
    deliveredCount: number;
    returnedCount: number;
    combinedFeesPaisa: number;
    feeLabel: string;
    status: 'DUE' | 'PAID' | 'OVERDUE';
    paidAt: string | null;
  }>;
  payouts: Array<{
    id: string;
    amountPaisa: number;
    status: string;
    scheduledFor: string;
    paidAt: string | null;
    createdAt: string;
  }>;
}

export interface ApiBatchStop {
  id: string;
  sequence: number;
  status: 'PENDING' | 'DELIVERED' | 'FAILED' | 'RETURNED';
  proofPhotoPath: string | null;
  failedReason: string | null;
  proofVerified: boolean;
  completedAt: string | null;
  order: {
    id: string;
    publicCode: string;
    customerName: string;
    customerPhone: string;
    address: string;
    lat: number;
    lng: number;
    amountPaisa: number;
    paymentType: 'COD' | 'PREPAID';
    status: string;
    trackingToken: string;
    zoneId: string;
  };
}

export interface ApiRiderBatch {
  id: string;
  publicCode: string;
  status: string;
  totalValuePaisa: number;
  totalDistanceKm: number;
  riderEarningPaisa: number;
  offerExpiresAt: string | null;
  zone: ApiZone;
  seller: {
    id: string;
    name: string;
    phone: string;
    sellerProfile?: { businessName: string; pickupAddress: string } | null;
  };
  stops: ApiBatchStop[];
}

export interface ApiDepositLimit {
  depositBalancePaisa: number;
  limitPaisa: number;
  inHandParcelsPaisa: number;
  cashToTransferPaisa: number;
  inUsePaisa: number;
  availableLimitPaisa: number;
}

export interface ApiRiderCurrentResponse {
  riderProfile: ApiUser['riderProfile'];
  activeBatch: ApiRiderBatch | null;
  offeredBatch: ApiRiderBatch | null;
  recentCompleted: ApiRiderBatch[];
  depositLimit: ApiDepositLimit;
  earnings: {
    pendingPayablePaisa: number;
    todayDistanceKm: number;
    todayDeliveredStops: number;
    todayVerifiedReturns: number;
    todayTotalPaisa: number;
  };
}

export interface ApiRiderWallet {
  deposit: {
    balancePaisa: number;
    limitPaisa: number;
    inUsePaisa: number;
    freePaisa: number;
    inHandParcelsPaisa: number;
  };
  cashToTransferPaisa: number;
  todayEarnings: {
    totalPaisa: number;
    pendingPayablePaisa: number;
    distanceKm: number;
    distancePaisa: number;
    deliveredStops: number;
    deliveryBonusPaisa: number;
    verifiedReturns: number;
    returnTripPaisa: number;
    payoutTiming: string;
  };
  transactions: Array<{
    id: string;
    accountType: string;
    type: string;
    amountPaisa: number;
    note: string | null;
    createdAt: string;
  }>;
}

export interface ApiNotification {
  id: string;
  title: string;
  body: string;
  referenceType: string | null;
  referenceId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface MapStop {
  id: string;
  index: number;
  orderNo: string;
  customerName: string;
  phone: string;
  address: string;
  zone: string;
  codMinor: number;
  paymentType: 'COD' | 'PREPAID';
  lat: number;
  lng: number;
  status: 'delivered' | 'next' | 'pending' | 'failed';
  timeLabel: string;
  x: number;
  y: number;
}

export class ApiRequestError extends Error {
  status: number;
  code: string;
  payload?: Record<string, unknown>;
  constructor(status: number, message: string, code = 'API_ERROR', payload?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.payload = payload;
  }
}

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn;
}

export async function apiFetch<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    skipAuth?: boolean;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (!options.skipAuth) {
    const token = await getStoredToken('access');
    if (token) headers.Authorization = `Bearer ${token}`;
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
      signal: options.signal,
    });
  } catch (err) {
    if (options.signal?.aborted) throw err;
    throw new ApiRequestError(0, `Unable to connect to S2C API (${API_URL}).`, 'NETWORK_ERROR');
  }

  if (res.status === 401 && !options.skipAuth) {
    const refresh = await getStoredToken('refresh');
    if (refresh) {
      const refRes = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: refresh }),
      }).catch(() => null);
      if (refRes?.ok) {
        const refData = (await refRes.json()) as {
          accessToken: string;
          refreshToken: string;
        };
        await saveSessionTokens(refData.accessToken, refData.refreshToken);
        return apiFetch<T>(path, options);
      }
    }
    await saveSessionTokens();
    onUnauthorized?.();
    throw new ApiRequestError(401, 'Session expired. Sign in again.', 'UNAUTHORIZED');
  }

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new ApiRequestError(
      res.status,
      String(data.error || `Request failed (${res.status})`),
      String(data.code || 'API_ERROR'),
      data,
    );
  }
  return data as T;
}

let activeSocket: Socket | null = null;

export function disconnectSocket() {
  if (activeSocket) {
    activeSocket.removeAllListeners();
    activeSocket.disconnect();
    activeSocket = null;
  }
}

export function connectSocket(
  onEvent: (eventName: string, payload: unknown) => void,
  onConnection: (online: boolean) => void,
): () => void {
  disconnectSocket();
  const socket = io(API_URL, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
    auth: (cb) => {
      void getStoredToken('access').then((token) => cb({ token }));
    },
  });
  socket.on('connect', () => onConnection(true));
  socket.on('disconnect', () => onConnection(false));
  socket.on('connect_error', () => onConnection(false));
  for (const evt of [
    'batch:offer',
    'batch:updated',
    'stop:updated',
    'order:updated',
    'wallet:updated',
    'notification:new',
    'account:updated',
  ]) {
    socket.on(evt, (payload: unknown) => onEvent(evt, payload));
  }
  activeSocket = socket;

  return () => {
    socket.removeAllListeners();
    socket.disconnect();
    if (activeSocket === socket) activeSocket = null;
  };
}

export function projectStopsToMap(batch: ApiRiderBatch | null): MapStop[] {
  if (!batch || !batch.stops.length) return [];
  const lats = batch.stops.map((s) => s.order.lat);
  const lngs = batch.stops.map((s) => s.order.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const latSpan = Math.max(0.004, maxLat - minLat);
  const lngSpan = Math.max(0.004, maxLng - minLng);

  let foundNext = false;
  return batch.stops.map((s, idx) => {
    let uiStatus: MapStop['status'] = 'pending';
    let timeLabel = 'Pending';
    if (s.status === 'DELIVERED') {
      uiStatus = 'delivered';
      timeLabel = s.completedAt
        ? new Date(s.completedAt).toLocaleTimeString('en-PK', {
            hour: 'numeric',
            minute: '2-digit',
          })
        : 'Delivered';
    } else if (s.status === 'FAILED' || s.status === 'RETURNED') {
      uiStatus = 'failed';
      timeLabel = 'Returned';
    } else if (!foundNext) {
      foundNext = true;
      uiStatus = 'next';
      timeLabel = 'Next stop';
    }

    const normX =
      batch.stops.length === 1
        ? 0.5
        : (s.order.lng - minLng) / lngSpan || idx / Math.max(1, batch.stops.length - 1);
    const normY =
      batch.stops.length === 1
        ? 0.5
        : (s.order.lat - minLat) / latSpan || idx / Math.max(1, batch.stops.length - 1);

    const x = Math.round(68 + normX * 260);
    const y = Math.round(212 - normY * 156);

    return {
      id: s.id,
      index: s.sequence,
      orderNo: s.order.publicCode,
      customerName: s.order.customerName,
      phone: s.order.customerPhone,
      address: s.order.address,
      zone: batch.zone.name,
      codMinor: s.order.paymentType === 'COD' ? s.order.amountPaisa : 0,
      paymentType: s.order.paymentType,
      lat: s.order.lat,
      lng: s.order.lng,
      status: uiStatus,
      timeLabel,
      x,
      y,
    };
  });
}
