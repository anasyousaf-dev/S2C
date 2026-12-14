// Public-safe UI mock tracking data shaped after docs/Abdullah.md.
// Only exposes first name of rider and non-sensitive delivery progress.

export type PublicOrderPreview = {
  orderNo: string;
  business: string;
  status: string;
  riderFirstName: string;
  deliveryCode: string;
  codMinor: number;
  etaText: string;
  updatedText: string;
  steps: {
    label: string;
    time: string;
    completed: boolean;
    current?: boolean;
  }[];
};

export const MOCK_TRACKING_ORDER: PublicOrderPreview = {
  orderNo: 'S2C-88412',
  business: 'Zainab Store',
  status: 'Out for delivery',
  riderFirstName: 'Ahmed',
  deliveryCode: '5194',
  codMinor: 200000, // PKR 2,000
  etaText: 'Today, 2:15 PM',
  updatedText: 'Updated 2 min ago',
  steps: [
    { label: 'Order created', time: 'Today • 10:05 AM', completed: true },
    { label: 'Rider assigned', time: 'Today • 10:28 AM', completed: true },
    { label: 'Picked up from seller', time: 'Today • 11:10 AM', completed: true },
    {
      label: 'Out for delivery',
      time: 'Today • 1:35 PM',
      completed: true,
      current: true,
    },
    { label: 'Delivered', time: 'Pending handover', completed: false },
  ],
};
