import { create } from 'zustand';
import { services, Snapshot, Fields, errorText } from '@s2c/shared';
const env = import.meta.env;
export const state = create(() => ({
  data: undefined as Snapshot | undefined,
  error: '',
  busy: false,
  offline: false,
}));
export const patch = state.setState;
export const api = services({
  mock: env.DEV && env.VITE_USE_MOCK_API !== 'false',
  url: env.VITE_API_URL,
  socket: env.VITE_SOCKET_URL,
  expired: () =>
    patch({ data: undefined, error: 'Session expired. Sign in again.' }),
  storage: {
    read: async () => localStorage.getItem('admin'),
    write: async (s) => localStorage.setItem('admin', s),
  },
});
export async function load() {
  const data = await api.call('account/state', undefined);
  if (data.me.role !== 'Admin') throw Error('Administrator access required.');
  patch({ data, offline: false });
}
export async function act(fn: () => Promise<void>) {
  if (state.getState().busy) return;
  patch({ busy: true, error: '' });
  try {
    await fn();
    return true;
  } catch (e) {
    patch({ error: errorText(e) });
    return false;
  } finally {
    patch({ busy: false });
  }
}
export function update(d: Fields) {
  return act(async () => {
    await api.call(
      d.action === 'Settle' ? 'settlement/update' : 'admin/update',
      d,
    );
    await load();
  });
}
