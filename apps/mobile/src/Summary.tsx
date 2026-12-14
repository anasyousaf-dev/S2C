import { Job } from '@s2c/shared';
import { T, Row, useTheme } from './ui';
import { City } from './City';

export default function Summary({ j }: { j: Job }) {
  const c = useTheme();
  const progress = !j.rider
    ? -1
    : j.status === 'Arrived at destination'
      ? 2
      : j.status === 'Out for delivery' || j.status === 'Returning to seller'
        ? 1
        : 0;
  return (
    <>
      <City scene="route" progress={progress} compact />
      <Row>
        <T semibold size={12} color={c.primary}>
          Pickup: {j.fields['Pickup address']}
        </T>
        <T size={12} color={c.textSecondary}>
          Drop: {j.fields['Delivery address']}
        </T>
      </Row>
    </>
  );
}
