import { Sub, B } from './ui';
import { mock } from './store';
export default function PinPicker({
  value,
  on,
}: {
  value: string;
  on: (s: string) => void;
}) {
  return mock ? (
    <B
      title={
        value === '31.487,74.323'
          ? 'Use Gulberg sample pin'
          : 'Use Model Town sample pin'
      }
      kind="outline"
      on={() =>
        on(value === '31.487,74.323' ? '31.5101,74.344' : '31.487,74.323')
      }
    />
  ) : (
    <Sub>Map selection requires a configured native build.</Sub>
  );
}
