import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from './ui';
export function StopMarker({ index }: { index: number }) {
  const c = useTheme();
  return (
    <Svg width={36} height={40} viewBox="0 0 36 40">
      <Path
        d="M18 38 7 27a16 16 0 1 1 22 0Z"
        fill={index === 0 ? c.navy : index === 1 ? '#006B59' : '#1D4ED8'}
        stroke={c.white}
        strokeWidth={2}
      />
      {index === 0 ? (
        <Path
          d="m10 13 8-4 8 4v9l-8 4-8-4Zm0 0 8 4 8-4m-8 4v9"
          stroke={c.white}
          strokeWidth={2}
          fill="none"
          strokeLinejoin="round"
        />
      ) : index === 1 ? (
        <Circle
          cx={18}
          cy={17}
          r={6}
          stroke={c.white}
          strokeWidth={3}
          fill="none"
        />
      ) : (
        <Path d="m18 8 8 17-8-4-8 4Z" fill={c.white} />
      )}
    </Svg>
  );
}
