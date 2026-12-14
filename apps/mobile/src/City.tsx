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
  const c = useTheme();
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
      preserveAspectRatio="xMidYMid meet"
    >
      {/* Warm cartographic base */}
      <Rect x="0" y="0" width="390" height="260" fill={a.land} />
      {/* Urban city blocks */}
      <G fill={a.block}>
        <Rect x="12" y="14" width="84" height="54" rx="6" />
        <Rect x="124" y="14" width="110" height="52" rx="6" />
        <Rect x="274" y="14" width="98" height="58" rx="6" />
        <Rect x="12" y="96" width="82" height="68" rx="6" />
        <Rect x="284" y="156" width="92" height="84" rx="6" />
        <Rect x="122" y="192" width="114" height="56" rx="6" />
      </G>
      {/* Soft sage parks */}
      <G fill={a.park}>
        <Path d="M120 96 L186 90 L194 146 L128 154 Z" />
        <Path d="M18 192 L82 184 L88 248 L18 248 Z" />
        <Path d="M312 88 L376 82 L382 134 L318 142 Z" />
      </G>
      {/* Soft Lahore canal / river */}
      <Path
        d="M-10 248 Q160 194 260 140 T405 28"
        stroke={a.river}
        strokeWidth={13}
        fill="none"
        strokeLinecap="round"
      />
      {/* Crisp white street network */}
      <G stroke={a.street} strokeWidth={2.5} fill="none">
        <Path d="M0 32H390 M0 82H390 M0 132H390 M0 182H390 M0 232H390" />
        <Path d="M44 0V260 M112 0V260 M184 0V260 M258 0V260 M332 0V260" />
      </G>
      <G stroke={a.street} strokeWidth={5.5} fill="none">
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
            stroke={a.street}
            strokeWidth={7.5}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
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
            const isDone = stop.status === 'delivered';
            const isFailed = stop.status === 'failed';
            const isUpcoming = !isNext && !isDone && !isFailed;
            return (
              <G key={stop.index} transform={`translate(${stop.x} ${stop.y})`}>
                {isNext && (
                  <>
                    <Circle r={24} fill={a.route} fillOpacity={0.18} />
                    <Circle
                      r={18}
                      fill="none"
                      stroke={a.route}
                      strokeOpacity={0.45}
                      strokeWidth={1.5}
                    />
                  </>
                )}
                <Circle
                  r={13}
                  fill={
                    isDone
                      ? a.doneBg
                      : isFailed
                        ? c.danger
                        : isUpcoming
                          ? a.upcomingBg
                          : a.pinBg
                  }
                  stroke={isUpcoming ? a.route : a.street}
                  strokeWidth={2.5}
                />
                {isDone ? (
                  <Path
                    d="M-5 0.5 L-1.5 4 L5 -3.5"
                    stroke={a.doneText}
                    strokeWidth={2.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                ) : (
                  <SvgText
                    x={0}
                    y={4}
                    textAnchor="middle"
                    fill={isUpcoming ? a.route : a.pinText}
                    fontSize="11"
                    fontWeight="700"
                  >
                    {isFailed ? '!' : stop.index}
                  </SvgText>
                )}
              </G>
            );
          })}
        </>
      ) : scene === 'route' ? (
        <>
          <Path
            d={routePath}
            stroke={a.street}
            strokeWidth={7.5}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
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
            r={9}
            fill={a.doneBg}
            stroke={a.street}
            strokeWidth={2.5}
          />
          <Circle
            cx={330}
            cy={56}
            r={11}
            fill={a.pinBg}
            stroke={a.street}
            strokeWidth={2.5}
          />
          {progress >= 0 && (
            <G transform={`translate(${riderPos.x} ${riderPos.y})`}>
              <Circle r={19} fill={a.route} fillOpacity={0.22} />
              <Circle
                r={8.5}
                fill={c.blackCard}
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
            fillOpacity={0.1}
            stroke={a.route}
            strokeOpacity={0.28}
          />
          <Circle
            cx={195}
            cy={130}
            r={28}
            fill={a.route}
            fillOpacity={0.18}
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

export function MapPanel({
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
        backgroundColor: c.mapBg,
        borderWidth: 1,
        borderColor: c.border,
        height: compact ? 164 : 234,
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

export const City = MapPanel;
