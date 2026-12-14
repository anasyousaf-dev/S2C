import { create } from 'zustand';
import { Platform } from 'react-native';
import * as Secure from 'expo-secure-store';
import Storage from '@react-native-async-storage/async-storage';
import { Fields, Snapshot, services, errorText, Quote, defaults, prices } from '@s2c/shared';
import { MOCK_RIDER_BATCH, type MockStop } from './mockUi';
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
  filter: 'All',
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
  stopIndex: 2,
  batchStops: MOCK_RIDER_BATCH.stops as MockStop[],
  hasActiveBatch: true,
  themeMode: 'Light' as 'Light' | 'Dark',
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
export function openStop(stopIndex: number) {
  patch({ stopIndex, f: {}, error: '', message: '' });
  go('Stop detail');
}
export function updateStopStatus(
  stopIndex: number,
  status: MockStop['status'],
  timeLabel: string,
) {
  const stops = get().batchStops.map((s, idx) =>
    idx === stopIndex ? { ...s, status, timeLabel } : s,
  );
  // Promote next pending stop to 'next' if none is 'next'
  if (!stops.some((s) => s.status === 'next')) {
    const nextIdx = stops.findIndex((s) => s.status === 'pending');
    if (nextIdx >= 0) {
      stops[nextIdx] = {
        ...stops[nextIdx],
        status: 'next',
        timeLabel: 'Next stop',
      };
    }
  }
  patch({ batchStops: stops });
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
export function startBooking() {
  const me = get().data?.me;
  patch({
    f: {
      'Pickup address': me?.profile['Pickup address'] || 'Gulberg III, Lahore',
      'Pickup pin': me?.profile['Pickup pin'] || '31.5101,74.344',
      'Contact person': me?.name || 'Zainab Store',
      'Contact number': me?.phone || '03001234567',
      Category: 'Clothing',
      Payment: 'COD',
      Service: 'Instant',
      'Payment method': 'Weekly invoice',
      'Destination pin': '31.487,74.323',
    },
    step: 0,
    quote: undefined,
  });
  go('New Delivery');
}

export function setThemeMode(next: 'Light' | 'Dark') {
  const currentData = get().data;
  patch({
    themeMode: next,
    ...(currentData
      ? {
          data: {
            ...currentData,
            me: {
              ...currentData.me,
              profile: { ...currentData.me.profile, Theme: next },
            },
          },
        }
      : {}),
  });
}

export function toggleTheme() {
  setThemeMode(get().themeMode === 'Dark' ? 'Light' : 'Dark');
}

function buildPreviewSnapshot(role: 'Seller' | 'Rider'): Snapshot {
  const now = Date.now();
  return {
    me: {
      id: role === 'Seller' ? 'preview-seller' : 'preview-rider',
      role,
      name: role === 'Seller' ? 'Zainab Tariq' : 'Ahmed Raza',
      business: role === 'Seller' ? 'Zainab Store' : '',
      status: 'Approved',
      phone: role === 'Seller' ? '0300 4123456' : '0321 7654321',
      online: role === 'Rider',
      profile: {
        Theme: get().themeMode,
        'Pickup address': '123 Gulberg III, Lahore',
        'Pickup pin': '31.5101,74.344',
        Motorcycle: 'Honda CD 70',
        'Vehicle registration': 'LED-4821',
        Rating: '4.9',
      },
    },
    jobs: [
      {
        id: '#10234',
        owner: 'preview-seller',
        business: 'Zainab Store',
        fields: {
          'Customer name': 'Fatima K.',
          'Customer phone': '0300 4455103',
          'Pickup address': '123 Gulberg III, Lahore',
          'Pickup pin': '31.5101,74.344',
          'Delivery address': 'DHA Phase 5 Street 12, Lahore',
          'Destination pin': '31.469,74.409',
          'Contact person': 'Zainab Tariq',
          'Contact number': '0300 4123456',
          Service: 'Same-day',
          Description: 'Summer Lawn Suit',
          Weight: '1.2',
          Payment: 'COD',
          'Payment method': 'Weekly invoice',
        },
        status: 'Delivered',
        cod: 200000,
        cash: 'Settled',
        quote: {
          id: 'Q-10234',
          km: 2.3,
          minutes: 24,
          fee: 22500,
          expires: 0,
          earnings: 15000,
        },
        created: now - 3600000,
        start: now - 3600000,
        history: [
          { status: 'Searching for rider', at: now - 3500000 },
          { status: 'Rider assigned', at: now - 3200000 },
          { status: 'Parcel collected', at: now - 2400000 },
          { status: 'Delivered', at: now - 900000 },
        ],
        rider: 'preview-rider',
        token: 'lahore-demo',
        paid: true,
        updated: now - 900000,
        payout: 'Paid',
      },
      {
        id: '#10233',
        owner: 'preview-seller',
        business: 'Zainab Store',
        fields: {
          'Customer name': 'Ayesha Khan',
          'Customer phone': '0300 1234567',
          'Pickup address': '123 Gulberg III, Lahore',
          'Pickup pin': '31.5101,74.344',
          'Delivery address': '44 Block H, Model Town, Lahore',
          'Destination pin': '31.487,74.323',
          'Contact person': 'Zainab Tariq',
          'Contact number': '0300 4123456',
          Service: 'Instant',
          Description: 'Accessories Box',
          Weight: '0.8',
          Payment: 'COD',
          'Payment method': 'Weekly invoice',
        },
        status: 'Out for delivery',
        cod: 250000,
        cash: 'Pending',
        quote: {
          id: 'Q-10233',
          km: 1.1,
          minutes: 18,
          fee: 20000,
          expires: 0,
          earnings: 14000,
        },
        created: now - 5400000,
        start: now - 5400000,
        history: [
          { status: 'Searching for rider', at: now - 5200000 },
          { status: 'Rider assigned', at: now - 4800000 },
          { status: 'Parcel collected', at: now - 3000000 },
          { status: 'Out for delivery', at: now - 1200000 },
        ],
        rider: 'preview-rider',
        token: 'lahore-demo',
        paid: true,
        updated: now,
        payout: 'Pending',
      },
      {
        id: '#10232',
        owner: 'preview-seller',
        business: 'Zainab Store',
        fields: {
          'Customer name': 'Bilal Tariq',
          'Customer phone': '0321 9876543',
          'Pickup address': '123 Gulberg III, Lahore',
          'Pickup pin': '31.5101,74.344',
          'Delivery address': '19 Block G, Johar Town, Lahore',
          'Destination pin': '31.467,74.272',
          'Contact person': 'Zainab Tariq',
          'Contact number': '0300 4123456',
          Service: 'Same-day',
          Description: 'Handcrafted Leather Bag',
          Weight: '1.5',
          Payment: 'COD',
          'Payment method': 'Weekly invoice',
        },
        status: 'Scheduled',
        cod: 180000,
        cash: 'Pending',
        quote: {
          id: 'Q-10232',
          km: 4.0,
          minutes: 35,
          fee: 24000,
          expires: 0,
          earnings: 16000,
        },
        created: now - 7200000,
        start: now + 3600000,
        history: [{ status: 'Scheduled', at: now - 7200000 }],
        token: 'lahore-demo',
        paid: true,
        updated: now,
        payout: 'Pending',
      },
    ],
    users: [
      {
        id: 'preview-rider',
        role: 'Rider',
        name: 'Ahmed Raza',
        business: '',
        status: 'Approved',
        phone: '0321 7654321',
        online: true,
        profile: { Rating: '4.9' },
      },
    ],
    notices: [
      {
        id: '1',
        message: 'Batch 1042 assigned to Rider Ahmed',
        read: false,
      },
      {
        id: '2',
        message: 'Order #10234 delivered with OTP proof',
        job: '#10234',
        read: false,
      },
    ],
    issues: [],
    audit: [],
    settings: { ...defaults },
    pricing: { ...prices },
    scenario: 'Success',
  };
}

export function openPreviewScreen(
  role: 'Auth' | 'Seller' | 'Rider',
  targetPage: string,
  extra?: Partial<ReturnType<typeof get>>,
) {
  if (role === 'Auth') {
    patch({
      data: undefined,
      page: targetPage,
      history: targetPage === 'Welcome' ? [] : ['Welcome'],
      f: targetPage === 'Verify phone' ? { Phone: '0300 1234567', Role: 'Seller' } : { Role: 'Seller' },
      error: '',
      message: '',
      ...extra,
    });
    return;
  }
  const snapshot = buildPreviewSnapshot(role);
  const firstJobId = snapshot.jobs[0]?.id || '#10234';
  patch({
    data: snapshot,
    page: targetPage,
    id: targetPage === 'Delivery' ? firstJobId : get().id,
    history: ['Home', 'Deliveries', 'Earnings', 'Payments', 'Profile'].includes(
      targetPage,
    )
      ? []
      : ['Home'],
    f:
      targetPage === 'New Delivery'
        ? {
            'Customer name': 'Ayesha Khan',
            'Customer phone': '0300 1234567',
            'Delivery address': '123 Gulberg III, Lahore',
            'COD amount': '2000',
            Payment: 'COD',
          }
        : {},
    error: '',
    message: '',
    ...extra,
  });
}
