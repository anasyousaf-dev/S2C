import { Job } from '@s2c/shared';
import { Panel, T, Sub, Row, useTheme } from './ui';
import { mock } from './store';
import { City } from './City';
export default function Summary({ j }: { j: Job }) {
  const c = useTheme();
  if (!mock)
    return (
      <Panel>
        <T bold>Route summary</T>
        <Sub>Map unavailable. Use the addresses below.</Sub>
        <T>
          {j.fields['Pickup address']} → {j.fields['Delivery address']}
        </T>
      </Panel>
    );
  const progress = !j.rider
    ? -1
    : j.status === 'Arrived at destination'
      ? 2
      : j.status === 'Out for delivery' || j.status === 'Returning to seller'
        ? 1
        : 0;
  return (
    <>
      <City scene="route" progress={progress} />
      <Row>
        <T bold size={14} color={c.accent}>
          ○ Pickup
        </T>
        {!!j.rider && (
          <T size={14} bold>
            Rider
          </T>
        )}
        <T bold size={14}>
          Destination
        </T>
      </Row>
    </>
  );
}
