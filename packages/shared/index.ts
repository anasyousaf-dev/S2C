import axios from 'axios';
import { io } from 'socket.io-client';
import { Call, Route, Operations, Point, Stage } from './contracts';
import { createMock, Persistence } from './mock';
export * from './contracts';
export { demo } from './mock';
export const paths = {
  authService: 'auth',
  sellerService: 'account',
  riderService: 'rider',
  deliveryService: 'delivery',
  assignmentService: 'assignment',
  trackingService: 'tracking',
  pricingService: 'pricing',
  paymentService: 'payment',
  codService: 'cod',
  settlementService: 'settlement',
  notificationService: 'notification',
  supportService: 'support',
  adminService: 'admin',
};
export type Events = {
  'delivery.request': { id: string; expires: number };
  'request.expired': { id: string };
  'request.withdrawn': { id: string };
  'assignment.confirmed': { id: string };
  'assignment.failed': { id: string };
  'assignment.reassigned': { id: string };
  'rider.location': Point;
  'delivery.status': { id: string; status: Stage };
  'rider.availability': { online: boolean };
  'notification.received': { id: string };
  'financial.updated': { id: string };
};
export function services(config: {
  mock: boolean;
  url?: string;
  socket?: string;
  storage?: Persistence;
  token?: () => Promise<string | null>;
  expired?: () => void;
}) {
  const http = axios.create({
    baseURL: config.url,
    timeout: 12000,
    withCredentials: true,
    withXSRFToken: true,
  });
  http.interceptors.request.use(async (req) => {
    const token = await config.token?.();
    if (token) req.headers.Authorization = 'Bearer ' + token;
    return req;
  });
  const real: Call = async <K extends Route>(
    route: K,
    data: Operations[K][0],
    signal?: AbortSignal,
    key?: string,
  ) => {
    if (!config.url || route.startsWith('demo/'))
      throw Error('Service not configured.');
    try {
      return (
        await http.post<Operations[K][1]>('/' + route, data || {}, {
          signal,
          headers: key ? { 'Idempotency-Key': key } : undefined,
        })
      ).data;
    } catch (e) {
      const status = axios.isAxiosError(e) ? e.response?.status : 0;
      if (status === 401 && route !== 'auth/login') config.expired?.();
      throw Error(
        status === 401
          ? 'Sign in again. Check your credentials.'
          : status === 409
            ? 'Record changed. Refresh before continuing.'
            : status === 410
              ? 'This request has expired.'
              : status === 422
                ? 'Check the information and retry.'
                : 'Service unavailable. Refresh to check the latest status.',
      );
    }
  };
  const adapter = config.mock ? createMock(config.storage) : real;
  const pending = new Set<string>();
  const call: Call = async (route, data, signal, key) => {
    const write = !['account/state', 'tracking/view'].includes(route);
    if (write && pending.has(route)) throw Error('Already processing.');
    if (write) pending.add(route);
    try {
      if (config.mock)
        await new Promise((r) =>
          setTimeout(r, route === 'assignment/respond' ? 500 : 110),
        );
      return await adapter(
        route,
        data,
        signal,
        key ||
          (write
            ? route +
              '-' +
              Date.now() +
              '-' +
              Math.random().toString(36).slice(2)
            : undefined),
      );
    } finally {
      pending.delete(route);
    }
  };
  let close = () => {};
  function subscribe(
    refresh: () => void,
    connection: (online: boolean) => void,
  ) {
    close();
    if (!config.socket || config.mock) return () => {};
    const socket = io(config.socket, {
      withCredentials: true,
      auth: async (done) => done({ token: await config.token?.() }),
    });
    socket
      .on('connect', () => {
        connection(true);
        refresh();
      })
      .on('disconnect', () => connection(false))
      .on('connect_error', () => connection(false));
    socket.onAny((event: keyof Events, data: Events[keyof Events]) => {
      if (event && data) refresh();
    });
    close = () => {
      socket.offAny();
      socket.removeAllListeners();
      socket.disconnect();
    };
    return close;
  }
  return { call, subscribe, mock: config.mock };
}
