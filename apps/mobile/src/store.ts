import { create } from 'zustand';
import { Platform } from 'react-native';
import * as Secure from 'expo-secure-store';
import Storage from '@react-native-async-storage/async-storage';
import { Fields, Snapshot, services, errorText, Quote } from '@s2c/shared';
export const mock = __DEV__ && process.env.EXPO_PUBLIC_USE_MOCK_API !== 'false';
const native = Platform.OS !== 'web';
const key = 's2c.session';
export const token = () =>
  native ? Secure.getItemAsync(key) : Promise.resolve(null);
export const saveToken = async (t?: string) => {
  if (native) {
    if (t) await Secure.setItemAsync(key, t);
    else await Secure.deleteItemAsync(key);
  }
};
export const api = services({
  mock,
  url: process.env.EXPO_PUBLIC_API_URL,
  socket: process.env.EXPO_PUBLIC_SOCKET_URL,
  storage: {
    read: () => Storage.getItem('s2c.preferences'),
    write: (s) => Storage.setItem('s2c.preferences', s),
  },
  token,
  expired: () => {
    void saveToken();
    reset('Session expired. Sign in again.');
  },
});
const initial = {
  page: 'Welcome',
  draft: undefined as
    { fields: Fields; step: number; owner: string } | undefined,
  editingDraft: false,
  filter: 'All',
  deliveryOrder: 'Newest',
  query: '',
  history: [] as string[],
  f: {} as Fields,
  data: undefined as Snapshot | undefined,
  quote: undefined as Quote | undefined,
  id: '',
  error: '',
  message: '',
  busy: false,
  offline: false,
  step: 0,
};
export const useApp = create(() => initial);
export const patch = useApp.setState,
  get = useApp.getState;
export function reset(message = '') {
  generation++;
  patch({ ...initial, message });
}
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
  const { history, page, step } = get();
  if (step > 0 && ['Register', 'New Delivery'].includes(page)) {
    patch({ step: step - 1, error: '' });
    return true;
  }
  if (!history.length) {
    if (get().data && page !== 'Home') {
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
let generation = 0;
export async function refresh(signal?: AbortSignal) {
  const current = ++generation;
  const data = await api.call('account/state', undefined, signal);
  if (!['Seller', 'Rider'].includes(data.me.role)) {
    await saveToken();
    reset();
    throw Error('Choose a seller or rider account.');
  }
  if (current === generation && !signal?.aborted)
    patch({ data, offline: false });
}
export async function run(fn: () => Promise<void>, message = '') {
  if (get().busy) return;
  const previous = get().data;
  patch({ busy: true, error: '', message: '' });
  try {
    await fn();
    if (previous && get().data === previous) await refresh();
    patch({ message });
  } catch (e) {
    patch({ error: errorText(e) });
    if (get().data) await refresh().catch(() => patch({ offline: true }));
  } finally {
    patch({ busy: false });
  }
}
export const required = (f: Fields, labels: string[]) => {
  const k = labels.find((k) => !f[k]?.trim());
  if (k) throw Error('Enter ' + k.toLowerCase() + '.');
};
export function saveDraft() {
  const { data, f, step, busy } = get();
  if (busy || data?.me.role !== 'Seller') return;
  patch({
    draft: { fields: { ...f }, step: Math.min(step, 3), owner: data.me.id },
    f: {},
    step: 0,
    quote: undefined,
    editingDraft: false,
  });
  go('Home', true);
}
export function resumeDraft() {
  const { draft, data, busy } = get();
  if (busy || !draft || draft.owner !== data?.me.id) return;
  patch({
    editingDraft: true,
    f: { ...draft.fields },
    step: draft.step,
    quote: undefined,
  });
  go('New Delivery');
}
export function startBooking() {
  patch({ editingDraft: false });
  const me = get().data!.me;
  patch({
    f: {
      'Pickup address': me.profile['Pickup address'] || '',
      'Pickup pin': me.profile['Pickup pin'] || '',
      'Contact person': me.name,
      'Contact number': me.phone,
      Category: 'Clothing',
      Payment: 'COD',
      Service: 'Instant',
      'Payment method': mock ? 'Demo balance' : 'Per delivery',
      ...(mock ? { 'Destination pin': '31.487,74.323' } : {}),
    },
    step: 0,
    quote: undefined,
  });
  go('New Delivery');
}
