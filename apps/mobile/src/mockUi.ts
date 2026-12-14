// Local UI display mock data shaped after docs/Abdullah.md.
// Amounts are stored in minor units (paisas) so @s2c/shared `money()` formats
// every figure consistently (e.g. 4825000 -> "PKR 48,250").

export type StopStatus = 'delivered' | 'next' | 'pending' | 'failed';

export type MockStop = {
  index: number;
  orderNo: string;
  customerName: string;
  phone: string;
  address: string;
  zone: string;
  codMinor: number;
  status: StopStatus;
  timeLabel: string;
  x: number;
  y: number;
  deliveryCodeHint: string;
};

export type MockBatch = {
  id: string;
  company: string;
  zone: string;
  riderName: string;
  totalOrders: number;
  deliveredCount: number;
  distanceKm: number;
  riderEarningMinor: number;
  stops: MockStop[];
};

export type MockWeeklyInvoice = {
  id: string;
  weekRange: string;
  ordersCount: number;
  deliveredCount: number;
  returnedCount: number;
  combinedChargesMinor: number;
  status: 'Due' | 'Paid';
};

export type MockRiderWallet = {
  depositTotalMinor: number;
  depositInUseMinor: number;
  depositFreeMinor: number;
  todayEarnedMinor: number;
  payoutTimingLabel: string;
  breakdown: {
    id: string;
    label: string;
    amountMinor: number;
    icon: 'distance' | 'bonus' | 'return';
  }[];
  cashToTransferMinor: number;
  transactions: {
    id: string;
    title: string;
    subtitle: string;
    amountMinor: number;
    status: string;
  }[];
};

export type MockBatchOffer = {
  id: string;
  company: string;
  zone: string;
  ordersCount: number;
  totalValueMinor: number;
  distanceKm: number;
  earningMinor: number;
  secondsRemaining: number;
};

export const LAHORE_ZONES = [
  'Gulberg',
  'DHA',
  'Johar Town',
  'Model Town',
] as const;

export const MOCK_SELLER_DASHBOARD = {
  codToReceiveMinor: 4825000, // PKR 48,250
  payoutTiming: 'Payout in 2 days',
  ordersCount: 24,
  deliveredCount: 18,
  returnsCount: 2,
  activeBatch: {
    id: 'Batch 1042',
    riderName: 'Rider Ahmed',
    deliveredCount: 3,
    totalCount: 5,
  },
  recentOrders: [
    {
      id: '#10234',
      customerName: 'Fatima K.',
      address: 'DHA Phase 5 Street 12, Lahore',
      distanceLabel: '2.3km',
      timeLabel: 'Today, 10:22am',
      codMinor: 200000,
      status: 'Completed',
    },
    {
      id: '#10233',
      customerName: 'Ayesha Khan',
      address: '123 Gulberg III, Lahore',
      distanceLabel: '1.1km',
      timeLabel: 'Today, 09:55am',
      codMinor: 250000,
      status: 'Out for delivery',
    },
    {
      id: '#10232',
      customerName: 'Bilal Tariq',
      address: '44 Block H, Model Town, Lahore',
      distanceLabel: '4.0km',
      timeLabel: 'Today, 09:12am',
      codMinor: 180000,
      status: 'Pending',
    },
  ],
};

export const MOCK_RIDER_BATCH: MockBatch = {
  id: 'Batch 1042',
  company: 'Zainab Store',
  zone: 'DHA • Lahore',
  riderName: 'Ahmed R.',
  totalOrders: 5,
  deliveredCount: 2,
  distanceKm: 8.4,
  riderEarningMinor: 62000, // PKR 620
  stops: [
    {
      index: 1,
      orderNo: 'S2C-88408',
      customerName: 'Sana Tariq',
      phone: '0301 4455101',
      address: '14 Block B, Gulberg III, Lahore',
      zone: 'Gulberg',
      codMinor: 200000,
      status: 'delivered',
      timeLabel: 'Just now',
      x: 78,
      y: 224,
      deliveryCodeHint: '4821',
    },
    {
      index: 2,
      orderNo: 'S2C-88409',
      customerName: 'Usman Farooq',
      phone: '0302 4455102',
      address: '29 Main Blvd, Model Town, Lahore',
      zone: 'Model Town',
      codMinor: 200000,
      status: 'delivered',
      timeLabel: '12 min ago',
      x: 132,
      y: 178,
      deliveryCodeHint: '7319',
    },
    {
      index: 3,
      orderNo: 'S2C-88410',
      customerName: 'Fatima K.',
      phone: '0300 4455103',
      address: 'DHA Phase 5 Street 12',
      zone: 'DHA',
      codMinor: 200000,
      status: 'next',
      timeLabel: 'Next stop',
      x: 196,
      y: 138,
      deliveryCodeHint: '5194',
    },
    {
      index: 4,
      orderNo: 'S2C-88411',
      customerName: 'Hamza Nadeem',
      phone: '0321 4455104',
      address: '82 Sector Y, DHA Phase 3, Lahore',
      zone: 'DHA',
      codMinor: 200000,
      status: 'pending',
      timeLabel: 'Pending',
      x: 258,
      y: 100,
      deliveryCodeHint: '2048',
    },
    {
      index: 5,
      orderNo: 'S2C-88412',
      customerName: 'Hina Siddiqui',
      phone: '0333 4455105',
      address: '19 Block G, Johar Town, Lahore',
      zone: 'Johar Town',
      codMinor: 200000,
      status: 'pending',
      timeLabel: 'Pending',
      x: 312,
      y: 52,
      deliveryCodeHint: '6630',
    },
  ],
};

export const MOCK_RIDER_WALLET: MockRiderWallet = {
  depositTotalMinor: 1000000, // PKR 10,000
  depositInUseMinor: 800000, // PKR 8,000
  depositFreeMinor: 200000, // PKR 2,000
  todayEarnedMinor: 62000, // PKR 620
  payoutTimingLabel: 'Paid tonight',
  breakdown: [
    {
      id: 'distance',
      label: 'Distance 40 km',
      amountMinor: 40000,
      icon: 'distance',
    },
    {
      id: 'bonus',
      label: 'Delivery bonus',
      amountMinor: 15000,
      icon: 'bonus',
    },
    {
      id: 'return',
      label: 'Return trip',
      amountMinor: 7000,
      icon: 'return',
    },
  ],
  cashToTransferMinor: 800000, // PKR 8,000
  transactions: [
    {
      id: 'TX-4091',
      title: 'Batch 1042 COD collection',
      subtitle: 'Today • 4 delivered stops',
      amountMinor: 800000,
      status: 'Pending',
    },
    {
      id: 'TX-4088',
      title: 'Daily rider payout',
      subtitle: 'Yesterday • Paid via JazzCash',
      amountMinor: 74000,
      status: 'Paid',
    },
    {
      id: 'TX-4082',
      title: 'Security deposit top-up',
      subtitle: 'Mon • Deposit verified',
      amountMinor: 1000000,
      status: 'Verified',
    },
  ],
};

export const MOCK_SELLER_WEEKLY_INVOICE: MockWeeklyInvoice = {
  id: 'INV-2026-W50',
  weekRange: 'Mon 7 Dec – Sun 13 Dec',
  ordersCount: 24,
  deliveredCount: 18,
  returnedCount: 2,
  combinedChargesMinor: 540000, // PKR 5,400 (delivery + system fees combined)
  status: 'Due',
};

export const MOCK_BATCH_OFFER: MockBatchOffer = {
  id: 'Batch 1043',
  company: 'Zainab Store',
  zone: 'Gulberg → DHA',
  ordersCount: 5,
  totalValueMinor: 950000, // PKR 9,500
  distanceKm: 8.6,
  earningMinor: 64000, // PKR 640
  secondsRemaining: 25,
};

export const MOCK_FAILED_ATTEMPT_CALLS = [
  { id: 'c1', time: '10:34 AM', duration: 'No answer (28s)', channel: 'Phone' },
  { id: 'c2', time: '10:37 AM', duration: 'No answer (31s)', channel: 'Phone' },
  {
    id: 'c3',
    time: '10:40 AM',
    duration: 'WhatsApp rescue sent',
    channel: 'WhatsApp',
  },
];

export const MOCK_RIDER_DOCUMENTS = [
  { id: 'cnic', label: 'CNIC', detail: '35202-•••••••-1', status: 'Verified' },
  {
    id: 'licence',
    label: 'Licence',
    detail: 'Lahore LTV / Motorcycle',
    status: 'Verified',
  },
  {
    id: 'vehicle',
    label: 'Vehicle',
    detail: 'Honda CD 70 • LED-4821',
    status: 'Pending',
  },
];

export const MOCK_LABEL_DEFAULT = {
  orderNo: 'S2C-88412',
  customerName: 'Ayesha Khan',
  address: 'Gulberg III Lahore',
  amountPkr: '2000',
};
