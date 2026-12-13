export type Role = 'Seller' | 'Rider' | 'Admin';
export type Fields = Record<string, string>;
export const stages = [
  'Pending payment',
  'Scheduled',
  'Searching for rider',
  'No rider available',
  'Rider assigned',
  'Travelling to pickup',
  'Arrived at pickup',
  'Parcel collected',
  'Out for delivery',
  'Arrived at destination',
  'Delivered',
  'Failed delivery',
  'Returning to seller',
  'Returned',
  'Cancelled',
] as const;
export type Stage = (typeof stages)[number];
export const scenarios = [
  'Success',
  'Rejection',
  'Timeout',
  'No rider',
  'Concurrent acceptance',
  'Revoked',
  'Payment failure',
  'Network failure',
  'Expired quote',
  'Expired OTP',
  'Settlement failure',
  'Upload failure',
];
export const defaults = {
  'Initial km': 2,
  'Second km': 5,
  'Third km': 8,
  'Batch size': 3,
  'Response seconds': 20,
  'Maximum seconds': 120,
  'Freshness seconds': 90,
  'COD limit PKR': 50000,
  'Manual reassignment': 1,
  'Dispatch delay seconds': 15,
  'Maximum kg': 10,
  'Workload weight': 1,
};
export const prices = {
  'Base PKR': 80,
  'Per km PKR': 25,
  'Instant PKR': 50,
  'Same-day PKR': 0,
  'Minimum PKR': 120,
  'Rider percent': 70,
  'Cancellation PKR': 0,
  'Return PKR': 0,
};
export type Point = { latitude: number; longitude: number };
export type Quote = {
  id: string;
  km: number;
  minutes: number;
  fee: number;
  expires: number;
  earnings: number;
};
export type Job = {
  id: string;
  owner: string;
  business: string;
  fields: Fields;
  status: Stage;
  cod: number;
  cash: string;
  quote: Quote;
  created: number;
  history: { status: Stage; at: number }[];
  rider?: string;
  token: string;
  batch?: string[];
  tried?: string[];
  radius?: number;
  expires?: number;
  start: number;
  location?: Point;
  updated?: number;
  paid: boolean;
  deposit?: string;
  payout?: string;
};
export type Account = {
  id: string;
  role: Role;
  name: string;
  business: string;
  status: string;
  phone: string;
  online: boolean;
  pickups?: { label: string; address: string; pin: string }[];
  profile: Fields;
};
export type Notice = {
  id: string;
  message: string;
  job?: string;
  read: boolean;
};
export type Issue = {
  id: string;
  owner: string;
  fields: Fields;
  status: string;
};
export type Snapshot = {
  me: Account;
  jobs: Job[];
  users: Account[];
  notices: Notice[];
  issues: Issue[];
  audit: string[];
  settings: typeof defaults;
  pricing: typeof prices;
  scenario: string;
  offer?: {
    id: string;
    expires: number;
    km: number;
    minutes: number;
    earnings: number;
    cod: number;
    service: string;
    category: string;
    weight: string;
    from: string;
    to: string;
    pickupKm: number;
  };
};
export type PublicTrack = Pick<
  Job,
  'business' | 'status' | 'history' | 'cod' | 'updated' | 'location'
> & { eta?: number; rider?: string; pickup?: Point; destination?: Point };
export type Operations = {
  'auth/login': [Fields, { token?: string }];
  'auth/logout': [void, void];
  'auth/otp': [Fields, void];
  'auth/register': [Fields, void];
  'auth/reset': [Fields, void];
  'auth/delete': [void, void];
  'account/state': [void, Snapshot];
  'account/pickup': [
    {
      action: 'Save' | 'Remove';
      label: string;
      address?: string;
      pin?: string;
    },
    void,
  ];
  'account/profile': [Fields, void];
  'rider/availability': [Fields, void];
  'rider/location': [Point, void];
  'rider/evidence': [Fields, void];
  'pricing/quote': [Fields, Quote];
  'delivery/book': [Fields, { id: string }];
  'delivery/update': [Fields, void];
  'assignment/respond': [Fields, void];
  'assignment/retry': [Fields, void];
  'tracking/view': [Fields, PublicTrack];
  'payment/method': [Fields, void];
  'cod/deposit': [Fields, void];
  'settlement/update': [Fields, void];
  'notification/read': [Fields, void];
  'notification/device': [Fields, void];
  'support/report': [Fields, void];
  'admin/update': [Fields, void];
  'demo/scenario': [Fields, void];
  'demo/reset': [void, void];
};
export type Route = keyof Operations;
export type Call = <K extends Route>(
  route: K,
  data: Operations[K][0],
  signal?: AbortSignal,
  key?: string,
) => Promise<Operations[K][1]>;
export const money = (minor: number) =>
  'PKR ' +
  (minor / 100).toLocaleString('en-PK', {
    minimumFractionDigits: minor % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  });
export const date = (at: number) =>
  new Date(at).toLocaleString('en-GB', {
    timeZone: 'Asia/Karachi',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
export const phone = (s: string) =>
  /^(\+92|0)3\d{9}$/.test(s.replace(/[ -]/g, ''));
export const active = (j: Job) =>
  (stages.indexOf(j.status) >= 4 && stages.indexOf(j.status) <= 9) ||
  j.status === 'Returning to seller';
export const remaining = (end: number, now = Date.now()) =>
  Math.max(0, Math.ceil((end - now) / 1000));
export const point = (s?: string): Point | undefined => {
  if (!s || !/^[-+]?\d+(\.\d+)?\s*,\s*[-+]?\d+(\.\d+)?$/.test(s.trim())) return;
  const [latitude, longitude] = s.split(',').map(Number);
  if (
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  )
    return { latitude, longitude };
};
export const errorText = (e: unknown) =>
  e instanceof Error ? e.message : 'Please try again.';
