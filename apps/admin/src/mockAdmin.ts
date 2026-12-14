import { money } from '@s2c/shared';

export type AdminStop = {
  index: number;
  orderNo: string;
  customer: string;
  address: string;
  codMinor: number;
  status: 'Delivered' | 'Active' | 'Pending' | 'Delayed';
};

export type AdminBatch = {
  id: string;
  company: string;
  rider: string;
  zone: 'Gulberg' | 'DHA' | 'Johar Town' | 'Model Town';
  stopsCount: number;
  status: 'Active' | 'Completed' | 'Delayed';
  stops: AdminStop[];
};

export type AdminRider = {
  id: string;
  name: string;
  zone: string;
  depositMinor: number;
  inUseMinor: number;
  status: 'Approved' | 'Under review' | 'Suspended';
  deliveriesToday: number;
};

export type AdminCompany = {
  id: string;
  name: string;
  zone: string;
  orders: number;
  returnsPct: string;
  pendingPayoutMinor: number;
  invoiceStatus: 'Paid' | 'Due';
};

export type AdminDispute = {
  id: string;
  orderNo: string;
  company: string;
  rider: string;
  reason: string;
  amountMinor: number;
  status: 'Open' | 'Approved' | 'Rejected';
  proofs: string[];
};

export const ADMIN_OVERVIEW_STATS = [
  {
    id: 'batches',
    label: 'Active batches',
    value: '37',
    trend: '↑ 3 from yesterday',
    to: '/batches',
  },
  {
    id: 'deliveries',
    label: 'Deliveries today',
    value: '412',
    trend: '↑ 28 from yesterday',
    to: '/batches',
  },
  {
    id: 'cod',
    label: 'COD collected',
    value: 'PKR 8.4 lac',
    trend: '↑ PKR 0.6 lac',
    to: '/payments',
  },
  {
    id: 'returns',
    label: 'Returns',
    value: '3.1%',
    trend: '↓ 0.4% vs last week',
    to: '/disputes',
  },
] as const;

export const ADMIN_BATCHES: AdminBatch[] = [
  {
    id: 'B-10234',
    company: 'FoodCo',
    rider: 'Rider: Ali K.',
    zone: 'Gulberg',
    stopsCount: 12,
    status: 'Active',
    stops: [
      {
        index: 1,
        orderNo: 'S2C-88401',
        customer: 'Sana Tariq',
        address: '14 Block B, Gulberg III',
        codMinor: 240000,
        status: 'Delivered',
      },
      {
        index: 2,
        orderNo: 'S2C-88402',
        customer: 'Usman Farooq',
        address: 'Main Market, Gulberg II',
        codMinor: 195000,
        status: 'Delivered',
      },
      {
        index: 3,
        orderNo: 'S2C-88403',
        customer: 'Fatima K.',
        address: 'Liberty Chowk, Gulberg III',
        codMinor: 200000,
        status: 'Active',
      },
      {
        index: 4,
        orderNo: 'S2C-88404',
        customer: 'Hamza Nadeem',
        address: 'MM Alam Road, Gulberg',
        codMinor: 310000,
        status: 'Pending',
      },
      {
        index: 5,
        orderNo: 'S2C-88405',
        customer: 'Hina Siddiqui',
        address: 'Gaddafi Stadium Rd, Gulberg',
        codMinor: 175000,
        status: 'Pending',
      },
    ],
  },
  {
    id: 'B-10233',
    company: 'MartLine',
    rider: 'Rider: Sara M.',
    zone: 'DHA',
    stopsCount: 8,
    status: 'Active',
    stops: [
      {
        index: 1,
        orderNo: 'S2C-88391',
        customer: 'Ayesha Khan',
        address: 'Street 12, DHA Phase 5',
        codMinor: 280000,
        status: 'Delivered',
      },
      {
        index: 2,
        orderNo: 'S2C-88392',
        customer: 'Zain Raza',
        address: 'Sector Y, DHA Phase 3',
        codMinor: 210000,
        status: 'Active',
      },
      {
        index: 3,
        orderNo: 'S2C-88393',
        customer: 'Nadia Shah',
        address: 'Sector H, DHA Phase 1',
        codMinor: 190000,
        status: 'Pending',
      },
    ],
  },
  {
    id: 'B-10232',
    company: 'PharmaNow',
    rider: 'Rider: Usman R.',
    zone: 'Model Town',
    stopsCount: 5,
    status: 'Completed',
    stops: [
      {
        index: 1,
        orderNo: 'S2C-88371',
        customer: 'Bilal Tariq',
        address: '44 Block H, Model Town',
        codMinor: 150000,
        status: 'Delivered',
      },
      {
        index: 2,
        orderNo: 'S2C-88372',
        customer: 'Hira Shah',
        address: '18 Block C, Model Town',
        codMinor: 165000,
        status: 'Delivered',
      },
    ],
  },
  {
    id: 'B-10231',
    company: 'Grocery Hub',
    rider: 'Rider: Zain A.',
    zone: 'Johar Town',
    stopsCount: 10,
    status: 'Delayed',
    stops: [
      {
        index: 1,
        orderNo: 'S2C-88351',
        customer: 'Areeba Mir',
        address: '19 Block G, Johar Town',
        codMinor: 220000,
        status: 'Delivered',
      },
      {
        index: 2,
        orderNo: 'S2C-88352',
        customer: 'Omar Javed',
        address: 'Emporium Rd, Johar Town',
        codMinor: 340000,
        status: 'Delayed',
      },
    ],
  },
  {
    id: 'B-10230',
    company: 'Zainab Store',
    rider: 'Rider: Ahmed R.',
    zone: 'DHA',
    stopsCount: 5,
    status: 'Active',
    stops: [
      {
        index: 1,
        orderNo: 'S2C-88408',
        customer: 'Sana Tariq',
        address: 'Gulberg III, Lahore',
        codMinor: 200000,
        status: 'Delivered',
      },
      {
        index: 2,
        orderNo: 'S2C-88410',
        customer: 'Fatima K.',
        address: 'DHA Phase 5 Street 12',
        codMinor: 200000,
        status: 'Active',
      },
    ],
  },
];

export const ADMIN_RIDERS: AdminRider[] = [
  {
    id: 'R-101',
    name: 'Ahmed Raza',
    zone: 'DHA',
    depositMinor: 1000000,
    inUseMinor: 800000,
    status: 'Approved',
    deliveriesToday: 14,
  },
  {
    id: 'R-102',
    name: 'Ali Kamran',
    zone: 'Gulberg',
    depositMinor: 1500000,
    inUseMinor: 1120000,
    status: 'Approved',
    deliveriesToday: 18,
  },
  {
    id: 'R-103',
    name: 'Sara Mahmood',
    zone: 'DHA',
    depositMinor: 1000000,
    inUseMinor: 640000,
    status: 'Approved',
    deliveriesToday: 11,
  },
  {
    id: 'R-104',
    name: 'Usman Rasheed',
    zone: 'Model Town',
    depositMinor: 1000000,
    inUseMinor: 200000,
    status: 'Approved',
    deliveriesToday: 9,
  },
  {
    id: 'R-105',
    name: 'Zain Abbas',
    zone: 'Johar Town',
    depositMinor: 1000000,
    inUseMinor: 900000,
    status: 'Under review',
    deliveriesToday: 6,
  },
];

export const ADMIN_COMPANIES: AdminCompany[] = [
  {
    id: 'C-201',
    name: 'Zainab Store',
    zone: 'Gulberg',
    orders: 142,
    returnsPct: '2.8%',
    pendingPayoutMinor: 4825000,
    invoiceStatus: 'Due',
  },
  {
    id: 'C-202',
    name: 'FoodCo',
    zone: 'Gulberg',
    orders: 218,
    returnsPct: '1.9%',
    pendingPayoutMinor: 6410000,
    invoiceStatus: 'Paid',
  },
  {
    id: 'C-203',
    name: 'MartLine',
    zone: 'DHA',
    orders: 184,
    returnsPct: '3.4%',
    pendingPayoutMinor: 5290000,
    invoiceStatus: 'Paid',
  },
  {
    id: 'C-204',
    name: 'PharmaNow',
    zone: 'Model Town',
    orders: 96,
    returnsPct: '1.1%',
    pendingPayoutMinor: 2140000,
    invoiceStatus: 'Paid',
  },
  {
    id: 'C-205',
    name: 'Grocery Hub',
    zone: 'Johar Town',
    orders: 127,
    returnsPct: '4.5%',
    pendingPayoutMinor: 3890000,
    invoiceStatus: 'Due',
  },
];

export const ADMIN_RIDER_PAYOUTS = [
  {
    id: 'RP-901',
    rider: 'Ahmed Raza',
    summary: '40 km • 5 deliveries • 1 return',
    amountMinor: 62000,
    schedule: 'Tonight 10:00 PM',
    status: 'Pending',
  },
  {
    id: 'RP-902',
    rider: 'Ali Kamran',
    summary: '52 km • 12 deliveries',
    amountMinor: 88000,
    schedule: 'Tonight 10:00 PM',
    status: 'Pending',
  },
  {
    id: 'RP-903',
    rider: 'Usman Rasheed',
    summary: '28 km • 5 deliveries',
    amountMinor: 49000,
    schedule: 'Paid via JazzCash',
    status: 'Paid',
  },
];

export const ADMIN_COMPANY_PAYOUTS = [
  {
    id: 'CP-501',
    company: 'Zainab Store',
    window: 'Due in 2 days (COD 2–3 day cycle)',
    amountMinor: 4825000,
    status: 'Pending',
  },
  {
    id: 'CP-502',
    company: 'FoodCo',
    window: 'Settled via bank transfer',
    amountMinor: 6410000,
    status: 'Paid',
  },
  {
    id: 'CP-503',
    company: 'MartLine',
    window: 'Due tomorrow (COD 2–3 day cycle)',
    amountMinor: 5290000,
    status: 'Pending',
  },
];

export const ADMIN_WEEKLY_INVOICES = [
  {
    id: 'INV-2026-W50-01',
    company: 'Zainab Store',
    range: 'Mon 7 Dec – Sun 13 Dec',
    combinedChargeMinor: 540000,
    status: 'Due' as 'Paid' | 'Due',
  },
  {
    id: 'INV-2026-W50-02',
    company: 'FoodCo',
    range: 'Mon 7 Dec – Sun 13 Dec',
    combinedChargeMinor: 890000,
    status: 'Paid' as 'Paid' | 'Due',
  },
  {
    id: 'INV-2026-W50-03',
    company: 'Grocery Hub',
    range: 'Mon 7 Dec – Sun 13 Dec',
    combinedChargeMinor: 615000,
    status: 'Due' as 'Paid' | 'Due',
  },
];

export const ADMIN_DISPUTES: AdminDispute[] = [
  {
    id: 'DSP-41',
    orderNo: 'S2C-88352',
    company: 'Grocery Hub',
    rider: 'Zain Abbas',
    reason: 'Outer parcel seal torn reported on return handover',
    amountMinor: 340000,
    status: 'Open',
    proofs: ['Pickup sealed photo', 'House door photo', 'GPS geofence match'],
  },
  {
    id: 'DSP-40',
    orderNo: 'S2C-88319',
    company: 'Zainab Store',
    rider: 'Ahmed Raza',
    reason: 'Customer claimed non-delivery despite OTP confirmation',
    amountMinor: 200000,
    status: 'Open',
    proofs: ['OTP 5194 verified', 'Doorstep parcel photo', '3 call attempts'],
  },
];

export const formatPkr = (minor: number) => money(minor);
