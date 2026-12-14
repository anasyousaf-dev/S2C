import { memo } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect, Circle, G, Text as SvgText } from 'react-native-svg';
import { dark, city } from './theme';
import { useTheme } from './ui';
import type { MockStop } from './mockUi';

type Scene = 'pickup' | 'rider' | 'search' | 'route' | 'batch';

const MapArt = memo(function MapArt({
  scene,
  progress,
  night,
  stops,
}: {
  scene: Scene;
  progress: number;
  night: boolean;
  stops?: MockStop[];
}) {
  const a = night ? city.night : city.day;
  const routePath =
    stops && stops.length > 1
      ? stops
          .map((s, idx) => `${idx === 0 ? 'M' : 'L'}${s.x} ${s.y}`)
          .join(' ')
      : 'M78 214 L145 170 L215 130 L282 90 L330 56';

  const riderPos =
    progress === 0
      ? { x: 112, y: 192 }
      : progress === 1
        ? { x: 205, y: 136 }
        : { x: 292, y: 84 };

  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 390 260"
      preserveAspectRatio="xMidYMid slice"
    >
      <Rect x="0" y="0" width="390" height="260" fill={a.land} />
      {/* Flat street network */}
      <G stroke={a.street} strokeWidth={2.5} fill="none">
        <Path d="M0 32H390 M0 82H390 M0 132H390 M0 182H390 M0 232H390" />
        <Path d="M44 0V260 M112 0V260 M184 0V260 M258 0V260 M332 0V260" />
      </G>
      <G stroke={a.street} strokeWidth={5} fill="none">
        <Path d="M-10 265 L395 10" />
        <Path d="M32 -10 L132 270" />
        <Path d="M168 -10 L264 270" />
        <Path d="M292 -10 L386 270" />
        <Path d="M-10 140 L395 220" />
      </G>

      {scene === 'batch' && stops && stops.length > 0 ? (
        <>
          <Path
            d={routePath}
            stroke={a.route}
            strokeWidth={4}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {stops.map((stop) => {
            const isNext = stop.status === 'next';
            return (
              <G key={stop.index} transform={`translate(${stop.x} ${stop.y})`}>
                {isNext && (
                  <Circle r={22} fill={a.route} fillOpacity={0.2} />
                )}
                <Circle
                  r={12}
                  fill={a.pinBg}
                  stroke={a.street}
                  strokeWidth={2}
                />
                <SvgText
                  x={0}
                  y={4}
                  textAnchor="middle"
                  fill={a.pinText}
                  fontSize="11"
                  fontWeight="700"
                >
                  {stop.index}
                </SvgText>
              </G>
            );
          })}
        </>
      ) : scene === 'route' ? (
        <>
          <Path
            d={routePath}
            stroke={a.route}
            strokeWidth={4}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Circle
            cx={78}
            cy={214}
            r={8}
            fill={a.street}
            stroke={a.route}
            strokeWidth={4}
          />
          <Circle
            cx={330}
            cy={56}
            r={10}
            fill={a.pinBg}
            stroke={a.street}
            strokeWidth={2.5}
          />
          {progress >= 0 && (
            <G transform={`translate(${riderPos.x} ${riderPos.y})`}>
              <Circle r={18} fill={a.route} fillOpacity={0.2} />
              <Circle
                r={8}
                fill="#111111"
                stroke={a.street}
                strokeWidth={2.5}
              />
            </G>
          )}
        </>
      ) : (
        <>
          <Circle
            cx={195}
            cy={130}
            r={58}
            fill={a.route}
            fillOpacity={0.08}
            stroke={a.route}
            strokeOpacity={0.25}
          />
          <Circle
            cx={195}
            cy={130}
            r={28}
            fill={a.route}
            fillOpacity={0.14}
          />
          <Circle
            cx={195}
            cy={130}
            r={10}
            fill={a.pinBg}
            stroke={a.street}
            strokeWidth={3}
          />
        </>
      )}
    </Svg>
  );
});

export function City({
  scene = 'pickup',
  progress = -1,
  compact = false,
  stops,
}: {
  scene?: Scene;
  progress?: number;
  compact?: boolean;
  stops?: MockStop[];
}) {
  const c = useTheme();
  return (
    <View
      accessible
      accessibilityLabel="Flat Lahore route map"
      style={{
        borderRadius: 16,
        overflow: 'hidden',
        backgroundColor: c.inputFill,
        borderWidth: 1,
        borderColor: c.border,
        height: compact ? 156 : 228,
      }}
    >
      <MapArt
        scene={scene}
        night={c === dark}
        progress={progress}
        stops={stops}
      />
    </View>
  );
}
